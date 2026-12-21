// history.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { isWarmup } from './sets-core.js';
export const exKey = (name) => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');

export function sortLifts(lifts) {
  return lifts.map((w, i) => ({ w, i })).sort((a, b) => (a.w.date < b.w.date ? 1 : a.w.date > b.w.date ? -1 : a.i - b.i)).map((x) => x.w);
}
export const matchEx = (e, exId, key) => e.id === exId || (key && exKey(e.name) === key);

export function lastExerciseLog(lifts, exId, beforeDate, exName) {
  const key = exName ? exKey(exName) : null;
  for (const w of sortLifts(lifts)) {
    if (beforeDate && !(w.date < beforeDate)) continue;
    const ex = (w.exercises || []).find((e) => matchEx(e, exId, key));
    if (ex && ex.sets && ex.sets.some((s) => s.weight && !isWarmup(s))) return { date: w.date, ex };
  }
  return null;
}

export function effortBucket(v) {
  if (v == null || v === '') return '';
  v = +v; if (!isFinite(v)) return '';
  if (v <= 4) return 3; if (v <= 7) return 6; return 9;
}
export const effortLabel = (v) => ({ 3: 'Low', 6: 'Med', 9: 'High' })[effortBucket(v)] || '';
export function lastTimeText(lastSet) {
  if (!lastSet || (lastSet.weight == null && lastSet.reps == null)) return '—';
  let txt = `${lastSet.weight ?? '—'} × ${lastSet.reps ?? '—'}`;
  const el = effortLabel(lastSet.effort);
  if (el) txt += ` · ${el}`;
  return txt;
}

