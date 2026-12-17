// Test wiring: the real store on the in-memory backend, the real bus, the Clock engine. Made-up data only.
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createClock } from '../index.js';
import { createClockAutomations } from '../rules.js';

export const tick = () => new Promise((r) => setTimeout(r, 0));
export async function setup({ uid = 'alex', start = Date.UTC(2026, 11, 14, 6, 0), zone = 'UTC', deps = {}, kv = memoryKv(), server = createMemoryServer({ clock: () => 1000 }) } = {}) {
  const bus = createBus({ now: () => 1, strict: false }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => `id${uid}${++n}` });
  store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => false });
  for (const k of ['alarms', 'focusSessions', 'reminders', 'settings', 'checkins', 'workouts', 'tasks']) store.watch(k, [], () => {});
  const log = []; for (const t of ['alarm.fired', 'timer.done', 'focus.ended', 'focus.started', 'alarm.snoozed', 'automation.ran']) bus.on(t, (e) => log.push([e.type, e.data]));
  const state = { ms: start };
  const E = createClock({ store, bus, kv, now: () => state.ms, zone: () => zone, deps });
  const auto = createClockAutomations(E, { kv, bus }); await E.load();
  return Object.assign(E, { state, log, bus, store, auto, kv, advance: (min) => { state.ms += min * 60000; } });
}
