// The dev wiring of the Training feature: the in-memory store (data/store memory backend), the bus, the Training engine and the model,
// seeded with made-up sample data. Real Firebase replaces the backend later; nothing else in features/training changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createTraining } from '../../engines/training/index.js';
import { createModel } from './model.js';
import { seedSample, sampleProfile } from './sample.js';
import { memoryKv } from '../../data/sync/kv.js';

// The device store `kv` here is a memory one: the sample records are in memory too, so today's ticks, skips and rest timers start fresh on every reload
// (with real data they go to the device store and survive a reload; the engine already supports that).
// deps: {bus, kv, today: () => 'YYYY-MM-DD', now?: () => ms, partnerName?: 'Sam'}
export async function createDevTraining({ bus, kv = memoryKv(), today, now = Date.now, long = false, partnerName = long ? 'Maximiliane-Alexandrina Featherstonehaugh' : 'Sam', seed = true, health, dietMenus, photos, ai, connect, permit = () => false, sharing }) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'dev' + ++n });
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit });
  const units = {};
  const engine = createTraining({ store, bus, today, now, unit: 'kg', unitFor: (id) => units[id] || 'kg', kv, profileId: 'alex', startWeight: 80 });
  if (seed) await seedSample({ engine, store }, today(), { long });
  const profile = sampleProfile(today());
  const pl = await engine.plan(today());                      // the lighter plan for period days: same exercises, one set fewer
  if (pl) profile.periodWorkouts = Object.fromEntries(Object.entries(pl.resolved.workouts).map(([d, l]) => [d, l.map((x) => ({ ...x, sets: Math.max(2, x.sets - 1) }))]));
  const model = createModel({ photos, ai, connect, health, sharing, dietMenus, engine, store, today, now, kv, profile, units, profileId: 'alex',
    diet: async () => (long ? { kcal: [123456, 234567], protein: [96543, 150321] } : { kcal: [1240, 2300], protein: [96, 150] }),                 // made up: the Diet engine feeds this later
    partnerStreak: async () => ({ name: partnerName, days: 6 }) });                  // made up: Sharing feeds this later
  return { model, engine, store, profile, server };
}
