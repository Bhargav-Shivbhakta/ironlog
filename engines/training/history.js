// "Last time", records and strength-chart data by exercise NAME (the same movement on different days has different ids).
// Port of gym/index.html: exKey, getLastExerciseLog, lastTimeCellText, collectPriorSets, prFor, renderStrengthChart (data part).
import { isWarmup } from './sets.js';
import { exKey, sortLifts, matchEx, lastExerciseLog, effortBucket, effortLabel, lastTimeText } from './history-core.js';
export { exKey, sortLifts, lastExerciseLog, effortBucket, effortLabel, lastTimeText } from './history-core.js';
// newest date first; equal dates keep their input order (the live sort left ties unspecified)
// The most recent earlier session of this exercise that has a weighed set. lifts: any order.
// Effort is stored as a number; the old app showed three levels.
// every [weight, reps] set of this exercise on days before beforeDate
export function priorSets(lifts, exId, beforeDate, exName) {
  const out = [], key = exName ? exKey(exName) : null;
  for (const w of lifts) {
    if (!(w.date < beforeDate)) continue;
    const ex = (w.exercises || []).find((e) => matchEx(e, exId, key));
    if (ex) for (const s of ex.sets || []) if (!isWarmup(s) && s.weight != null && s.reps != null) out.push([+s.weight, +s.reps]);
  }
  return out;
}
// Weight PR: heavier than anything before. Rep PR: more reps than ever at this weight or heavier.
export function prFor(prior, w, r) {
  if (!prior || !prior.length || !(w > 0) || !(r > 0)) return null;
  const maxW = Math.max(...prior.map((p) => p[0]));
  if (w > maxW) return { type: 'weight', label: 'Weight PR', detail: 'Heaviest ever — previous best ' + maxW };
  const atOrAbove = prior.filter((p) => p[0] >= w);
  if (atOrAbove.length) {
    const maxR = Math.max(...atOrAbove.map((p) => p[1]));
    if (r > maxR) return { type: 'reps', label: 'Rep PR', detail: r + ' reps at ' + w + ' — previous best ' + maxR + ' at this weight or more' };
  }
  return null;
}
// Top-set weight per session, oldest first (the Strength chart). One point per date as the live chart drew it.
export function strengthSeries(lifts, exName) {
  const points = [], key = exKey(exName);
  for (const w of lifts) {
    const ex = (w.exercises || []).find((e) => exKey(e.name) === key);
    if (ex && ex.sets.length) {
      const top = Math.max(...ex.sets.filter((s) => !isWarmup(s)).map((s) => s.weight || 0), 0);
      if (top) points.push({ x: w.date, y: top });
    }
  }
  return points.sort((a, b) => (a.x < b.x ? -1 : 1));
}
