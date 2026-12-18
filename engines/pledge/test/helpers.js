// A device for tests: the in-memory store (data/store), a bus, and the Pledge engine on them. Everything is made up.
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createPledge } from '../index.js';

export const clockOf = (state) => ({ today: () => state.date, nowMin: () => state.min, now: () => Date.parse(state.date + 'T12:00:00Z') + state.min * 60000 });
export function device({ server = createMemoryServer(), uid = 'ann', state = { date: '2026-12-14', min: 600 }, people = [{ uid: 'ann', name: 'Ann' }, { uid: 'bo', name: 'Bo' }], ports = {}, call = null, storage = null, online = true, permit = null } = {}) {
  const backend = createMemoryBackend({ server, online }), bus = createBus({ strict: false }), events = []; bus.on('pledge.dayMarked', (e) => events.push(['dayMarked', e.data])); bus.on('pledge.completed', (e) => events.push(['completed', e.data]));
  let n = 0; const store = createStore({ backend, bus, ids: () => uid + '-' + ++n });
  store.plug({ session: () => ({ uid, hid: 'home' }), historyEntry: (e) => ({ ...e }), permit: permit || ((action, kind, owner) => action === 'read' && kind === 'pledgeShares' && owner === 'ann') });
  const c = clockOf(state), engine = createPledge({ store, bus, ...c, me: () => uid, people: () => people, myName: people.find((p) => p.uid === uid).name, ports, call, storage });
  return { engine, store, bus, backend, server, state, events };
}
export const DAYS = [0, 1, 2, 3, 4, 5, 6];
export const mk = (o = {}) => ({ title: 'Read 20 minutes', kind: 'own', days: DAYS, length: 14, start: '2026-12-08', misses: 2, ...o });
