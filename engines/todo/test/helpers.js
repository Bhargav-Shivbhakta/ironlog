// A To-Do engine on the in-memory store, with a clock the test can move. Made-up people only.
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createTodo } from '../index.js';

export const TODAY = '2026-12-14';
export const PEOPLE = [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }];
export async function device({ server, uid = 'alex', hid = 'home', today = TODAY, nowMin = 580, ports, people = PEOPLE, partner = uid === 'alex' ? 'sam' : 'alex', backend: bk } = {}) {
  server = server || createMemoryServer({}); const backend = bk || createMemoryBackend({ server }), bus = createBus({ strict: false }); let n = 0;
  const store = createStore({ backend, bus, ids: () => uid + '-' + ++n + '-' + Math.random().toString(36).slice(2, 6) });
  store.plug({ session: () => ({ uid, hid }), permit: () => false });
  const clock = { today, nowMin, ms: Date.parse(today + 'T09:00:00Z') };
  const todo = createTodo({ store, bus, today: () => clock.today, nowMin: () => clock.nowMin, nowMs: () => clock.ms, me: uid, people: () => people, partnerId: () => partner, ports, tz: 'UTC' });
  await todo.load(); todo.watch(() => {}); return { todo, store, bus, server, backend, clock };
}
export const rng = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
