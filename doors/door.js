// Shared door boot (06 §6.3 boot order): shell paint from the page, then core (bus, time, identity), the device store, the router,
// the app shell. Each door boots its own copy, so sign-in is per door. Browser only; node tests use the pieces directly.
import { DOORS, doorPath } from './doors.config.js';
import { devIdentityBackends, devOwned } from './dev-backends.js';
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
import { placeholderRegistry } from '../features/today/catalog.js';
import { createDevTraining } from '../features/training/dev.js';
import { registerTraining } from '../features/training/register.js';
import { registerWater } from '../features/water/register.js';
import { layoutKey } from '../features/today/layout-model.js';

export async function boot(doorId, { win = window, kv = idbKv(), owned = devOwned } = {}) {
  const door = DOORS[doorId]; if (!door) throw new Error('Unknown door ' + doorId);
  const siteRoot = new URL('../', import.meta.url), appRoot = new URL('app/', siteRoot);
  setIconBase(new URL('design/kit/icons.svg', siteRoot).href);
  const html = win.document.documentElement; html.dataset.door = door.id; if (!html.dataset.look) html.dataset.look = 'precision';
  watchSize(html, win);

  const bus = createBus({ strict: false }), time = createTime({ bus }); time.start();
  const identity = createIdentity({ ...devIdentityBackends(), bus }); await identity.ready;
  const store = createTodayStore(kv), registry = placeholderRegistry({ skip: ['training', 'water'] });
  await seedLayout(store, win);          // development only: ?widgets=training:L puts that widget first, at that size
  const todayKey = () => time.toZone(time.now()).date, dev = await createDevTraining({ bus, today: todayKey, now: () => time.now(), long: /[?&]long=1/.test(win.location.search) });
  dev.widget = registerTraining({ model: dev.model, registry, who: /[?&]long=1/.test(win.location.search) ? 'Alexandrina-Maximiliane Featherstonehaugh-Brandenburg' : identity.me()?.displayName || 'You', engine: dev.engine, today: todayKey }); win.__training = dev;
  const nowMin = () => { const t = time.toZone(time.now()); return t.hour * 60 + t.minute; };
  win.__water = await registerWater({ registry, bus, today: todayKey, nowMin });
  const { loc, win: hw } = browserHash(win);
  const router = createRouter({ table: ROUTES, landing: door.landing, loc, win: hw, closeSheet: () => sheetCount() > 0 && (closeTopSheet(), true), onRoute: (r) => bus.emit('route.changed', { door: door.id, screen: r.name }) });
  const app = createApp({ root: win.document.getElementById('app-root'), door, router, registry, owned, store, time, identity, doorUrl: (a) => { const p = doorPath(a); return p ? new URL(p, appRoot).href : null; } });
  router.start(); await app.render();
  time.onDayChange(() => app.render());
  for (const t of ['profile.changed', 'household.changed']) bus.on(t, () => app.render());
  win.__today = { app, router, store, kv, bus };          // development hook for tools/test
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
