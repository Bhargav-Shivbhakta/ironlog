// Shared door boot (06 §6.3 boot order): shell paint from the page, then core (bus, time, identity), the device store, the router,
// the app shell. Each door boots its own copy, so sign-in is per door. Browser only; node tests use the pieces directly.
import { createHouseholdPermit, householdShareKey, HOUSEHOLD_KEYS } from '../data/sharing-levels.js';
import { DOORS, doorPath, devOwned } from './doors.config.js';
import { createBackends } from './backends.js';
import { createBus } from '../core/bus/bus.js';
import { createIdentity } from '../core/identity/identity.js';
import { createTime } from '../engines/time/api.js';
import { deviceZone, dateKey } from '../engines/time/civil.js';
import { idbKv } from '../core/kv/idb-kv.js';
import { createRouter, browserHash } from '../core/router/router.js';
import { ROUTES } from '../core/router/routes.js';
import { setIconBase, setIconMap } from '../core/ui/icon.js';
import { watchSize } from '../core/ui/size.js';
import { closeTopSheet, sheetCount } from '../core/ui/sheet.js';
import { createTodayStore } from '../features/today/store.js';
import { idle, yieldToMain, yieldFrame } from '../core/ui/yield.js';
import { saveSnapshot, clearSnapshots, clearPeeks, snapshotWriter } from '../core/kv/snapshot.js';
import { installPress } from '../core/ui/press.js';
import { registerSw } from './register-sw.js';
import { setHub } from '../features/hub-ref.js';
import * as prefs from '../features/today/prefs-store.js';

export async function boot(doorId, { win = window, kv = idbKv(), owned = devOwned } = {}) {
  await yieldToMain();               // the boot runs in a task of its own, not inside the shell module's evaluation (A10 2026-12-25: they were one 30-45 ms task)
  if (/[?&]own=all/.test(win.location.search)) owned = () => true;          // development hook: every app unlocked
  const door = DOORS[doorId]; if (!door) throw new Error('Unknown door ' + doorId);
  const siteRoot = new URL('../', import.meta.url), appRoot = new URL('app/', siteRoot);
  setIconBase(new URL((win.__assets && win.__assets['design/kit/icons.svg']) || 'design/kit/icons.svg', siteRoot).href); setIconMap(win.__icons, siteRoot);       // built pages: hashed sprite, rarely used icons in a second file
  installPress(win.document);
  const html = win.document.documentElement; html.dataset.door = door.id; if (!html.dataset.look) html.dataset.look = 'precision';
  watchSize(html, win);
  // a look other than the page's own: its tokens are a separate small file (release build), loaded when the look is set or changes
  const ensureLook = () => new Promise((ok) => { const k = 'look:' + html.dataset.look, rel = win.__assets && win.__assets[k]; if (!rel) return ok(); const href = new URL(rel, siteRoot).href; if ([...win.document.querySelectorAll('link[rel=stylesheet]')].some((x) => x.href === href)) return ok(); const l = win.document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = () => ok(); win.document.head.append(l); });
  // The release build keeps the dark theme and the other looks out of the common sheet (tools/release/css.js splitConditional). The one extra sheet in use
  // sits right after the common one, so the cascade is the source's; the page writes it for the saved choice, and a change here swaps it.
  const ensureKit = () => new Promise((ok) => {
    const a = win.__assets, th = html.dataset.theme, rel = a && (a['kit:' + html.dataset.look] || ((th === 'dark' || th === 'auto') && a['kit:dark'])); if (!rel) return ok();
    const url = (r) => new URL(r, siteRoot).href, links = [...win.document.querySelectorAll('link[rel=stylesheet]')], href = url(rel), extras = Object.keys(a).filter((k) => k.startsWith('kit:')).map((k) => url(a[k]));
    const drop = (keep) => { for (const x of win.document.querySelectorAll('link[rel=stylesheet]')) if (x !== keep && extras.includes(x.href)) x.remove(); ok(); };
    const have = links.find((x) => x.href === href); if (have) return drop(have);
    const at = links.filter((x) => extras.includes(x.href)).pop() || links.find((x) => x.href === url(a['design/kit/index.css'])); if (!at) return ok();
    const l = win.document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = () => drop(l); l.onerror = () => ok(); at.after(l);
  });
  const ensureStyles = () => Promise.all([ensureKit(), ensureLook()]);
  await ensureStyles(); new win.MutationObserver(() => ensureStyles()).observe(html, { attributes: true, attributeFilter: ['data-look', 'data-theme'] });

  // the shell's own screens and the lazy registry load as two more scripts, in parallel with sign-in (each evaluates in its own task)
  const shellMod = Promise.all([import('../features/app.js'), import('../features/integration/lazy.js')]);
  const hubMod = import('../features/integration/hub-core.js');       // starts loading now, in parallel; the first paint does not wait for it
  // the first Intl call loads the zone data (about 40 ms on a phone): it gets a task of its own, so the boot is not one long task
  if (win.__warm) await Promise.race([win.__warm, new Promise((r) => setTimeout(r, 100))]);      // doors/warm-intl.js has the data loading: a short wait, never a stall
  await yieldToMain(); deviceZone(); await yieldToMain();
  // Language and region (core/region): a time zone chosen by hand and the first day of the week, read before the first "today"
  const rg = (() => { try { return JSON.parse(win.localStorage.getItem('hub.region') || '{}') || {}; } catch { return {}; } })(), tzOk = (z) => { try { return !!z && !!dateKey(Date.now(), z); } catch { return false; } };
  const bus = createBus({ strict: false }), time = createTime({ bus, zone: rg.tzAuto === false && tzOk(rg.tz) ? rg.tz : undefined, weekStart: ['sun', 'mon', 'sat'].includes(rg.weekStart) ? rg.weekStart : 'mon' }); time.start();
  win.addEventListener('hub:region', (e) => { const r = e.detail || {}; try { if (r.tzAuto === false && tzOk(r.tz)) time.setZone(r.tz); else { time.followDevice(true); time.check(); } } catch { /* the zone stays */ } });
  // a sign-up whose server step (age and consents, functions/account/account.js) could not run waits in this tab's session only, then runs at the next start
  const pendingSignup = { save: (x) => { try { win.sessionStorage.setItem('hub.pendingSignup', JSON.stringify(x)); } catch {} }, load: () => { try { return JSON.parse(win.sessionStorage.getItem('hub.pendingSignup') || 'null'); } catch { return null; } }, clear: () => { try { win.sessionStorage.removeItem('hub.pendingSignup'); } catch {} } };
  const bk = await createBackends({ win, bus }), identity = createIdentity({ ...bk.identityParts, bus, allowSignUp: true, pending: pendingSignup }); bk.plug(identity); await identity.ready;
  // signed-in build only (doors/account.js, loaded in parallel): the "Check your inbox" banner, and a refusal for an unverified email brings it back with why
  const acct = bk.mode === 'firebase' ? import('./account.js') : null; let banner = null; const bannerOf = (m) => (banner = banner || m.verifyBanner({ win, identity }));
  if (acct && bk.call) { const raw = bk.call; bk.call = async (n, p) => { try { return await raw(n, p); } catch (e) { acct.then((m) => { if (m.isUnverified(e)) bannerOf(m).show(m.TEXT.needed); }).catch(() => {}); throw e; } }; }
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
  // the links in the account emails (confirm, reset, change of email) open here once the console's action URL is the app (doors/auth-action.js, docs/ACCOUNTS.md)
  if (bk.mode === 'firebase' && /[?&]oobCode=/.test(win.location.search)) { const done = await (await import('./auth-action.js')).actionScreen({ win, root: win.document.getElementById('app-root'), auth: bk.identityParts.auth, identity }); if (done.left) return; }
  if (bk.mode === 'firebase' && !identity.me()) { await (await import('./signin.js')).signInScreen({ root: win.document.getElementById('app-root'), identity }); for (let i = 0; i < 100 && !(identity.me() && (identity.hasProfile() || i >= 50)); i++) await new Promise((r) => setTimeout(r, 100)); switched(uidNow()); }
  await yieldToMain();               // let the page paint and take a tap between the setup steps (no long task)
  const store = createTodayStore(kv);
  if (/[?&]widgets=/.test(win.location.search)) await (await import('./dev-backends.js')).seedLayout(store, win);          // development only: ?widgets=training:L puts that widget first, at that size
  // One household on one store and one bus; every app's engine is made lazily by the hub, its rules listen here at the shell (apps closed or open).
  const todayKey = () => dateKey(time.now(), time.zone()), nowMin = () => { const t = time.toZone(time.now()); return t.hour * 60 + t.minute; };
  const hhmm = () => { const t = time.toZone(time.now()); return String(t.hour).padStart(2, '0') + ':' + String(t.minute).padStart(2, '0'); };
  const real = bk.mode === 'firebase', mem = real ? (identity.household() || { members: [] }).members : [], ids = real ? (mem.length ? mem.map((m) => m.uid) : [identity.me().uid]) : undefined;
  // Switch person (Settings, off by default): when it is on and the other person is chosen, every app of this door works on their records
  const partnerKey = real ? (identity.partner() || {}).uid || null : 'sam', myKey = real ? identity.me().uid : 'alex';
  // the device's copy of the switch decides this paint (no wait for the network); the household's record is read after
  const switchOn = prefs.get('switchPerson') === '1', viewing = switchOn && partnerKey && prefs.get('viewAs') === partnerKey ? partnerKey : null;
  if ((prefs.get('viewed') || null) !== viewing) { await Promise.all([clearSnapshots(kv), clearPeeks(kv, ls)]).catch(() => {}); prefs.set('viewed', viewing); }       // nothing kept of the other person's screen, or of mine on theirs
  const switching = () => import('../features/today/settings-switch.js'), view = viewing ? await switching() : null;       // loaded only when needed (the shell budget)
  const core = { bus, kv, today: todayKey, nowMin, hhmm, now: () => time.now(), owns: owned, household: () => (identity.household() || {}).hid || (real ? null : 'home'), call: bk.call, community: bk.community, reauth: (password) => identity.reauth(password), ...(bk.levelOf ? { levelOf: bk.levelOf } : {}), ...(real ? { me: myKey, people: ids, names: Object.fromEntries(mem.map((m) => [m.uid, m.displayName])) } : {}) };
  if (bk.levelOf && identity.partner()) bk.levelOf(identity.partner().uid, 'events');     // start reading what the partner lets me change, so it is known before the first tap
  const seeding = bk.devSeed && !/[?&]seed=0/.test(win.location.search);
  const hubP = hubMod.then(async ({ createHubCore }) => {
    if (seeding) await (await import('./dev-backends.js')).seedDev({ bk, bus, viewing, createHubCore, createBus, core, today: todayKey(), win });     // development only: made-up sample data, until the real store is wired
    return createHubCore({ ...core, ...(viewing ? { me: viewing, people: real ? ids : ['alex', 'sam'] } : {}), store: view ? view.viewStore(bk.dataStore, viewing) : bk.dataStore });
  });
  setHub(() => hubP);         // Today's weather and search read through the same hub
  const clearScreen = async () => { if (writer) writer.stop(); await Promise.all([clearSnapshots(kv), clearPeeks(kv, ls)]).catch(() => {}); };
  // household records (both people's): whoever's day is showing, the one who started the household may change them, others with edit from them
  const houseMay = createHouseholdPermit({ me: () => identity.me()?.uid, household: identity.household, levelOf: (by, key) => (bk.levelOf ? bk.levelOf(by, key) : 'none') });
  const people = {
    // may I change the records of this kind on the screen that is showing? (mine always; theirs only when they gave edit)
    canEdit: (kind) => (kind === 'grocery' || kind === 'chores' ? houseMay(kind) : !viewing || (!!bk.levelOf && bk.levelOf(viewing, kind) === 'edit')),
    // the household's own records: is anything of it view only for me, a whole share key, one record that has been read
    house: { tickable: (id) => bk.dataStore.assigneeOk(id, { done: true }), any: () => HOUSEHOLD_KEYS.some((k) => !houseMay(k)), lockedKey: (key) => !houseMay(key), locked: (id) => { const kind = bk.dataStore.householdSeen.get(id); return !!kind && !houseMay(householdShareKey(kind, id)); } },
    on: switchOn, viewing: !!viewing, me: () => identity.me(), partner: () => identity.partner(),
    async setOn(v) { await (await switching()).writeSwitch(bk.dataStore, v); people.on = v; if (!v && viewing) { await clearScreen(); win.location.reload(); } },
    async show(them) { if (!!them === !!viewing) return; prefs.set('viewAs', them ? partnerKey : null); await clearScreen(); win.location.reload(); },
  };
  const link = (rel) => { const href = new URL((win.__assets && win.__assets[rel]) || rel, siteRoot).href; if (!win.document.querySelector(`link[href="${href}"]`)) { const l = win.document.createElement('link'); l.rel = 'stylesheet'; l.href = href; win.document.head.append(l); } };
  const routerRef = { go: (...a) => router.go(...a), current: () => router.current(), on: (...a) => router.on(...a), back: () => router.back() };       // the router is made below; apps get it through this
  const [{ createApp }, { createLazyRegistry, PEEKS, APP_OF }] = await shellMod;
  const registry = createLazyRegistry(hubP, { router: routerRef, link, who: () => identity.me()?.displayName || 'You', call: bk.call, server: bk.server, household: () => (identity.household() || {}).hid, peeks: PEEKS, upgraded: (a) => { win.document.dispatchEvent(new win.CustomEvent('hub:upgraded', { detail: a })); upgraded.add(a); clearTimeout(upg); upg = setTimeout(redrawUpgraded, 200); } });
  // Today redraws only that app's widgets; other screens redraw whole
  const upgraded = new Set(), redrawUpgraded = () => { const types = Object.keys(APP_OF).filter((t) => upgraded.has(APP_OF[t])); upgraded.clear(); if (app.today && (router.current() || { name: door.landing }).name === 'today') app.today.refill(types); else app.redrawWhenIdle(); };
  let upg = 0, hub = null, stopAuto = () => {}, tick = 0;
  hubP.then((h) => { hub = h; win.__hub = h; });
  const check = () => (hub ? hub.automations.checkNow().catch(() => {}) : null);            // time-based rules: each minute, when the page shows again, and at midnight
  const startRules = async () => {             // the rules listen at the shell, apps closed or open; they start after the first screen is drawn, not before
    if (viewing) return;                        // looking at the other person: nothing runs or rings on their behalf
    const [h, { attachAutomations }] = await Promise.all([hubP, import('../features/integration/hub-rules.js')]); attachAutomations(h, { bus, store: bk.dataStore, kv, today: todayKey, now: () => time.now(), owns: owned }); stopAuto = h.start();       // listening costs nothing; the first time-rule pass (it loads the apps' adapters) waits until the thread is idle
    await idle(() => {}, 3000);
    if (prefs.get('brief') === '1') import('../features/today/cards.js').then(async (m) => m.scheduleBrief(await hubP)).catch(() => {});       // tomorrow's 07:30 notice, with fresh counts
    const ring = () => import('../features/today/alarm-watch.js').then(async (m) => m.watchAlarms({ hub: await hubP, registry })).catch(() => {});
    ring(); tick = win.setInterval(() => { check(); ring(); }, 60000); win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) check(); }); check();
  };
  let redraw = 0; for (const t of ['automation.ran', 'automation.undone']) bus.on(t, () => { clearTimeout(redraw); redraw = setTimeout(() => registry.refreshAll(), 120); });     // a card shows what a rule just did
  const { loc, win: hw } = browserHash(win);
  const router = createRouter({ table: ROUTES, landing: door.landing, loc, win: hw, closeSheet: () => sheetCount() > 0 && (closeTopSheet(), true), onRoute: (r) => bus.emit('route.changed', { door: door.id, screen: r.name }) });
  // Sign out (doors/session.js)
  const signOut = async (o) => (await import('./session.js')).signOut({ win, writer, identity, kv, ls, setOwner, clearCache: bk.clearCache, force: !!(o && o.force === true), everywhere: !!(o && o.everywhere === true) });
  const app = createApp({ root: win.document.getElementById('app-root'), door, router, registry, owned, store, time, identity: view ? view.viewIdentity(identity) : identity, account: identity, people, hub: () => hubP, signOut, doorUrl: (a) => { const p = doorPath(a); return p ? new URL(p, appRoot).href : null; } });
  // an app's door opens the whole app (doors/app-entry.js): loaded when an app is opened, never for Today (the shell budget). It adds routes, so a first one is awaited.
  const entry = (n) => n === 'today' || import('./app-entry.js').then((m) => m.enterApp({ win, router, registry, owned, ROUTES })).catch(console.error);
  await yieldToMain(); router.on((r) => { registry.routed(r); entry(r.name); }); await entry(win.location.hash.slice(1).split('?')[0] || door.landing);
  await yieldToMain();               // router.start() draws at once (its listener renders): the app's entry and the first draw's script were still one task (A10 2026-12-25, 33 ms of script)
  router.start();
  await yieldToMain();               // the app's entry and the shell's first draw in two tasks, not one (A10: together they were the one 55-80 ms task on open)
  await app.render();
  switching().then((m) => m.followSwitch({ store: bk.dataStore, was: switchOn, viewing: !!viewing, people, clearScreen, win, app })).catch(() => {}); win.setTimeout(() => startRules().catch(() => {}), 0);
  win.document.getElementById('app-root').removeAttribute('data-snapshot');       // the live screen has replaced the one painted from the device (doors/snap.js)
  if (acct && identity.me()) acct.then(async (m) => { bannerOf(m).start(); await identity.finishSignup().catch(() => {}); }).catch(() => {});
  // an account from before the age check is asked once for its date of birth (development: ?age=ask)
  if (identity.me() && (real || /[?&]age=ask\b/.test(win.location.search))) win.setTimeout(() => import('../features/today/settings-age.js').then((m) => m.askAge({ identity, signOut, force: !real })).catch(() => {}), 1500);
  // keep the first screen for the next visit: saved after the page has been quiet (and every widget in view has its body), and when the page is hidden
  const root = win.document.getElementById('app-root'), version = win.__snapV || 'dev';
  const loadingInView = () => [...root.querySelectorAll('.widget[data-state="loading"]')].some((w) => { const r = w.getBoundingClientRect(); return r.bottom > 0 && r.top < win.innerHeight && r.right > 0 && r.left < win.innerWidth; });
  writer = snapshotWriter({ win, save: async () => { if (viewing || (door.id !== 'today' && router.current()?.name === 'today')) return; if (!win.document.hidden) await Promise.race([yieldFrame(), new Promise((r) => setTimeout(r, 120))]);      /* reading boxes below is then free: the frame has laid them out (a hidden page has no frames, and saves at once) */ if (loadingInView()) return writer.touch(); await saveSnapshot({ kv, root, door: door.id, width: win.innerWidth, look: html.dataset.look, version, owner: ownerNow() }); } });
  new win.MutationObserver(() => { if (!root.dataset.snapshot) writer.touch(); }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] }); writer.touch();
  // the kept screen belongs to one account: signing out, or a different account signing in on this device, deletes it (checked above before the first paint too; doors/snap.js checks the owner before painting)
  switched(uidNow());
  bus.on('session.changed', (env) => { const uid = env && env.data && env.data.uid; switched(uid || null); if (!uid) writer.stop();
    // the session ended elsewhere (another tab signed out, a change of email or password, Sign out everywhere): this tab shows sign-in, never a stale signed-in app
    if (!uid && bk.mode === 'firebase' && !win.__hubSigningOut) import('./session.js').then((m) => m.endedElsewhere({ win, writer, kv, ls, setOwner, clearCache: bk.clearCache })).catch(() => win.location.reload()); });
  bus.on('share.levels', () => app.redrawWhenIdle());       // what I may change arrived or changed
  // coming back to the app is a new visit (CEO 2026-12-22): the store asks the server again on each first read (data/store/store.js), time rules catch up
  let away = false;
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.hidden) { away = true; bus.emit('app.hidden', {}); } else if (away) { away = false; bus.emit('app.visible', {}); if (!sheetCount()) registry.refreshAll(); }       // an open sheet is left alone
  });
  time.onDayChange(() => { check(); app.redrawWhenIdle(); });
  for (const t of ['profile.changed', 'household.changed']) bus.on(t, () => app.redrawWhenIdle());
  registerSw({ win, onUpdate: (apply) => { win.__applyUpdate = apply; win.dispatchEvent(new win.CustomEvent('hub:update-ready')); } });
  win.__today = { app, router, store, kv, bus, registry, get hub() { return hub; }, stop: () => { stopAuto(); win.clearInterval(tick); } };          // development hook for tools/test
  return { app, router, identity, time, bus, kv };
}
