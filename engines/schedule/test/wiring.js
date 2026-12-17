// Test wiring: the real store on the in-memory backend, the real bus, the Schedule engine with its automations. Made-up data only.
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createScheduleApp } from '../index.js';
import { starter } from '../routines.js';

export const tick = () => new Promise((r) => setTimeout(r, 0));
export const settle = async () => { for (let i = 0; i < 8; i++) await tick(); };
export function setup({ uid = 'alex', server = createMemoryServer({ clock: () => 1000 }), today = '2026-12-14', hhmm = '09:40', deps = {}, kv = memoryKv(), wire = true, routine = 'office' } = {}) {
  const bus = createBus({ now: () => 1, strict: false }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => `id${uid}${++n}` });
  store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => false });
  for (const k of ['routines', 'blockDone', 'events', 'scheduleCategories', 'focusSessions']) store.watch(k, [], () => {});
  store.watch('settings', [], () => {}); store.watch('settings', [], () => {}, { owner: null }); store.watch('events', [], () => {}, { owner: null });
  const log = []; for (const t of ['block.ticked', 'automation.ran', 'routine.changed', 'event.saved', 'event.removed', 'agenda.changed', 'day.shapeChanged']) bus.on(t, (e) => log.push([e.type, e.data]));
  const state = { today, hhmm, ms: 5000 };
  const S = createScheduleApp({ store, bus, today: () => state.today, hhmm: () => state.hhmm, now: () => state.ms++, me: () => uid, kv, deps, wire });
  S.state = state; S.log = log; S.bus = bus;
  S.useRoutine = async (id = routine) => { const r = starter(id); await S.saveWeek(Object.fromEntries(Object.entries(r.days).map(([d, b]) => [d, { blocks: b }]))); };
  return S;
}
