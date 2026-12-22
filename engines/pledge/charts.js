// Charts in the manner of Loop Habit Tracker: habit strength, a calendar of days, and ticks per week, month and year. Pure.
import { addDays, weekday, daysBetween, weekStartOf } from '../time/civil.js';

// Strength: an exponential average of done days; a single miss dents it, it does not reset it. `due(date)` says if a day counts.
export function strength({ start, today, log, due = () => true }) {
  const k = Math.pow(0.5, 1 / 13), out = []; let s = 0;
  for (let d = start; d <= today; d = addDays(d, 1)) { if (due(d) || log[d]) s = s * k + (1 - k) * (log[d] ? 1 : 0); out.push({ date: d, value: Math.round(s * 100) }); }
  return out;
}
// whole weeks (Monday first) ending this week: [[{date, state: 'on'|'miss'|'off'}]]
export function heatmap({ start, today, log, due = () => true, weeks = 26 }) {
  const first = addDays(weekStartOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, i) => { const d = addDays(first, w * 7 + i); return { date: d, state: log[d] ? 'on' : d >= start && d < today && due(d) ? 'miss' : 'off' }; }));
}
// done ticks per 'week' | 'month' | 'year', the last `n` of them, oldest first
export function history({ today, log, by = 'week', n = 12 }) {
  const key = (d) => (by === 'year' ? d.slice(0, 4) : by === 'month' ? d.slice(0, 7) : weekStartOf(d));
  const back = (i) => (by === 'year' ? String(+today.slice(0, 4) - i) : by === 'month' ? (() => { const m = +today.slice(0, 4) * 12 + +today.slice(5, 7) - 1 - i; return Math.floor(m / 12) + '-' + String((m % 12) + 1).padStart(2, '0'); })() : addDays(weekStartOf(today), -7 * i));
  const count = {}; for (const d of Object.keys(log)) if (log[d]) count[key(d)] = (count[key(d)] || 0) + 1;
  return Array.from({ length: n }, (_, i) => back(n - 1 - i)).map((k) => ({ key: k, count: count[k] || 0 }));
}
