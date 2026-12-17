// Auto progression: what to prefill for the next session, with a plain reason (training-ten #1, #20).
// Rules decide the numbers; hard caps keep jumps small. Suggestions only, never medical advice.
// 'double' is the old app's "Next time" rule (gym-v2.js finish sheet): all sets at the top weight reach the top of the rep range -> add weight.
import { countedSets, e1rm, bestE1rm, roundTo } from './sets.js';
import { lastExerciseLog } from './history.js';

export const stepFor = (unit) => (unit === 'kg' ? 2.5 : 5);
export const MAX_JUMP = 0.10;   // never more than +10% in one session

// The old finish-sheet suggestion. rows: [[weight, reps]] of the sets just done (weight>0 and reps>0 only).
export function nextTimeTip(rows, repMax, unit) {
  const top = Math.max(...rows.map((r) => r[0])), step = stepFor(unit);
  const hitTop = rows.every((r) => r[0] >= top * 0.999 && r[1] >= repMax);
  return { top, hitTop, tip: hitTop ? 'Try ' + (top + step) + ' ' + unit + ' next time' : 'Keep ' + top + ' ' + unit + ' and aim for one more rep' };
}

function lastWork(lifts, ex, beforeDate) {
  const last = lastExerciseLog(lifts, ex.id, beforeDate, ex.name);
  if (!last) return null;
  const sets = countedSets(last.ex.sets).filter((s) => s.weight > 0 && s.reps > 0);
  return sets.length ? { date: last.date, sets } : null;
}
const fill = (n, weight, reps) => Array.from({ length: n }, () => ({ weight, reps, type: 'working' }));

// ex: {id, name, sets, repMin, repMax}; opts: {mode, unit, beforeDate, readiness (0-100 or null), pct, targetRpe, stalls}
// Returns {weight, reps, sets:[{weight,reps,type}], action:'start'|'increase'|'hold'|'deload', reason}
export function nextSession(lifts, ex, opts = {}) {
  const { mode = 'double', unit = 'kg', beforeDate, readiness = null } = opts;
  const step = stepFor(unit), nSets = ex.sets || 3, lo = ex.repMin || 8, hi = ex.repMax || 12;
  const prev = lastWork(lifts, ex, beforeDate);
  if (!prev) return { weight: null, reps: lo, sets: fill(nSets, null, lo), action: 'start', reason: 'No earlier session. Pick a weight you can lift ' + lo + ' times with 2 reps left.' };
  const top = Math.max(...prev.sets.map((s) => s.weight));
  const atTop = prev.sets.filter((s) => s.weight >= top * 0.999);
  const hold = (reason, reps) => ({ weight: top, reps, sets: fill(nSets, top, reps), action: 'hold', reason });
  // the +10% cap rounds DOWN to the step (never up); if that leaves no room the weight holds and the tip says add reps first
  const up = (w, reason) => { const h = step / 2, cap = Math.floor(top * (1 + MAX_JUMP) / step + 1e-9) * step, nw = Math.min(roundTo(w, h), cap); return nw > top ? { weight: nw, reps: lo, sets: fill(nSets, nw, lo), action: 'increase', reason } : hold(reason + ' A +10% cap leaves no room at this weight: add reps first.', lo); };

  if (readiness != null && readiness < 60) {
    const dw = roundTo(top * 0.9, step / 2);
    return { weight: dw, reps: lo, sets: fill(Math.max(1, Math.ceil(nSets / 2)), dw, lo), action: 'deload', reason: 'Low readiness (' + readiness + '/100): lighter today, half the sets at about 90%.' };
  }
  if ((opts.stalls || 0) >= 2) {
    const dw = roundTo(top * 0.9, step / 2);
    return { weight: dw, reps: lo, sets: fill(nSets, dw, lo), action: 'deload', reason: 'No progress in ' + opts.stalls + ' sessions: take about 10% off and build back up.' };
  }
  if (mode === 'linear') {
    const ok = prev.sets.length >= nSets && prev.sets.every((s) => s.reps >= lo && s.weight >= top * 0.999);
    return ok ? up(top + step, 'You hit ' + nSets + '×' + lo + ' at ' + top + ' ' + unit + '. Add ' + step + ' ' + unit + '.') : hold('Not every set reached ' + lo + ' reps. Repeat ' + top + ' ' + unit + '.', lo);
  }
  if (mode === 'percent1rm') {
    const best = bestE1rm(prev.sets);
    const pct = opts.pct ?? 0.75;
    if (best == null) return hold('Reps were too high to estimate a max. Keep ' + top + ' ' + unit + '.', lo);
    const w = roundTo(best * pct, step / 2);
    const why = 'Estimated max ' + best + ' ' + unit + ': ' + Math.round(pct * 100) + '% is ' + w + ' ' + unit + '.';
    return w > top ? up(w, why) : { weight: w, reps: lo, sets: fill(nSets, w, lo), action: 'hold', reason: why };
  }
  if (mode === 'rpe') {
    const target = opts.targetRpe ?? 8, rated = atTop.filter((s) => s.rpe != null);
    if (!rated.length) return hold('No effort rating last time. Keep ' + top + ' ' + unit + ' and rate your sets.', lo);
    const avg = rated.reduce((a, s) => a + s.rpe, 0) / rated.length;
    if (avg <= target - 1) return up(top + step, 'Last time felt like RPE ' + avg + ', target ' + target + '. Add ' + step + ' ' + unit + '.');
    if (avg > target + 1) { const w = roundTo(top - step, step / 2); return { weight: w, reps: lo, sets: fill(nSets, w, lo), action: 'deload', reason: 'Last time felt like RPE ' + avg + ', target ' + target + '. Take ' + step + ' ' + unit + ' off.' }; }
    return hold('Last time felt like RPE ' + avg + ', right on target. Keep ' + top + ' ' + unit + '.', Math.min(hi, Math.max(...atTop.map((s) => s.reps))));
  }
  // double progression (default): all sets at the top weight reached the top of the range -> heavier, back to the bottom of the range
  const tip = nextTimeTip(prev.sets.map((s) => [s.weight, s.reps]), hi, unit);
  if (tip.hitTop) return up(top + step, 'You hit ' + hi + ' reps on every set at ' + top + ' ' + unit + '. Add ' + step + ' ' + unit + '.');
  const reps = Math.min(hi, Math.min(...atTop.map((s) => s.reps)) + 1);
  return hold('Keep ' + top + ' ' + unit + ' and aim for ' + reps + ' reps on every set.', reps);
}

// Consecutive recent sessions with no better estimated max than the best before them (newest first count).
export function stallCount(lifts, ex, unit = 'kg', maxLook = 6) {
  const key = String(ex.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const sessions = lifts.filter((w) => (w.exercises || []).some((e) => e.id === ex.id || String(e.name || '').trim().toLowerCase().replace(/\s+/g, ' ') === key))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((w) => { const e = w.exercises.find((x) => x.id === ex.id || String(x.name || '').trim().toLowerCase().replace(/\s+/g, ' ') === key); return bestE1rm(e.sets) ?? Math.max(0, ...countedSets(e.sets).map((s) => s.weight || 0)); });
  let stalls = 0;
  for (let i = sessions.length - 1; i >= 1 && stalls < maxLook; i--) {
    if (sessions[i] > Math.max(...sessions.slice(0, i))) break;
    stalls++;
  }
  return stalls;
}
export { e1rm };
