// Dev wiring: an in-memory store and bus, the Budget engine, made-up data. Real Firebase replaces the backend later; nothing else in features/budget changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createBudget } from '../../engines/budget/engine.js';
import { createModel } from './model.js';
import { seedSample, SAMPLE_PEOPLE } from './sample.js';
export async function createDevBudget({ bus, today, now = Date.now, seed = true }) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'db' + ++n });
  store.plug({ session: () => ({ uid: SAMPLE_PEOPLE.me, hid: 'home' }), permit: () => false });
  const engine = createBudget({ store, bus, today, now, me: SAMPLE_PEOPLE.me, partner: SAMPLE_PEOPLE.partner, members: () => SAMPLE_PEOPLE.members.map((x) => x.uid), ids: () => 'bd' + ++n });
  if (seed) await seedSample({ engine }, today());
  const model = createModel({ engine, members: () => SAMPLE_PEOPLE.members });
  return { engine, model, store, server };
}
