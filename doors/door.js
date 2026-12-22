// Shared door boot (06 §6.3 boot order): shell paint from the page, then core (bus, time, identity), the device store, the router,
// the app shell. Each door boots its own copy, so sign-in is per door. Browser only; node tests use the pieces directly.
import { DOORS, doorPath } from './doors.config.js';
import { devOwned } from './dev-backends.js';
import { createBackends } from './backends.js';
import { createBus } from '../core/bus/bus.js';
import { createIdentity } from '../core/identity/identity.js';
import { createTime } from '../engines/time/api.js';
import { deviceZone } from '../engines/time/civil.js';
import { idbKv } from '../core/kv/idb-kv.js';
import { createRouter, browserHash } from '../core/router/router.js';
import { ROUTES } from '../core/router/routes.js';
import { setIconBase, setIconMap } from '../core/ui/icon.js';
import { watchSize } from '../core/ui/size.js';
import { closeTopSheet, sheetCount } from '../core/ui/sheet.js';
import { createTodayStore } from '../features/today/store.js';
import { idle, yieldToMain } from '../core/ui/yield.js';
import { saveSnapshot, clearSnapshots, clearPeeks, snapshotWriter } from '../core/kv/snapshot.js';
import { installPress } from '../core/ui/press.js';
import { registerSw } from './register-sw.js';
import { setHub } from '../features/hub-ref.js';
import { layoutKey } from '../features/today/layout-model.js';
import { readSwitch, writeSwitch, viewStore, viewIdentity } from '../features/today/settings-switch.js';
import * as prefs from '../features/today/settings-prefs.js';

export async function boot(doorId, { win = window, kv = idbKv(), owned = devOwned } = {}) {
  if (/[?&]own=all/.test(win.location.search)) owned = () => true;          // development hook: every app unlocked
  const door = DOORS[doorId]; if (!door) throw new Error('Unknown door ' + doorId);
  const siteRoot = new URL('../', import.meta.url), appRoot = new URL('app/', siteRoot);
  setIconBase(new URL((win.__assets && win.__assets['design/kit/icons.svg']) || 'design/kit/icons.svg', siteRoot).href); setIconMap(win.__icons, siteRoot);       // built pages: hashed sprite, rarely used icons in a second file
  installPress(win.document);
  const html = win.document.documentElement; html.dataset.door = door.id; if (!html.dataset.look) html.dataset.look = 'precision';
  watchSize(html, win);
  // a look other than the page's own: its tokens are a separate small file (release build), loaded when the look is set or changes
  const ensureLook = () => new Promise((ok) => { const k = 'look:' + html.dataset.look, rel = win.__assets && win.__assets[k]; if (!rel) return ok(); const href = new URL(rel, siteRoot).href; if ([...win.document.querySelectorAll('link[rel=stylesheet]')].some((x) => x.href === href)) return ok(); const l = win.document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = () => ok(); win.document.head.append(l); });
  await ensureLook(); new win.MutationObserver(() => ensureLook()).observe(html, { attributes: true, attributeFilter: ['data-look'] });

  // the shell's own screens and the lazy registry load as two more scripts, in parallel with sign-in (each evaluates in its own task)
  const shellMod = Promise.all([import('../features/app.js'), import('../features/integration/lazy.js')]);
  const hubMod = import('../features/integration/hub-core.js');       // starts loading now, in parallel; the first paint does not wait for it
  // the first Intl call loads the zone data (about 40 ms on a phone): it gets a task of its own, so the boot is not one long task
  await yieldToMain(); deviceZone(); await yieldToMain();
  const bus = createBus({ strict: false }), time = createTime({ bus }); time.start();
  const bk = await createBackends({ win, bus }), identity = createIdentity({ ...bk.identityParts, bus, allowSignUp: true }); bk.plug(identity); await identity.ready;
  // The kept screen and every peek belong to one account (review M4). This runs BEFORE the sign-in screen and before the first live paint: when nobody is
  // signed in (signed out, session expired, signed out everywhere) or someone else is, the painted snapshot is taken off the screen and the device copies are deleted.
  const OWNER = 'hub.owner', ls = (() => { try { return win.localStorage; } catch { return null; } })(), ownerNow = () => (ls && ls.getItem(OWNER)) || null;
  const setOwner = (uid) => { if (ls) { try { uid ? ls.setItem(OWNER, uid) : ls.removeItem(OWNER); } catch {} } };
  if (ls) { try { ls.setItem('hub.auth', bk.mode); } catch {} }            // doors/snap.js: in firebase mode it also needs the saved sign-in to name the owner
  let writer = null; const rootEl = win.document.getElementById('app-root');
  const switched = (uid) => {
    if ((uid || null) === ownerNow()) return;
    if (writer) writer.flush();
    if (rootEl && rootEl.dataset.snapshot) { rootEl.replaceChildren(); rootEl.removeAttribute('data-snapshot'); }
    clearSnapshots(kv).catch(() => {}); clearPeeks(kv, ls).catch(() => {}); setOwner(uid);
  };
  const uidNow = () => (identity.me() ? identity.me().uid : null);
  switched(uidNow());
  if (bk.mode === 'firebase' && !identity.me()) { await (await import('./signin.js')).signInScreen({ root: win.document.getElementById('app-root'), identity }); for (let i = 0; i < 100 && !identity.me(); i++) await new Promise((r) => setTimeout(r, 100)); switched(uidNow()); }
  await yieldToMain();               // let the page paint and take a tap between the setup steps (no long task)
  const store = createTodayStore(kv);
  await seedLayout(store, win);          // development only: ?widgets=training:L puts that widget first, at that size
  // One household on one store and one bus; every app's engine is made lazily by the hub, its rules listen here at the shell (apps closed or open).
  const todayKey = () => time.toZone(time.now()).date, nowMin = () => { const t = time.toZone(time.now()); return t.hour * 60 + t.minute; };
  const hhmm = () => { const t = time.toZone(time.now()); return String(t.hour).padStart(2, '0') + ':' + String(t.minute).padStart(2, '0'); };
  const real = bk.mode === 'firebase', mem = real ? (identity.household() || { members: [] }).members : [], ids = real ? (mem.length ? mem.map((m) => m.uid) : [identity.me().uid]) : undefined;
  // Switch person (Settings, off by default): when it is on and the other person is chosen, every app of this door works on their records
  const partnerKey = real ? (identity.partner() || {}).uid || null : 'sam', myKey = real ? identity.me().uid : 'alex';
  // the device's copy of the switch decides this paint (no wait for the network); the household's record is read after
  const switchOn = prefs.get('switchPerson') === '1', viewing = switchOn && partnerKey && prefs.get('viewAs') === partnerKey ? partnerKey : null;
  if ((prefs.get('viewed') || null) !== viewing) { await Promise.all([clearSnapshots(kv), clearPeeks(kv, ls)]).catch(() => {}); prefs.set('viewed', viewing); }       // nothing kept of the other person's screen, or of mine on theirs
  const core = { bus, kv, today: todayKey, nowMin, hhmm, now: () => time.now(), owns: owned, call: bk.call, reauth: (password) => identity.reauth(password), ...(bk.levelOf ? { levelOf: bk.levelOf } : {}), ...(real ? { me: myKey, people: ids, names: Object.fromEntries(mem.map((m) => [m.uid, m.displayName])) } : {}) };
  if (bk.levelOf && identity.partner()) bk.levelOf(identity.partner().uid, 'events');     // start reading what the partner lets me change, so it is known before the first tap
  const seeding = bk.devSeed && !/[?&]seed=0/.test(win.location.search);
  const hubP = hubMod.then(async ({ createHubCore }) => {
    if (seeding) { const s = await import('../features/integration/seed.js'); await s.seedHub(createHubCore({ ...core, store: bk.dataStore, bus: viewing ? createBus({ strict: false }) : bus }), { training: true }); await seedPartner(bk.dataStore, todayKey(), createHubCore, core); if (!/[?&]partneredit=0/.test(win.location.search)) await bk.partnerShares('edit'); }     // development only: made-up sample data, until the real store is wired
    return createHubCore({ ...core, ...(viewing ? { me: viewing, people: real ? ids : ['alex', 'sam'] } : {}), store: viewing ? viewStore(bk.dataStore, viewing) : bk.dataStore });
  });
  setHub(() => hubP);         // Today's weather and search read through the same hub
  const clearScreen = async () => { if (writer) writer.stop(); await Promise.all([clearSnapshots(kv), clearPeeks(kv, ls)]).catch(() => {}); };
  const people = {
    on: switchOn, viewing: !!viewing, me: () => identity.me(), partner: () => identity.partner(),
    async setOn(v) { await writeSwitch(bk.dataStore, v); people.on = v; if (!v && viewing) { await clearScreen(); win.location.reload(); } },
    async show(them) { if (!!them === !!viewing) return; prefs.set('viewAs', them ? partnerKey : null); await clearScreen(); win.location.reload(); },
  };
  const link = (rel) => { const href = new URL((win.__assets && win.__assets[rel]) || rel, siteRoot).href; if (!win.document.querySelector(`link[href="${href}"]`)) { const l = win.document.createElement('link'); l.rel = 'stylesheet'; l.href = href; win.document.head.append(l); } };
  const routerRef = { go: (...a) => router.go(...a), current: () => router.current(), on: (...a) => router.on(...a) };       // the router is made below; apps get it through this
  const [{ createApp }, { createLazyRegistry, PEEKS, APP_OF }] = await shellMod;
  const registry = createLazyRegistry(hubP, { router: routerRef, link, who: () => identity.me()?.displayName || 'You', call: bk.call, peeks: PEEKS, upgraded: (a) => { win.document.dispatchEvent(new win.CustomEvent('hub:upgraded', { detail: a })); upgraded.add(a); clearTimeout(upg); upg = setTimeout(redrawUpgraded, 200); } });
  // Today redraws only that app's widgets; other screens redraw whole
  const upgraded = new Set(), redrawUpgraded = () => { const types = Object.keys(APP_OF).filter((t) => upgraded.has(APP_OF[t])); upgraded.clear(); if (app.today && (router.current() || { name: door.landing }).name === 'today') app.today.refill(types); else app.render(); };
  let upg = 0, hub = null, stopAuto = () => {}, tick = 0;
  hubP.then((h) => { hub = h; win.__hub = h; });
  const check = () => (hub ? hub.automations.checkNow().catch(() => {}) : null);            // time-based rules: each minute, when the page shows again, and at midnight
  const startRules = async () => {             // the rules listen at the shell, apps closed or open; they start after the first screen is drawn, not before
    if (viewing) return;                        // looking at the other person: nothing runs or rings on their behalf
    const [h, { attachAutomations }] = await Promise.all([hubP, import('../features/integration/hub-rules.js')]); attachAutomations(h, { bus, store: bk.dataStore, kv, today: todayKey, now: () => time.now(), owns: owned }); stopAuto = h.start();       // listening costs nothing; the first time-rule pass (it loads the apps' adapters) waits until the thread is idle
    await idle(() => {}, 3000); tick = win.setInterval(check, 60000); win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) check(); }); check();
  };
  let redraw = 0; for (const t of ['automation.ran', 'automation.undone']) bus.on(t, () => { clearTimeout(redraw); redraw = setTimeout(() => registry.refreshAll(), 120); });     // a card shows what a rule just did
  const { loc, win: hw } = browserHash(win);
  const router = createRouter({ table: ROUTES, landing: door.landing, loc, win: hw, closeSheet: () => sheetCount() > 0 && (closeTopSheet(), true), onRoute: (r) => bus.emit('route.changed', { door: door.id, screen: r.name }) });
  // Sign out: the account's kept screen and peeks go, then the sign-in screen; signing in reloads the door for that account
  const signOut = async () => {
    if (writer) writer.stop();
    await identity.signOut();
    await Promise.all([clearSnapshots(kv), clearPeeks(kv, ls)]).catch(() => {}); setOwner(null);
    const el = win.document.getElementById('app-root'); el.removeAttribute('data-ready');
    await (await import('./signin.js')).signInScreen({ root: el, identity }); win.location.reload();
  };
  const app = createApp({ root: win.document.getElementById('app-root'), door, router, registry, owned, store, time, identity: viewing ? viewIdentity(identity) : identity, account: identity, people, hub: () => hubP, signOut, doorUrl: (a) => { const p = doorPath(a); return p ? new URL(p, appRoot).href : null; } });
  await yieldToMain(); router.on((r) => registry.routed(r)); router.start(); await app.render();
  readSwitch(bk.dataStore).then(async (on) => { if (on === switchOn) return; people.on = on; if (!on && viewing) { await clearScreen(); win.location.reload(); } else app.render(); }).catch(() => {}); win.setTimeout(() => startRules().catch(() => {}), 0);
  win.document.getElementById('app-root').removeAttribute('data-snapshot');       // the live screen has replaced the one painted from the device (doors/snap.js)
  // keep the first screen for the next visit: saved after the page has been quiet (and every widget in view has its body), and when the page is hidden
  const root = win.document.getElementById('app-root'), version = win.__snapV || 'dev';
  const loadingInView = () => [...root.querySelectorAll('.widget[data-state="loading"]')].some((w) => { const r = w.getBoundingClientRect(); return r.bottom > 0 && r.top < win.innerHeight && r.right > 0 && r.left < win.innerWidth; });
  writer = snapshotWriter({ win, save: async () => { if (viewing) return; if (loadingInView()) return writer.touch(); await saveSnapshot({ kv, root, door: door.id, width: win.innerWidth, look: html.dataset.look, version, owner: ownerNow() }); } });
  new win.MutationObserver(() => { if (!root.dataset.snapshot) writer.touch(); }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] }); writer.touch();
  // the kept screen belongs to one account: signing out, or a different account signing in on this device, deletes it (checked above before the first paint too; doors/snap.js checks the owner before painting)
  switched(uidNow());
  bus.on('session.changed', (env) => { const uid = env && env.data && env.data.uid; switched(uid || null); if (!uid) writer.stop(); });
  time.onDayChange(() => { check(); app.render(); });
  for (const t of ['profile.changed', 'household.changed']) bus.on(t, () => app.render());
  registerSw({ win, onUpdate: (apply) => { win.__applyUpdate = apply; win.dispatchEvent(new win.CustomEvent('hub:update-ready')); } });
  win.__today = { app, router, store, kv, bus, registry, get hub() { return hub; }, stop: () => { stopAuto(); win.clearInterval(tick); } };          // development hook for tools/test
  return { app, router, identity, time, bus, kv };
}

// Development and test hook (not a feature): ?widgets=training:L,water:S puts those widgets first on every size class of this device.
async function seedLayout(store, win) {
  const q = new URLSearchParams(win.location.search).get('widgets'); if (!q) return;
  const want = q.split(',').map((x) => x.split(':')).filter((x) => x[0] && x[1]);
  for (const k of ['compact', 'medium', 'expanded']) {
    const cur = (await store.load(k)).layout.filter((w) => !want.some((x) => x[0] === w.type));
    await store.save(layoutKey(k), { layout: [...want.map(([type, size]) => ({ id: type + '-1', type, size })), ...cur], xpages: 0 });
  }
}

// development only: a few made-up records for Sam, so Switch person shows a different day
async function seedPartner(store, today, createHubCore, core) {
  const o = { owner: 'sam' };
  for (const [id, title, dueTime] of [['sam-1', 'Return the library books', '17:30'], ['sam-2', 'Book the dentist', null]]) await store.create('tasks', { title, due: today, dueTime, done: false, priority: 0 }, { id, ...o });
  const day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(today + 'T12:00:00Z').getUTCDay()];
  await (await createHubCore({ ...core, me: 'sam', store: viewStore(store, 'sam'), bus: createBus({ strict: false }) }).engine('schedule')).saveWeek({ [day]: { blocks: [['sam-b1', 'Morning run', '06:30', '07:15'], ['sam-b2', 'Work', '09:00', '17:00'], ['sam-b3', 'Dinner', '19:00', '20:00']].map(([id, name, start, end]) => ({ id, name, title: name, start, end })) } });
}
