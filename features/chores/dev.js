// Dev wiring: an in-memory store and bus, the Chores engine, the model, made-up data. Real Firebase replaces the backend later; nothing else in features/chores changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createChores } from '../../engines/chores/index.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createModel } from './model.js';
import { seedSample, seedHistory, PEOPLE, NAMES } from './sample.js';

// deps: {bus, today: () => 'YYYY-MM-DD', hhmm: () => 'HH:MM', now?, kv?, people?: 2|3, long?: bool, empty?: bool, history?: bool, freeSlots?}
export async function createDevChores({ bus, today, hhmm = () => '09:40', now = Date.now, kv = memoryKv(), people = 2, long = false, big = false, empty = false, history = false, uid = 'alex', schedule = null, blocks = null, identity = null, names = NAMES, call = null, flags = null } = {}) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'dc' + ++n });
  store.plug({ session: () => ({ uid, hid: 'home' }), permit: () => false });
  for (const k of ['chores', 'choreLog']) store.watch(k, [], () => {}); store.watch('settings', [], () => {}, { owner: null }); store.watch('settings', [], () => {});
  const ids = PEOPLE.slice(0, people), groc = []; let tick = 5000;
  // the real port's shape (integration/needs.js: grocery.addLines / removeLines): lines in, a token out, the token removes them
  const grocery = { add: async (l) => { const names = l.map((x) => (typeof x === 'string' ? x : x.name)); groc.push(...names); return names; }, remove: async (t) => { (t || []).forEach((x) => { const i = groc.indexOf(x); if (i >= 0) groc.splice(i, 1); }); }, onList: async () => groc.slice() };
  const engine = createChores({ store, bus, today, hhmm, now: () => tick++, me: () => uid, people: () => ids, nameOf: (x) => names[x] || x, kv, deps: { grocery }, ...(call ? { call } : {}), ...(flags ? { flags } : {}) });
  if (!empty) await seedSample({ engine, store }, today(), { long, big, robin: people > 2 });
  if (history) await seedHistory({ store }, today());
  const model = createModel({ engine, who: () => uid, people: () => ids, nameOf: (x) => names[x] || x, today, kv, grocery, schedule: schedule && (() => schedule), blocks, identity });
  await model.load();
  return { model, engine, store, server, grocery, groc };
}
