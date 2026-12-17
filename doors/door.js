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

export async function boot(doorId, { win = window, kv = idbKv(), owned = devOwned } = {}) {
  const door = DOORS[doorId]; if (!door) throw new Error('Unknown door ' + doorId);
  const siteRoot = new URL('../', import.meta.url), appRoot = new URL('app/', siteRoot);
  setIconBase(new URL('design/kit/icons.svg', siteRoot).href);
  const html = win.document.documentElement; html.dataset.door = door.id; if (!html.dataset.look) html.dataset.look = 'precision';
  watchSize(html, win);

  const bus = createBus({ strict: false }), time = createTime({ bus }); time.start();
  const identity = createIdentity({ ...devIdentityBackends(), bus }); await identity.ready;
  const store = createTodayStore(kv), registry = placeholderRegistry();
  const { loc, win: hw } = browserHash(win);
  const router = createRouter({ table: ROUTES, landing: door.landing, loc, win: hw, closeSheet: () => sheetCount() > 0 && (closeTopSheet(), true), onRoute: (r) => bus.emit('route.changed', { door: door.id, screen: r.name }) });
  const app = createApp({ root: win.document.getElementById('app-root'), door, router, registry, owned, store, time, identity, doorUrl: (a) => { const p = doorPath(a); return p ? new URL(p, appRoot).href : null; } });
  router.start(); await app.render();
  time.onDayChange(() => app.render());
  for (const t of ['profile.changed', 'household.changed']) bus.on(t, () => app.render());
  win.__today = { app, router, store, kv, bus };          // development hook for tools/test
  return { app, router, identity, time, bus, kv };
}
