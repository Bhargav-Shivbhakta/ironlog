// Auto progression: what to prefill for the next session, with a plain reason (training-ten #1, #20).
// Rules decide the numbers; hard caps keep jumps small. Suggestions only, never medical advice.
// 'double' is the old app's "Next time" rule (gym-v2.js finish sheet): all sets at the top weight reach the top of the rep range -> add weight.
import { countedSets, e1rm, bestE1rm, roundTo } from './sets.js';
import { lastExerciseLog } from './history.js';
import { fill, nextSession as nextCore } from './progression-core.js';
export { stepFor, MAX_JUMP, nextTimeTip, stallCount } from './progression-core.js';

// The old finish-sheet suggestion. rows: [[weight, reps]] of the sets just done (weight>0 and reps>0 only).
// ex: {id, name, sets, repMin, repMax}; opts: {mode, unit, beforeDate, readiness (0-100 or null), pct, targetRpe, stalls}
// Returns {weight, reps, sets:[{weight,reps,type}], action:'start'|'increase'|'hold'|'deload', reason}
// The rules other than the default 'double' (which is in progression-core.js with the deloads, so the first paint carries only that): each gets the last session (x.prev, x.top, x.atTop) and the helpers.
export const MODES = {
  linear: ({ prev, top, hold, up, step, unit, nSets, lo }) => {
    const ok = prev.sets.length >= nSets && prev.sets.every((s) => s.reps >= lo && s.weight >= top * 0.999);
    return ok ? up(top + step, 'You hit ' + nSets + '×' + lo + ' at ' + top + ' ' + unit + '. Add ' + step + ' ' + unit + '.') : hold('Not every set reached ' + lo + ' reps. Repeat ' + top + ' ' + unit + '.', lo);
  },
  percent1rm: ({ prev, top, hold, up, step, unit, nSets, lo, opts }) => {
    const best = bestE1rm(prev.sets);
    const pct = opts.pct ?? 0.75;
    if (best == null) return hold('Reps were too high to estimate a max. Keep ' + top + ' ' + unit + '.', lo);
    const w = roundTo(best * pct, step / 2);
    const why = 'Estimated max ' + best + ' ' + unit + ': ' + Math.round(pct * 100) + '% is ' + w + ' ' + unit + '.';
    return w > top ? up(w, why) : { weight: w, reps: lo, sets: fill(nSets, w, lo), action: 'hold', reason: why };
  },
  rpe: ({ top, atTop, hold, up, step, unit, nSets, lo, hi, opts }) => {
    const target = opts.targetRpe ?? 8, rated = atTop.filter((s) => s.rpe != null);
    if (!rated.length) return hold('No effort rating last time. Keep ' + top + ' ' + unit + ' and rate your sets.', lo);
    const avg = rated.reduce((a, s) => a + s.rpe, 0) / rated.length;
    if (avg <= target - 1) return up(top + step, 'Last time felt like RPE ' + avg + ', target ' + target + '. Add ' + step + ' ' + unit + '.');
    if (avg > target + 1) { const w = roundTo(top - step, step / 2); return { weight: w, reps: lo, sets: fill(nSets, w, lo), action: 'deload', reason: 'Last time felt like RPE ' + avg + ', target ' + target + '. Take ' + step + ' ' + unit + ' off.' }; }
    return hold('Last time felt like RPE ' + avg + ', right on target. Keep ' + top + ' ' + unit + '.', Math.min(hi, Math.max(...atTop.map((s) => s.reps))));
  },
};
export const nextSession = (lifts, ex, opts = {}) => nextCore(lifts, ex, opts, MODES);
// Consecutive recent sessions with no better estimated max than the best before them (newest first count).
export { e1rm };
