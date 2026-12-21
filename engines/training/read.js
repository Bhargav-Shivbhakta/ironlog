// The Training read engine: the questions today's first screen asks (the day, the plan, the check-in, last time and progression for each exercise, the plan-settings docs,
// the streak, the live session, the running rests), answered from reads only. The full engine (engine.js) uses these same functions, so the peek and the full widget
// count the same way; writes, events and the other tools stay in the engine. The one read that wrote (restoring the rests dropped finished timers from the device) is
// here without the write: engine-tools.js still does it when the full app loads.
import { addDays } from '../time/civil.js';
import { buildPlan } from './plan.js';
import { sortLifts, lastExerciseLog, lastTimeText, exKey } from './history-core.js';
import { readinessFor, dayName } from './checkin-core.js';
import { countedSets, bestE1rm } from './sets-core.js';
import { nextSession, stallCount } from './progression-core.js';
import { trainedDates, workoutStreak } from './streak-core.js';
import { normalizeRemovals, warmupDone, orderKey, applyOrder, workoutSetFor, periodCardioNote, hasPeriodMode } from './planmeta-read.js';
import { restoreRests } from './rest-core.js';
import { LIVE_KEY, REST_KEY } from './session-core.js';

export const workoutId = (date, mode, day) => `${date}:${mode}:${day}`;
const clean = (m) => Object.fromEntries(Object.entries(m || {}).filter(([, v]) => v != null));
const owner = (o) => (o && o.owner ? { owner: o.owner, source: 'server' } : {});

// deps: {store, today: () => 'YYYY-MM-DD', historyDays?: 400, unitFor?: (exerciseId) => 'kg'|'lb', kv?}
export function createRead({ store, today, historyDays = 400, unitFor = () => 'kg', kv = null }) {
  let planCache = null, planKey = null;
  const doc = (id, o) => store.get({ kind: 'trainingPlan', id, owner: o && o.owner }, o && o.owner ? { owner: o.owner, source: 'server' } : undefined);
  async function lifts(o = {}) { const from = addDays(o.today || today(), -(o.days || historyDays)); return sortLifts(await store.query('workouts', [['date', '>=', from]], owner(o))); }
  const workout = (date, mode, day, o = {}) => store.get({ kind: 'workouts', id: workoutId(date, mode, day), owner: o.owner }, owner(o));
  async function plan(date, o = {}) {
    const rec = await store.get({ kind: 'trainingPlan', id: 'plan', owner: o.owner }), json = rec && rec.json;
    if (!json) return null;
    if (planKey !== json) { planCache = buildPlan(typeof json === 'string' ? JSON.parse(json) : json); planKey = json; }
    return planCache ? { phase: planCache.phaseFor(date), deload: planCache.deloadFor(date), resolved: planCache.resolve(date), engine: planCache } : null;
  }
  async function dayFor(date, o) { const r = await doc('overrides', o); return ((r && r.byDate) || {})[date] || dayName(date); }
  const checkin = (date, o = {}) => store.get({ kind: 'checkins', id: date, owner: o.owner }, owner(o));
  async function lastTime(exercise, date, o) {
    const l = await lifts(o), last = lastExerciseLog(l, exercise.id, date, exercise.name);
    return last ? { date: last.date, sets: last.ex.sets.map((s) => ({ ...s, text: lastTimeText(s) })) } : null;
  }
  async function records(exName, o) {
    const l = await lifts(o), key = exKey(exName); let heaviest = null, e1 = null, bestReps = {};
    for (const w of l) {
      const ex = (w.exercises || []).find((e) => exKey(e.name) === key); if (!ex) continue;
      for (const s of countedSets(ex.sets)) {
        if (!(s.weight > 0 && s.reps > 0)) continue;
        if (!heaviest || s.weight > heaviest.weight) heaviest = { weight: s.weight, reps: s.reps, date: w.date };
        bestReps[s.weight] = Math.max(bestReps[s.weight] || 0, s.reps);
      }
      const b = bestE1rm(ex.sets); if (b != null && (!e1 || b > e1.value)) e1 = { value: b, date: w.date };
    }
    return { heaviest, e1rm: e1, bestRepsAtWeight: bestReps };
  }
  async function progression(exercise, date, opts = {}, o) {
    const l = await lifts(o), u = unitFor(exercise.id), stalls = stallCount(l.filter((w) => w.date < date), exercise, u);
    return nextSession(l, { ...exercise, ...opts }, { ...opts, unit: u, beforeDate: date, stalls });
  }
  async function streak(prof, o) {
    const t = (o && o.today) || today(), [daily, l] = await Promise.all([store.query('checkins', [['date', '>=', addDays(t, -500)]], owner(o)), lifts({ ...o, days: 500 })]);   // bounded: the streak looks back 500 days at most
    return workoutStreak(prof, trainedDates(daily, l).trained, t);
  }
  const cardio = { list: (o = {}) => store.query('cardio', [['date', '>=', addDays(today(), -(o.days || historyDays))]], owner(o)) };
  const removals = { load: async (o) => normalizeRemovals(await doc('removals', o), today()) };
  const warmups = { done: async (date, o) => warmupDone(clean(((await doc('warmups', o)) || {}).byDate), date) };
  const units = { all: async (o) => clean(((await doc('units', o)) || {}).byId) };
  const order = { apply: async (mode, dayKey, list, o) => applyOrder(clean(((await doc('order', o)) || {}).byKey), orderKey(mode, dayKey), list) };
  const period = { workoutSet: workoutSetFor, cardioNote: periodCardioNote, enabled: hasPeriodMode };
  // the device records (a live session, the running rests): read only. A finished timer is left in the device store here; the full app drops it.
  const live = { read: async () => { try { const v = await kv.get(LIVE_KEY); return v === undefined ? null : v; } catch { return null; } } };
  const rests = { restore: async (now) => { try { return restoreRests((await kv.get(REST_KEY)) || {}, now); } catch { return {}; } } };
  return { lifts, workout, plan, dayFor, checkin, lastTime, records, progression, streak, readiness: async (date, o) => readinessFor(await checkin(date, o)), cardio, removals, warmups, units, order, period, live, rests };
}
