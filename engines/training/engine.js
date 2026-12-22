// The Training engine: stores through data/ (one record per session / check-in / cardio session) and emits on the bus.
// Pure logic lives in the sibling modules; this file only reads, writes and announces.
// Kinds used: workouts (fixed id `${date}:${mode}:${day}`), checkins (fixed id = date), cardio (random), trainingPlan (fixed: 'plan','overrides','custom').
import { createRead, workoutId } from './read.js';
import { buildPlan } from './plan.js';
import { nextSession } from './progression.js';
import { moreReads } from './read-more.js';
import { addDays } from '../time/civil.js';
import { priorSets, prFor, strengthSeries } from './history.js';
import { buildCheckin } from './checkin.js';
import { muscleVolume, backToBack, recoveryOverlap, trainingSplit, weeklyTonnage } from './muscles.js';
import { normalizeSet } from './sets.js';

import { compare } from './streak.js';
import { createTools } from './engine-tools.js';
import { addSession } from './session.js';
import { createMeta } from './meta-tools.js';

export { workoutId } from './read.js';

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
  // the reads of today's first screen live in read.js (the peek uses the same ones)
  const { lifts, workout, plan, dayFor, checkin, lastTime, progression, readiness, custom } = createRead({ store, today, historyDays, unitFor: uf, buildPlan, nextSession });
  const { records, streak } = moreReads({ store, today, lifts });
  const emit = (type, data) => bus && bus.emit(type, data);
  // the partner's records are read from the server (a cold device cache would answer with nothing)
  const owner = (o) => (o && o.owner ? { owner: o.owner, source: 'server' } : {});

  // ---- reads ----
  // the plan day a date follows: a one-day swap, or the weekday itself ('__rest' = rest day)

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
  const checkinWeight = async () => ((await store.query('checkins', [['weight', '>', 0]], { orderBy: [['date', 'desc']], limit: 1 }))[0] || {}).weight || null;   // the person's latest weigh-in
  async function pr(exercise, date, weight, reps, o) { return prFor(priorSets(await lifts(o), exercise.id, date, exercise.name), weight, reps); }
  async function strength(exName, o) { return strengthSeries(await lifts(o), exName); }
  // next session prefilled (auto progression). opts: {mode, repMin, repMax, sets, readiness}
  async function recovery(o = {}) {
    const t = o.today || today(), l = await lifts(o);
    const mv = muscleVolume(l, t, uf);
    return { ...mv, backToBack: backToBack(l, t), split: trainingSplit(l, t), tonnage: weeklyTonnage(l, uf) };
  }
  async function overlap(date, planned, o) { return recoveryOverlap(date, planned, await lifts(o)); }
  // partner view: partner records are read through the store, which checks the share level (none = permission-denied)
  async function comparePartner({ partnerUid, myProf, partnerProf, myName = 'me', partnerName = 'partner', weekStart = 'mon' }) {
    const [md, ml, pd, pl] = await Promise.all([store.query('checkins', []), lifts({ days: 120 }), store.query('checkins', [], owner({ owner: partnerUid })), lifts({ days: 120, owner: partnerUid })]);
    return compare({ name: myName, lifts: ml, daily: md, prof: myProf, unitFor: uf }, { name: partnerName, lifts: pl, daily: pd, prof: partnerProf, unitFor: uf }, today(), weekStart);
  }
  const meta = createMeta({ store, bus, today, unit });
  const tools = kv ? createTools({ store, bus, today, now, unitFor: uf, kv, profileId, startWeight, historyDays }) : {};
  const flush = () => { qcache.clear(); memo = null; };   // after writes made straight on the store (restore from a file)
  return { ...tools, ...meta, flush, checkinWeight, custom, lifts, workout, plan, dayFor, saveWorkout, saveSet, finishWorkout, cardio, saveCheckin, checkin, swapDay, customExercise, lastTime, records, pr, strength, progression, readiness, recovery, overlap, streak, comparePartner };
}
