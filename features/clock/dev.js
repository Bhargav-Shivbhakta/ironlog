// Dev wiring: an in-memory store and bus, the real Clock engine and automations, made-up data. Real Firebase replaces the backend later; nothing else here changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createClock } from '../../engines/clock/engine.js';
import { hour24 } from '../../core/ui/time-text.js';
import { seedSample } from './sample.js';

// deps: {bus, today: () => 'YYYY-MM-DD', hhmm: () => 'HH:MM', kv?, deps?, zone?, seed?: true, long?, big?, empty?, running?}
export async function createDevClock({ bus, today, hhmm, kv = null, deps = {}, zone = 'UTC', seed = true, long = false, big = false, empty = false, running = true, fixed = true, speed = 1, ring = false }) {
  const [y, m, d] = today().split('-').map(Number), [h, mi] = hhmm().split(':').map(Number), t0 = Date.UTC(y, m - 1, d, h, mi, 0), r0 = Date.now();
  const now = () => (fixed ? t0 + (Date.now() - r0) * speed : Date.now());
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'dc' + ++n });
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => false });
  for (const k of ['alarms', 'focusSessions', 'reminders', 'settings', 'checkins', 'workouts', 'tasks']) store.watch(k, [], () => {});
  const k = kv || memoryKv(), blocks = [{ id: 'b1', start: '09:00', end: '10:30', activity: 'Deep work', done: false }, { id: 'b2', start: '11:00', end: '11:45', activity: 'Study', done: false }];
  const E = createClock({ store, bus, kv: k, now, zone: () => zone, use24: hour24, deps: { schedule: { blocks: async () => blocks, tick: async () => {} }, todo: { openTasks: async () => [{ id: 'k1', title: 'Write the report' }, { id: 'k2', title: 'Book the dentist' }] }, ...deps } });
  const autoLoader = async () => (await import('../../engines/clock/rules.js')).createClockAutomations(E, { kv: k, bus });
  await E.load();
  if (seed && !empty) await seedSample(E, { long, big, running });
  if (ring) { const t = new Date(now() + 2 * 60000); await E.saveAlarm({ time: String(t.getUTCHours()).padStart(2, '0') + ':' + String(t.getUTCMinutes()).padStart(2, '0'), label: 'Ring test', days: [], sound: 'beep', snoozeMax: 2, brief: true }); }      // shows the snooze count and, after Stop, the day (rating gaps 5 and 7)
  return { engine: E, autoLoader, store, now };
}
