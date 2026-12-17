// Muscle groups, weekly volume, recovery and training split. Port of gym/index.html (MUSCLE_RULES, muscleGroupFor,
// computeMuscleVolume, groupsTrainedOn, renderRecoveryNotice/renderMuscleRecovery data, renderTrainingSplit,
// renderTonnageTrend data, exercisePriority, scienceOrderedExercises).
import { addDays, weekday } from '../time/civil.js';
import { isWarmup } from './sets.js';

export const MUSCLE_RULES = [
  ['Core', ['crunch', 'abdominal', 'plank', 'pallof', 'wood chop', 'woodchop', 'oblique', 'sit-up', 'situp', 'leg raise', 'dead bug', 'russian twist', ' core ', ' ab ']],
  ['Triceps', ['tricep', 'dip', 'pushdown', 'push-down', 'skull', 'kickback']],
  ['Biceps', ['bicep', 'hammer curl', 'preacher']],
  ['Legs', ['leg', 'squat', 'lunge', 'glute', 'thigh', 'calf', 'calves', 'hamstring', 'quad', 'hip thrust', 'step-up', 'adductor', 'abductor', 'deadlift', ' rdl ', 'hack']],
  ['Shoulders', ['shoulder', 'lateral', 'rear delt', 'rear-delt', 'delt', 'overhead', 'military', 'face pull', 'upright row', 'arnold']],
  ['Chest', ['chest', 'bench', 'pec', 'fly', 'flye', 'push-up', 'pushup', 'crossover']],
  ['Back', ['row', 'pull', 'lat ', 'lats', 'back', 'chin', 'shrug']],
  ['Biceps', ['curl']],
  ['Chest', ['press']],
];
export const MUSCLE_FALLBACK = { legs: 'Legs', back: 'Back', chest: 'Chest', shoulders: 'Shoulders', arms: 'Arms', core: 'Core', fullbody: 'Full body' };
export const MUSCLE_ORDER = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Arms', 'Legs', 'Core', 'Full body', 'Other'];

// opts.lookupCustom(id) -> a custom exercise {muscleGroup} or null (custom exercises fall back to the group picked when adding them)
export function muscleGroupFor(ex, opts = {}) {
  const name = ' ' + String(ex.name || '').toLowerCase() + ' ';
  for (const [g, keys] of MUSCLE_RULES) if (keys.some((k) => name.includes(k))) return g;
  const c = ex.muscleGroup ? ex : opts.lookupCustom ? opts.lookupCustom(ex.id) : null;
  return (c && MUSCLE_FALLBACK[c.muscleGroup]) || 'Other';
}

export const toKg = (w, unit) => (unit === 'kg' ? w : w * 0.45359237);
export const fromKg = (kg, unit) => (unit === 'kg' ? kg : kg / 0.45359237);
// unitFor(exId) -> 'kg' | 'lb' (per-exercise unit, falls back to the profile unit)
export const setVolumeKg = (unitFor, exId, s) => (!isWarmup(s) && s.weight != null && s.reps != null ? toKg(+s.weight || 0, unitFor(exId) === 'kg' ? 'kg' : 'lb') * (+s.reps || 0) : 0);

export function groupsTrainedOn(lifts, date, opts) {
  const out = new Set();
  for (const w of lifts) {
    if (w.date !== date) continue;
    for (const e of w.exercises || []) if ((e.sets || []).length) { const g = muscleGroupFor(e, opts); if (g !== 'Other') out.add(g); }
  }
  return out;
}
// Groups planned today that were also trained yesterday (informational, never blocks).
export function recoveryOverlap(date, plannedExercises, lifts, opts) {
  const y = groupsTrainedOn(lifts, addDays(date, -1), opts);
  const planned = new Set(plannedExercises.map((e) => muscleGroupFor(e, opts)).filter((g) => g !== 'Other'));
  return MUSCLE_ORDER.filter((g) => planned.has(g) && y.has(g));
}
// 7-day volume per group (kg) and the days each group was trained: {vol:{g:kg}, days:{g:[dates]}}
export function muscleVolume(lifts, today, unitFor, opts) {
  const from = addDays(today, -6), vol = {}, days = {};
  for (const w of lifts) {
    if (w.date < from || w.date > today) continue;
    for (const e of w.exercises || []) {
      if (!(e.sets || []).length) continue;
      const g = muscleGroupFor(e, opts);
      vol[g] = (vol[g] || 0) + e.sets.reduce((s, set) => s + setVolumeKg(unitFor, e.id, set), 0);
      const list = (days[g] = days[g] || []);
      if (!list.includes(w.date)) list.push(w.date);
    }
  }
  return { vol, days };
}
// Same group on two days in a row inside the 7-day window, oldest pair first: [{from, to, groups}]
export function backToBack(lifts, today, opts) {
  const out = [];
  for (let i = 6; i >= 1; i--) {
    const d2 = addDays(today, -i + 1), d1 = addDays(today, -i);
    const a = groupsTrainedOn(lifts, d1, opts), b = groupsTrainedOn(lifts, d2, opts);
    const both = MUSCLE_ORDER.filter((g) => a.has(g) && b.has(g));
    if (both.length) out.push({ from: d1, to: d2, groups: both });
  }
  return out;
}
// Sets per group over the last 30 days, more than 8 groups fold the smallest into "Other": [{group, sets}]
export function trainingSplit(lifts, today, opts) {
  const from = addDays(today, -29), counts = {};
  for (const w of lifts) {
    if (w.date < from || w.date > today) continue;
    for (const e of w.exercises || []) if ((e.sets || []).length) { const g = muscleGroupFor(e, opts); counts[g] = (counts[g] || 0) + e.sets.filter((s) => !isWarmup(s)).length; }
  }
  let groups = MUSCLE_ORDER.filter((g) => counts[g]);
  if (!groups.length) return [];
  let data = counts;
  if (groups.length > 8) {
    const keep = new Set(groups.slice().sort((a, b) => counts[b] - counts[a]).slice(0, 7));
    let other = 0; for (const g of groups) if (!keep.has(g)) other += counts[g];
    groups = MUSCLE_ORDER.filter((g) => keep.has(g));
    data = {}; for (const g of groups) data[g] = counts[g];
    data.Other = other; groups = groups.concat(['Other']);
  }
  return groups.map((g) => ({ group: g, sets: data[g] }));
}
// Total kg lifted per week (weeks start on Sunday, as the live chart), oldest first: [{week, kg}]
export function weeklyTonnage(lifts, unitFor) {
  const map = {};
  for (const w of lifts) {
    const key = addDays(w.date, -weekday(w.date));
    let t = 0;
    for (const e of w.exercises || []) for (const s of e.sets || []) t += setVolumeKg(unitFor, e.id, s);
    map[key] = (map[key] || 0) + t;
  }
  return Object.keys(map).sort().map((week) => ({ week, kg: Math.round(map[week]) }));
}

// Big compound lifts first, isolation last; ties keep programmed order.
export function exercisePriority(ex) {
  if (ex.movementType === 'compound') return 0;
  if (ex.movementType === 'isolation') return 2;
  const name = ((ex.name || '') + ' ' + (ex.equip || '')).toLowerCase();
  const COMPOUND = ['squat', 'deadlift', 'press', 'bench', 'row', 'pull-up', 'pullup', 'pulldown', 'lunge', 'dip', 'clean', 'snatch', 'thrust', 'hip thrust'];
  const ISOLATION = ['curl', 'extension', 'raise', 'fly', 'flye', 'crunch', 'kickback', 'shrug', 'lateral', 'calf'];
  if (COMPOUND.some((k) => name.includes(k))) return 0;
  if (ISOLATION.some((k) => name.includes(k))) return 2;
  return 1;
}
export const scienceOrdered = (list) => list.map((e, i) => ({ e, i })).sort((a, b) => (exercisePriority(a.e) - exercisePriority(b.e)) || (a.i - b.i)).map((x) => x.e);
