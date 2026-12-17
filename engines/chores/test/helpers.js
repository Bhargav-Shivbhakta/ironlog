// Test wiring: the real store on the in-memory backend and the real bus; two phones can share one server.
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createChores } from '../engine.js';

export const tick = () => new Promise((r) => setTimeout(r, 0));
export const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
export const NAMES = { alex: 'Alex', sam: 'Sam' };
export function setup({ uid = 'alex', server = createMemoryServer({ clock: () => 1000 }), today = '2026-12-14', hhmm = '09:40', deps = {}, kv = memoryKv(), strict = false, extra = {} } = {}) {
  const bus = createBus({ now: () => 1, strict }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => `id${uid}${++n}` });
  store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => false });
  for (const k of ['chores', 'choreLog']) store.watch(k, [], () => {});            // a phone that is open listens, so the other phone's writes arrive
  store.watch('settings', [], () => {}, { owner: null });
  const events = []; for (const t of ['chore.done', 'chore.undone', 'chore.passed', 'chore.snoozed', 'automation.ran']) bus.on(t, (e) => events.push([e.type, e.data]));
  const state = { today, hhmm, ms: 5000 };
  const chores = createChores({ store, bus, today: () => state.today, hhmm: () => state.hhmm, now: () => state.ms++, me: () => uid, people: () => ['alex', 'sam'], nameOf: (x) => NAMES[x] || x, kv, deps, ...extra });
  return { chores, store, bus, events, server, kv, state };
}
export const chore = (id, o = {}) => ({ name: id, freqType: 'daily', assignedTo: ['alex'], lastCompleted: null, notes: null, estimatedMinutes: 10, ...o });
export async function seed(store, list) { for (const [id, c] of list) await store.create('chores', c, { id }); }
