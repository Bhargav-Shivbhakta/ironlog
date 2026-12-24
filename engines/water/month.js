// Rating gap 9: a month calendar of past days and a plain weekly recap, from the day rows the engine already reads (totals.js series:
// {date, ml, goal, pct}). Pure.
import { addDays, weekStartOf } from '../time/civil.js';

// key 'YYYY-MM' -> {key, title cells: pad (blank cells before day 1) and one cell per day {date, n, pct, hit, empty, future}}
export function monthGrid(rows, key, today, weekStart = 'mon') {
  const by = new Map((rows || []).map((r) => [r.date, r])), first = key + '-01', start = weekStartOf(first, weekStart), cells = [];
  for (let d = first; d.slice(0, 7) === key; d = addDays(d, 1)) { const r = by.get(d); cells.push({ date: d, n: +d.slice(8), pct: r ? r.pct : null, hit: !!(r && r.ml >= r.goal && r.ml > 0), empty: !r || !r.ml, future: d > today }); }
  const pad = Math.round((Date.parse(first) - Date.parse(start)) / 864e5);
  const done = cells.filter((c) => !c.future && c.pct != null), hits = done.filter((c) => c.hit).length;
  return { key, pad, cells, hits, counted: done.length };
}
// which months the rows reach, oldest first
export const monthsOf = (rows) => [...new Set((rows || []).filter((r) => r.ml > 0).map((r) => r.date.slice(0, 7)))].sort();
// the week before today's week (a whole one) and this week so far: days at goal, total, the best day
export function weekRecap(rows, today, weekStart = 'mon') {
  const by = new Map((rows || []).map((r) => [r.date, r])), cur = weekStartOf(today, weekStart), last = addDays(cur, -7);
  const sum = (from, to) => { let ml = 0, hits = 0, n = 0, best = null; for (let d = from; d <= to; d = addDays(d, 1)) { const r = by.get(d); if (!r) continue; n++; ml += r.ml; if (r.ml >= r.goal && r.ml > 0) hits++; if (!best || r.ml > best.ml) best = r; } return { from, to, days: n, ml, hits, best: best && best.ml > 0 ? best : null }; };
  const a = sum(last, addDays(cur, -1)), b = sum(cur, today);
  const line = !a.ml ? 'Nothing logged last week.' : `Last week: ${a.hits} of ${a.days} days at your goal.`;
  return { last: a, now: b, line };
}
