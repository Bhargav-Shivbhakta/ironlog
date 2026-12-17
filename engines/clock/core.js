// The shared context of the Clock engine: the in-memory copy of the person's clock data, saving it through the store, ids, events, undo helpers.
// Kinds: `alarms` (one record each), `focusSessions` (one each), `reminders` (what the server rings), `settings`/`clock` (timers, stopwatch, cities, goal, history, preferences, running focus).
import { dateKey, deviceZone } from '../time/civil.js';
import { CFG } from './config.js';
import * as FC from './focus.js';
import * as SW from './stopwatch.js';

const RESERVED = ['owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'lastChangeId', 'deleted', 'v'];           // set by the store, never by us
const clean = (o) => { const x = JSON.parse(JSON.stringify(o, (k, v) => (v === undefined ? null : v))); for (const k of RESERVED) delete x[k]; return x; };
export const DEFAULT_DOC = () => ({ timers: [], stopwatch: SW.idle(), worldCities: [], focusGoal: CFG.focus.goalDefault, history: [], recents: [], sleepLog: {}, focusLive: null, prefs: {} });
export const DEFAULT_PREFS = { snooze: CFG.snooze.fallback, hour24: true, focus: { work: 25, brk: 5, rounds: CFG.focus.rounds, label: '', ambient: '' }, sleep: {}, native: { on: false, mode: 'alarmkit' }, push: { on: false },
  travel: { on: false }, actions: true, autoModes: {}, together: {}, ringVolume: 1, ramp: false };

// d: {store, bus, kv, now, zone, me, deps}  deps: {schedule, todo, training, pledge, cook, rooms, native, push, call, trips, health, flags}
export function createCore(d) {
  const now = d.now || Date.now, zone = () => (d.zone ? d.zone() : deviceZone()), ext = d.deps || {}, { store, bus } = d;
  const kv = d.kv || { get: async () => undefined, set: async () => {}, del: async () => {} };
  const C = { now, zone, today: () => dateKey(now(), zone()), ext, store, bus, kv, clean, d };
  C.s = { loaded: false, alarms: [], doc: DEFAULT_DOC(), sessions: [], focus: FC.idle(), ring: null, queue: [], fired: {}, lastCheck: now(), last: null, remindersSeen: [], seq: 0 };
  C.emit = (type, data) => { try { return bus && bus.emit(type, data); } catch { return null; } };    // an event the catalogue has not got yet never breaks an action
  C.id = (p) => p + now().toString(36).slice(-5) + (++C.s.seq).toString(36);
  C.prefs = () => ({ ...DEFAULT_PREFS, ...(C.s.doc.prefs || {}), focus: { ...DEFAULT_PREFS.focus, ...((C.s.doc.prefs || {}).focus || {}) }, native: { ...DEFAULT_PREFS.native, ...((C.s.doc.prefs || {}).native || {}) }, push: { ...DEFAULT_PREFS.push, ...((C.s.doc.prefs || {}).push || {}) }, travel: { ...DEFAULT_PREFS.travel, ...((C.s.doc.prefs || {}).travel || {}) } });
  // one write path for the settings document: merge, remember locally, tell the app
  C.saveDoc = async (fields) => { Object.assign(C.s.doc, fields); await store.create('settings', clean(fields), { id: 'clock' }); C.emit('settings.changed', { area: 'clock', keys: Object.keys(fields) }); };
  C.setPrefs = async (patch) => { const p = { ...(C.s.doc.prefs || {}), ...patch }; await C.saveDoc({ prefs: p }); return C.prefs(); };
  C.log = async (type, title, meta) => { const { log } = await import('./history.js'); await C.saveDoc({ history: log(C.s.doc.history, type, title, meta, now()) }); };
  // a toast result: message plus an Undo that puts back the exact earlier state
  C.res = (msg, undo, extra = {}) => ({ msg, undo, ...extra });
  C.alarmById = (id) => C.s.alarms.find((a) => a.id === id);
  C.putAlarm = async (a) => { const i = C.s.alarms.findIndex((x) => x.id === a.id); if (i >= 0) C.s.alarms[i] = a; else C.s.alarms.push(a); await store.create('alarms', clean(a), { id: a.id }); return a; };
  C.dropAlarm = async (id) => { C.s.alarms = C.s.alarms.filter((a) => a.id !== id); await store.softDelete({ kind: 'alarms', id }); };
  C.saveFocusLive = async () => { const f = C.s.focus; const live = f.phase === 'idle' ? null : f; await kv.set('clock.focus', live); await C.saveDoc({ focusLive: live }); };
  return C;
}
