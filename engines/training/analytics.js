// Progress-tab numbers: totals (TRN-168), weight trend (TRN-162), cardio totals and weekly charts (TRN-169).
// Port of the data part of renderAnalytics (gym/index.html). The adherence tile and chart are dropped (CEO); nutrition averages belong to the Diet engine (TRN-170).
import { weekStartOf } from '../time/civil.js';
import { kcalForEntry } from './cardio.js';

const byDate = (a, b) => (a.date < b.date ? -1 : 1);
// daily: check-ins, lifts: workout docs ({date, exercises:[{sets}]})
export function progressTotals(daily, lifts) {
  return { days: daily.length, workouts: lifts.length, sets: lifts.reduce((s, w) => s + w.exercises.reduce((s2, e) => s2 + e.sets.length, 0), 0) };
}
// the line chart: one point per check-in that has a weight, oldest first
export const weightTrend = (daily) => daily.slice().sort(byDate).filter((d) => d.weight).map((d) => ({ x: d.date, y: d.weight }));
// Sunday-started week key of a date
export const weekKey = (date) => weekStartOf(date, 'sun');
// cardioDays: [{date, entries}] -> every session as an entry with its date, oldest day first
export const cardioEntries = (cardioDays) => cardioDays.slice().sort(byDate).flatMap((d) => d.entries.map((e) => Object.assign({ date: d.date }, e)));
export function cardioTotals(cardioDays, startWeight) {
  const all = cardioEntries(cardioDays), counts = {};
  all.forEach((e) => { counts[e.machine] = (counts[e.machine] || 0) + 1; });
  const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const kcal = all.reduce((s, e) => { const k = kcalForEntry(e, startWeight); return s + (k ? k.active : 0); }, 0);
  return { sessions: all.length, minutes: Math.round(all.reduce((s, e) => s + (e.duration || 0), 0)), activeKcal: Math.round(kcal), topMachine: top || '—' };
}
// the two weekly bar charts: labels = week starts (Sunday), minutes and active kcal per week, rounded
export function cardioWeekly(cardioDays, startWeight) {
  const map = {};
  for (const e of cardioEntries(cardioDays)) {
    const k = weekKey(e.date), w = map[k] || (map[k] = { minutes: 0, kcal: 0 });
    w.minutes += e.duration || 0; const c = kcalForEntry(e, startWeight); w.kcal += c ? c.active : 0;
  }
  const labels = Object.keys(map).sort();
  return { labels, minutes: labels.map((k) => Math.round(map[k].minutes)), kcal: labels.map((k) => Math.round(map[k].kcal)) };
}
