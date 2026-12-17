// An in-memory Grocery for tests and the dev page: the store on the memory backend, a bus, a clock you can move. Made-up data only.
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createGrocery } from '../engine.js';
import { SAMPLE_PRODUCTS, SAMPLE_CYCLE, SAMPLE_EVERY } from './fixtures.js';

export async function makeGrocery({ date = '2026-12-17', seed = true, server = null, uid = 'alex' } = {}) {
  const srv = server || createMemoryServer({ clock: () => Date.parse(date + 'T10:00:00Z') }), backend = createMemoryBackend({ server: srv });
  const bus = createBus({ strict: false }); let n = 0, day = date; const events = []; for (const t of ['product.saved', 'pantry.moved', 'stock.low', 'shop.lineAdded', 'shop.lineBought', 'shop.weekCompleted']) bus.on(t, (e) => events.push([t, e.data]));
  const store = createStore({ backend, bus, ids: () => 'i' + uid + ++n }); store.plug({ session: () => ({ uid, hid: 'home' }), permit: () => false });
  const g = createGrocery({ store, bus, today: () => day, now: () => Date.parse(day + 'T10:00:00Z') + n, rand: () => 0.5 });
  if (seed) {
    await g.saveSettings({ startDate: '2026-12-12', activeWeek: 1, weeklyBudget: 60, cycle: SAMPLE_CYCLE, everyWeek: SAMPLE_EVERY });
    for (const { id, ...p } of SAMPLE_PRODUCTS) await store.create('products', p, { id });
  }
  return { g, store, bus, events, server: srv, setDay: (d) => { day = d; } };
}
