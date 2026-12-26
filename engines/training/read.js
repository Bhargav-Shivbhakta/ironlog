// The Training read engine: the questions today's first screen asks (the day, the plan, the check-in, last time and progression for each exercise, the plan-settings docs,
// the streak, the live session, the running rests), answered from reads only. The full engine (engine.js) uses these same functions, so the peek and the full widget
// count the same way; writes, events and the other tools stay in the engine. The one read that wrote (restoring the rests dropped finished timers from the device) is
// here without the write: engine-tools.js still does it when the full app loads.
import { addDays } from '../time/civil.js';
import { buildPlanCore } from './plan-core.js';
import { sortLifts, lastExerciseLog, lastTimeText } from './history-core.js';
import { readinessFor, dayName } from './checkin-core.js';
import { nextSession as nextCore, stallCount } from './progression-core.js';
import { normalizeRemovals, warmupDone, orderKey, applyOrder, workoutSetFor, periodCardioNote, hasPeriodMode } from './planmeta-read.js';
import { restoreRests } from './rest-core.js';
import { LIVE_KEY, REST_KEY } from './session-core.js';

export const workoutId = (date, mode, day) => `${date}:${mode}:${day}`;
const clean = (m) => Object.fromEntries(Object.entries(m || {}).filter(([, v]) => v != null));
// the units of each exercise; one not set yet reads as the person's default for new exercises (Training settings, doc units.def), else kg
export const withDefault = (byId, def) => new Proxy(byId, { get: (t, k) => (typeof k === 'string' && !(k in t) && k !== 'then' ? (def === 'lb' ? 'lb' : 'kg') : t[k]) });
const owner = (o) => (o && o.owner ? { owner: o.owner, source: 'server' } : {});

// deps: {store, today: () => 'YYYY-MM-DD', historyDays?: 400, unitFor?: (exerciseId) => 'kg'|'lb', kv?, buildPlan?, nextSession?}
// buildPlan and nextSession: the first paint's (plan-core.js: no warm-up rounds or notes; progression-core.js: the default rule) unless the full ones are passed (engine.js passes plan.js and progression.js)
export function createRead({ store, today, historyDays = 400, unitFor = () => 'kg', kv = null, buildPlan = buildPlanCore, nextSession = nextCore }) {
  let planCache = null, planKey = null;
  const doc = (id, o) => store.get({ kind: 'trainingPlan', id, owner: o && o.owner }, o && o.owner ? { owner: o.owner, source: 'server' } : undefined);
  async function lifts(o = {}) { const from = addDays(o.today || today(), -(o.days || historyDays)); return sortLifts(await store.query('workouts', [['date', '>=', from]], owner(o))); }
  // a deleted record is gone (the store still answers a get by id with it)
  const kept = (r) => (r && !r.deleted ? r : null);
  const workout = (date, mode, day, o = {}) => Promise.resolve(store.get({ kind: 'workouts', id: workoutId(date, mode, day), owner: o.owner }, owner(o))).then(kept);
  async function plan(date, o = {}) {
    const rec = await store.get({ kind: 'trainingPlan', id: 'plan', owner: o.owner }), json = rec && !rec.deleted && rec.json;      // a programme taken away (Undo) is gone
    if (!json) return null;
    if (planKey !== json) { planCache = buildPlan(typeof json === 'string' ? JSON.parse(json) : json); planKey = json; }
    return planCache ? { phase: planCache.phaseFor(date), deload: planCache.deloadFor(date), resolved: planCache.resolve(date), engine: planCache } : null;
  }
  async function dayFor(date, o) { const r = await doc('overrides', o); return ((r && r.byDate) || {})[date] || dayName(date); }
  const checkin = (date, o = {}) => Promise.resolve(store.get({ kind: 'checkins', id: date, owner: o.owner }, owner(o))).then(kept);
  async function lastTime(exercise, date, o) {
    const l = await lifts(o), last = lastExerciseLog(l, exercise.id, date, exercise.name);
    return last ? { date: last.date, sets: last.ex.sets.map((s) => ({ ...s, text: lastTimeText(s) })) } : null;
  }
  // exercises the person added to a weekday for good (TRN-079)
  const custom = async (day, o) => Object.values(((await doc('custom', o)) || {}).byDay?.[day] || {}).filter(Boolean);
  async function progression(exercise, date, opts = {}, o) {
    const l = await lifts(o), u = unitFor(exercise.id), stalls = stallCount(l.filter((w) => w.date < date), exercise, u);
    return nextSession(l, { ...exercise, ...opts }, { ...opts, unit: u, beforeDate: date, stalls });
  }
  const cardio = { list: (o = {}) => store.query('cardio', [['date', '>=', addDays(today(), -(o.days || historyDays))]], owner(o)) };
  const removals = { load: async (o) => normalizeRemovals(await doc('removals', o), today()) };
  const warmups = { done: async (date, o) => warmupDone(clean(((await doc('warmups', o)) || {}).byDate), date) };
  const units = { all: async (o) => { const r = (await doc('units', o)) || {}; return withDefault(clean(r.byId), r.def); } };
  const order = { apply: async (mode, dayKey, list, o) => applyOrder(clean(((await doc('order', o)) || {}).byKey), orderKey(mode, dayKey), list) };
  const period = { workoutSet: workoutSetFor, cardioNote: periodCardioNote, enabled: hasPeriodMode };
  // the device records (a live session, the running rests): read only. A finished timer is left in the device store here; the full app drops it.
  const live = { read: async () => { try { const v = await kv.get(LIVE_KEY); return v === undefined ? null : v; } catch { return null; } } };
  const rests = { restore: async (now) => { try { return restoreRests((await kv.get(REST_KEY)) || {}, now); } catch { return {}; } } };
  return { lifts, workout, plan, dayFor, checkin, lastTime, progression, custom, readiness: async (date, o) => readinessFor(await checkin(date, o)), cardio, removals, warmups, units, order, period, live, rests };
}
