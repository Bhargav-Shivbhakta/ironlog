// The reads the first screen does not ask: records (the sheets) and the streak (Wide, Tall and the sheets). Kept apart from read.js so the peek does not carry them.
import { addDays } from '../time/civil.js';
import { exKey } from './history-core.js';
import { countedSets, bestE1rm } from './sets-core.js';
import { trainedDates, workoutStreak } from './streak-core.js';

const owner = (o) => (o && o.owner ? { owner: o.owner, source: 'server' } : {});
// deps: {store, today, lifts} (lifts: the read engine's own)
export function moreReads({ store, today, lifts }) {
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
  async function streak(prof, o) {
    const t = (o && o.today) || today(), [daily, l] = await Promise.all([store.query('checkins', [['date', '>=', addDays(t, -500)]], owner(o)), lifts({ ...o, days: 500 })]);   // bounded: the streak looks back 500 days at most
    return workoutStreak(prof, trainedDates(daily, l).trained, t);
  }
  return { records, streak };
}
