// The Training engine: stores through data/ (one record per session / check-in / cardio session) and emits on the bus.
// Pure logic lives in the sibling modules; this file only reads, writes and announces.
// Kinds used: workouts (fixed id `${date}:${mode}:${day}`), checkins (fixed id = date), cardio (random), trainingPlan (fixed: 'plan','overrides','custom').
import { buildPlan } from './plan.js';
import { addDays } from '../time/civil.js';
import { sortLifts, lastExerciseLog, lastTimeText, priorSets, prFor, strengthSeries, exKey } from './history.js';
import { readinessFor, buildCheckin, dayName } from './checkin.js';
import { muscleVolume, backToBack, recoveryOverlap, trainingSplit, weeklyTonnage } from './muscles.js';
import { normalizeSet, bestE1rm, countedSets } from './sets.js';
import { nextSession, stallCount } from './progression.js';
import { trainedDates, workoutStreak, compare } from './streak.js';
import { createTools } from './engine-tools.js';
import { addSession } from './session.js';
import { createMeta } from './meta-tools.js';

export const workoutId = (date, mode, day) => `${date}:${mode}:${day}`;

// deps: {store, bus, today: () => 'YYYY-MM-DD', now: () => ms, unit: 'kg'|'lb', unitFor?: (exerciseId) => unit, historyDays: 400}
export function createTraining({ store: rawStore, bus, today, now = Date.now, unit = 'kg', unitFor = null, historyDays = 400, kv = null, profileId = 'me', startWeight = null }) {
  // One read per question (speed, REPORT 4.5/4.6): identical queries within 5 s share one answer, and any write through this engine clears them.
  // So lastTime() for 10 exercises is one read of the workouts, and Progress does not re-read all history on every open.
  const qcache = new Map(), TTL = 5000; let memo = null;
  const over = {
    query(kind, filters, opts) {
      const key = kind + '|' + JSON.stringify([filters, opts]), hit = qcache.get(key), t = now();
      if (hit && t - hit.t < TTL) return hit.p.then((r) => r.slice());
      const p = Promise.resolve(rawStore.query(kind, filters, opts)); qcache.set(key, { t, p }); p.catch(() => qcache.delete(key));
      return p.then((r) => r.slice());
    },
  };
  // a proxy, so every other method (class methods too) still runs on the real store
  const store = new Proxy(over, { get: (o, k) => (k in o ? o[k] : typeof rawStore[k] === 'function' ? rawStore[k].bind(rawStore) : rawStore[k]), set: (o, k, v) => { o[k] = v; return true; } });
  for (const w of ['create', 'update', 'softDelete', 'hardDelete', 'restore']) if (typeof rawStore[w] === 'function') store[w] = (...a) => { qcache.clear(); memo = null; return rawStore[w](...a); };
  const uf = unitFor || (() => unit);
  let planCache = null, planKey = null;
  const emit = (type, data) => bus && bus.emit(type, data);
  // the partner's records are read from the server (a cold device cache would answer with nothing)
  const owner = (o) => (o && o.owner ? { owner: o.owner, source: 'server' } : {});

  // ---- reads ----
  async function lifts(o = {}) {
    const from = addDays(o.today || today(), -(o.days || historyDays));
    return sortLifts(await store.query('workouts', [['date', '>=', from]], owner(o)));
  }
  const workout = (date, mode, day, o = {}) => store.get({ kind: 'workouts', id: workoutId(date, mode, day), owner: o.owner }, owner(o));
  async function plan(date, o = {}) {
    const rec = await store.get({ kind: 'trainingPlan', id: 'plan', owner: o.owner });
    const json = rec && rec.json;
    if (!json) return null;
    if (planKey !== json) { planCache = buildPlan(typeof json === 'string' ? JSON.parse(json) : json); planKey = json; }
    return planCache ? { phase: planCache.phaseFor(date), deload: planCache.deloadFor(date), resolved: planCache.resolve(date), engine: planCache } : null;
  }
  async function overrides(o) { const r = await store.get({ kind: 'trainingPlan', id: 'overrides', owner: o && o.owner }); return (r && r.byDate) || {}; }
  // the plan day a date follows: a one-day swap, or the weekday itself ('__rest' = rest day)
  async function dayFor(date, o) { const ov = (await overrides(o))[date]; return ov || dayName(date); }

  // ---- writes ----
  async function saveWorkout({ date, mode = 'regular', day, exercises }) {
    const clean = exercises.map((e) => ({ ...e, sets: (e.sets || []).map(normalizeSet) }));
    const data = { date, day, mode, exercises: clean };
    const ref = await store.create('workouts', data, { id: workoutId(date, mode, day) });
    emit('workout.saved', { date, dayKey: day });
    return ref;
  }
  // One set at a time (the one-tap path): merges the set into that exercise of the session record.
  async function saveSet({ date, mode = 'regular', day, exercise, index = null, set }) {
    const cur = await workout(date, mode, day);
    const exs = cur ? cur.exercises.map((e) => ({ ...e, sets: e.sets.slice() })) : [];
    let ex = exs.find((e) => e.id === exercise.id);
    if (!ex) { ex = { id: exercise.id, name: exercise.name, sets: [] }; if (exercise.supersetId != null) ex.supersetId = exercise.supersetId; exs.push(ex); }
    const s = normalizeSet(set);
    if (index == null || index >= ex.sets.length) ex.sets.push(s); else ex.sets[index] = s;
    const ref = await saveWorkout({ date, mode, day, exercises: exs });
    return { ref, set: s };
  }
  // Same record the old app wrote: sessions[] plus sessionDurationSec (the sum), which the session-length chart and the energy ring read.
  async function finishWorkout({ date, mode = 'regular', day, startedAt, endedAt = now() }) {
    const cur = await workout(date, mode, day), a = addSession(cur, { startedAt }, endedAt);
    await store.update({ kind: 'workouts', id: workoutId(date, mode, day) }, { sessions: a.sessions, sessionDurationSec: a.sessionDurationSec });
    emit('workout.finished', { date, durationSec: a.durationSec });
    return a.durationSec;
  }
  const cardio = {
    async save(entry) { const ref = await store.create('cardio', entry); emit('cardio.saved', { id: ref.id, date: entry.date }); return ref; },
    list: (o = {}) => store.query('cardio', [['date', '>=', addDays(today(), -(o.days || historyDays))]], owner(o)),
  };
  async function saveCheckin(date, form, profile, opts) {
    const rec = buildCheckin(date, form, profile, opts);
    await store.create('checkins', rec, { id: date });
    emit('checkin.saved', { date });
    return rec;
  }
  const checkin = (date, o = {}) => store.get({ kind: 'checkins', id: date, owner: o.owner }, owner(o));
  async function swapDay(date, day) {   // day: weekday name, '__rest', or null to go back to the plan
    await store.create('trainingPlan', { byDate: { [date]: day } }, { id: 'overrides' });
    emit('training.planChanged', {});
  }
  const customExercise = {
    async save(day, ex) { await store.create('trainingPlan', { byDay: { [day]: { [ex.id]: ex } } }, { id: 'custom' }); emit('training.planChanged', {}); },
    async remove(day, id) { await store.create('trainingPlan', { byDay: { [day]: { [id]: null } } }, { id: 'custom' }); emit('training.planChanged', {}); },
    async list(day, o) { const r = await store.get({ kind: 'trainingPlan', id: 'custom', owner: o && o.owner }); return Object.values(((r && r.byDay) || {})[day] || {}).filter(Boolean); },
  };

  // ---- derived (all from the person's own records) ----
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
  async function pr(exercise, date, weight, reps, o) { return prFor(priorSets(await lifts(o), exercise.id, date, exercise.name), weight, reps); }
  async function strength(exName, o) { return strengthSeries(await lifts(o), exName); }
  // next session prefilled (auto progression). opts: {mode, repMin, repMax, sets, readiness}
  async function progression(exercise, date, opts = {}, o) {
    const l = await lifts(o), u = uf(exercise.id);
    const stalls = stallCount(l.filter((w) => w.date < date), exercise, u);
    return nextSession(l, { ...exercise, ...opts }, { ...opts, unit: u, beforeDate: date, stalls });
  }
  async function readiness(date, o) { return readinessFor(await checkin(date, o)); }
  async function recovery(o = {}) {
    const t = o.today || today(), l = await lifts(o);
    const mv = muscleVolume(l, t, uf);
    return { ...mv, backToBack: backToBack(l, t), split: trainingSplit(l, t), tonnage: weeklyTonnage(l, uf) };
  }
  async function overlap(date, planned, o) { return recoveryOverlap(date, planned, await lifts(o)); }
  async function streak(prof, o) {
    const [daily, l] = await Promise.all([store.query('checkins', [['date', '>=', addDays((o && o.today) || today(), -500)]], owner(o)), lifts({ ...o, days: 500 })]);   // bounded: the streak looks back 500 days at most
    return workoutStreak(prof, trainedDates(daily, l).trained, o && o.today || today());
  }
  // partner view: partner records are read through the store, which checks the share level (none = permission-denied)
  async function comparePartner({ partnerUid, myProf, partnerProf, myName = 'me', partnerName = 'partner', weekStart = 'mon' }) {
    const [md, ml, pd, pl] = await Promise.all([store.query('checkins', []), lifts({ days: 120 }), store.query('checkins', [], owner({ owner: partnerUid })), lifts({ days: 120, owner: partnerUid })]);
    return compare({ name: myName, lifts: ml, daily: md, prof: myProf, unitFor: uf }, { name: partnerName, lifts: pl, daily: pd, prof: partnerProf, unitFor: uf }, today(), weekStart);
  }
  const meta = createMeta({ store, bus, today, unit });
  const tools = kv ? createTools({ store, bus, today, now, unitFor: uf, kv, profileId, startWeight, historyDays }) : {};
  return { ...tools, ...meta, lifts, workout, plan, dayFor, saveWorkout, saveSet, finishWorkout, cardio, saveCheckin, checkin, swapDay, customExercise, lastTime, records, pr, strength, progression, readiness, recovery, overlap, streak, comparePartner };
}
