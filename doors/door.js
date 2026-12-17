// Shared door boot (06 §6.3 boot order): shell paint from the page, then core (bus, time, identity), the device store, the router,
// the app shell. Each door boots its own copy, so sign-in is per door. Browser only; node tests use the pieces directly.
import { DOORS, doorPath } from './doors.config.js';
import { devOwned } from './dev-backends.js';
import { createBackends } from './backends.js';
import { signInScreen } from './signin.js';
import { createBus } from '../core/bus/bus.js';
import { createIdentity } from '../core/identity/identity.js';
import { createTime } from '../engines/time/api.js';
import { idbKv } from '../core/kv/idb-kv.js';
import { createRouter, browserHash } from '../core/router/router.js';
import { ROUTES } from '../core/router/routes.js';
import { setIconBase } from '../core/ui/icon.js';
import { watchSize } from '../core/ui/size.js';
import { closeTopSheet, sheetCount } from '../core/ui/sheet.js';
import { createApp } from '../features/app.js';
import { createTodayStore } from '../features/today/store.js';
import { createHub } from '../features/integration/hub.js';
import { createLazyRegistry } from '../features/integration/lazy.js';
import { seedHub } from '../features/integration/seed.js';
import { registerSw } from './register-sw.js';
import { layoutKey } from '../features/today/layout-model.js';

export async function boot(doorId, { win = window, kv = idbKv(), owned = devOwned } = {}) {
  if (/[?&]own=all/.test(win.location.search)) owned = () => true;          // development hook: every app unlocked
  const door = DOORS[doorId]; if (!door) throw new Error('Unknown door ' + doorId);
  const siteRoot = new URL('../', import.meta.url), appRoot = new URL('app/', siteRoot);
  setIconBase(new URL('design/kit/icons.svg', siteRoot).href);
  const html = win.document.documentElement; html.dataset.door = door.id; if (!html.dataset.look) html.dataset.look = 'precision';
  watchSize(html, win);

  const bus = createBus({ strict: false }), time = createTime({ bus }); time.start();
  const bk = await createBackends({ win, bus }), identity = createIdentity({ ...bk.identityParts, bus }); bk.plug(identity); await identity.ready;
  if (bk.mode === 'firebase' && !identity.me()) { await signInScreen({ root: win.document.getElementById('app-root'), identity }); for (let i = 0; i < 100 && !identity.me(); i++) await new Promise((r) => setTimeout(r, 100)); }
  const store = createTodayStore(kv);
  await seedLayout(store, win);          // development only: ?widgets=training:L puts that widget first, at that size
  // One household on one store and one bus; every app's engine is made lazily by the hub, its rules listen here at the shell (apps closed or open).
  const todayKey = () => time.toZone(time.now()).date, nowMin = () => { const t = time.toZone(time.now()); return t.hour * 60 + t.minute; };
  const hhmm = () => { const t = time.toZone(time.now()); return String(t.hour).padStart(2, '0') + ':' + String(t.minute).padStart(2, '0'); };
  const real = bk.mode === 'firebase', mem = real ? (identity.household() || { members: [] }).members : [], ids = real ? (mem.length ? mem.map((m) => m.uid) : [identity.me().uid]) : undefined;
  const hub = createHub({ bus, store: bk.dataStore, kv, ...(real ? { me: identity.me().uid, people: ids, names: Object.fromEntries(mem.map((m) => [m.uid, m.displayName])) } : {}), today: todayKey, nowMin, hhmm, now: () => time.now(), owns: owned });
  if (bk.devSeed && !/[?&]seed=0/.test(win.location.search)) await seedHub(hub, { training: true });     // development only: made-up sample data, until the real store is wired
  const link = (rel) => { const href = new URL(rel, siteRoot).href; if (!win.document.querySelector(`link[href="${href}"]`)) { const l = win.document.createElement('link'); l.rel = 'stylesheet'; l.href = href; win.document.head.append(l); } };
  const registry = createLazyRegistry(hub, { link, who: () => identity.me()?.displayName || 'You', call: bk.call });
  const stopAuto = hub.start(); win.__hub = hub;
  const check = () => hub.automations.checkNow().catch(() => {});            // time-based rules: each minute, when the page shows again, and at midnight
  const tick = win.setInterval(check, 60000); win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) check(); }); check();
  let redraw = 0; for (const t of ['automation.ran', 'automation.undone']) bus.on(t, () => { clearTimeout(redraw); redraw = setTimeout(() => registry.refreshAll(), 120); });     // a card shows what a rule just did
  const { loc, win: hw } = browserHash(win);
  const router = createRouter({ table: ROUTES, landing: door.landing, loc, win: hw, closeSheet: () => sheetCount() > 0 && (closeTopSheet(), true), onRoute: (r) => bus.emit('route.changed', { door: door.id, screen: r.name }) });
  const app = createApp({ root: win.document.getElementById('app-root'), door, router, registry, owned, store, time, identity, doorUrl: (a) => { const p = doorPath(a); return p ? new URL(p, appRoot).href : null; } });
  router.start(); await app.render();
  time.onDayChange(() => { check(); app.render(); });
  for (const t of ['profile.changed', 'household.changed']) bus.on(t, () => app.render());
  registerSw({ win, onUpdate: (apply) => { win.__applyUpdate = apply; win.dispatchEvent(new win.CustomEvent('hub:update-ready')); } });
  win.__today = { app, router, store, kv, bus, hub, stop: () => { stopAuto(); win.clearInterval(tick); } };          // development hook for tools/test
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
