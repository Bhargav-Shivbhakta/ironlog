// progression.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
// nextSession here knows the default 'double' rule and the two deloads (low readiness, stalls); the linear, percent1rm and rpe rules are passed in by progression.js.
import { countedSets, bestE1rm, roundTo } from './sets-core.js';
import { lastExerciseLog } from './history-core.js';
export const stepFor = (unit) => (unit === 'kg' ? 2.5 : 5);
export const MAX_JUMP = 0.10;   // never more than +10% in one session

export function nextTimeTip(rows, repMax, unit) {
  const top = Math.max(...rows.map((r) => r[0])), step = stepFor(unit);
  const hitTop = rows.every((r) => r[0] >= top * 0.999 && r[1] >= repMax);
  return { top, hitTop, tip: hitTop ? 'Try ' + (top + step) + ' ' + unit + ' next time' : 'Keep ' + top + ' ' + unit + ' and aim for one more rep' };
}

export function lastWork(lifts, ex, beforeDate) {
  const last = lastExerciseLog(lifts, ex.id, beforeDate, ex.name);
  if (!last) return null;
  const sets = countedSets(last.ex.sets).filter((s) => s.weight > 0 && s.reps > 0);
  return sets.length ? { date: last.date, sets } : null;
}
export const fill = (n, weight, reps) => Array.from({ length: n }, () => ({ weight, reps, type: 'working' }));

// modes: the other rules by name (progression.js MODES); without them every mode is the default 'double' rule, which is all the first paint asks for
export function nextSession(lifts, ex, opts = {}, modes = null) {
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
  if (modes && modes[mode]) return modes[mode]({ prev, top, atTop, hold, up, step, unit, nSets, lo, hi, opts });       // linear, percent1rm, rpe: progression.js
  // double progression (default): all sets at the top weight reached the top of the range -> heavier, back to the bottom of the range
  const tip = nextTimeTip(prev.sets.map((s) => [s.weight, s.reps]), hi, unit);
  if (tip.hitTop) return up(top + step, 'You hit ' + hi + ' reps on every set at ' + top + ' ' + unit + '. Add ' + step + ' ' + unit + '.');
  const reps = Math.min(hi, Math.min(...atTop.map((s) => s.reps)) + 1);
  return hold('Keep ' + top + ' ' + unit + ' and aim for ' + reps + ' reps on every set.', reps);
}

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
