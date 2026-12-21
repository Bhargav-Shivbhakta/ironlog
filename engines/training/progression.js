// Auto progression: what to prefill for the next session, with a plain reason (training-ten #1, #20).
// Rules decide the numbers; hard caps keep jumps small. Suggestions only, never medical advice.
// 'double' is the old app's "Next time" rule (gym-v2.js finish sheet): all sets at the top weight reach the top of the rep range -> add weight.
import { countedSets, e1rm, bestE1rm, roundTo } from './sets.js';
import { lastExerciseLog } from './history.js';
import { stepFor, MAX_JUMP, nextTimeTip, lastWork, fill, nextSession, stallCount } from './progression-core.js';
export { stepFor, MAX_JUMP, nextTimeTip, nextSession, stallCount } from './progression-core.js';

// The old finish-sheet suggestion. rows: [[weight, reps]] of the sets just done (weight>0 and reps>0 only).
// ex: {id, name, sets, repMin, repMax}; opts: {mode, unit, beforeDate, readiness (0-100 or null), pct, targetRpe, stalls}
// Returns {weight, reps, sets:[{weight,reps,type}], action:'start'|'increase'|'hold'|'deload', reason}
// Consecutive recent sessions with no better estimated max than the best before them (newest first count).
export { e1rm };
