// Dev wiring: an in-memory store and bus, the Water engine, made-up data. Real Firebase replaces the backend later; nothing else in features/water changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createWater } from '../../engines/water/index.js';
import { seedSample } from './sample.js';

export const DEV_PLACE = { lat: 51.5, lon: -0.1, tz: 'Europe/London' };       // made up
// deps: {bus, today: () => 'YYYY-MM-DD', nowMin: () => minutes, now?: () => ms, call?, seed?: true}
export async function createDevWater({ bus, today, nowMin, now = Date.now, call = null, seed = true }) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'dw' + ++n });
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => false });
  if (seed) await seedSample({ store }, today());
  const engine = createWater({ store, bus, today, nowMin, call, place: () => DEV_PLACE, partnerUid: null });
  await engine.load(); return { engine, store, server };
}
