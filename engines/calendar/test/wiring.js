// Test wiring: the real store on the in-memory backend, the real bus, the Calendar engine with its automations. Made-up data only.
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createCalendarApp } from '../index.js';

export const tick = () => new Promise((r) => setTimeout(r, 0));
export async function setup({ uid = 'alex', server = createMemoryServer({ clock: () => 1000 }), today = '2026-12-14', nowMin = 580, ports = {}, call = null, people = [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }], partner = null, tz = 'UTC', settings = null, kv = memoryKv(), primed = true, history = true } = {}) {
  const bus = createBus({ now: () => 1, strict: false }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0;
  const store = createStore({ backend, bus, ids: () => `id${uid}${++n}` });
  store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => true, ...(history ? { historyEntry: (e) => ({ ...e }) } : {}) });
  // primed: whole-kind listeners, so a test sees every write from anywhere. The app itself never listens to all events (perf.js turns this off).
  if (primed) { for (const k of ['events', 'occasions', 'occasionCategories', 'settings']) store.watch(k, [], () => {}); store.watch('events', [], () => {}, { owner: null }); }
  const log = []; for (const t of ['event.saved', 'event.removed', 'agenda.changed', 'occasion.upcoming', 'automation.ran', 'invite.changed']) bus.on(t, (e) => log.push([e.type, e.data]));
  const st = { today, nowMin, ms: 5000 };
  const E = createCalendarApp({ store, bus, today: () => st.today, nowMin: () => st.nowMin, me: uid, people: () => people, partnerId: () => partner, hasHousehold: () => true, ports, call, kv, nowMs: () => st.ms++, tz, locale: 'en-GB' });
  if (settings) await store.create('settings', settings, { id: 'calendar' });
  await E.load(); await E.ready(); E.st = st; E.log = log; E.bus = bus; E.store = store; E.kv = kv; return E;
}
