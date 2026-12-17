// Stats (SCH-123) and the weekly numbers behind them. Ported from renderStats: time by category from the routine, the last 7 days of completion.
import { toMin } from './clock.js';
import { addDays, weekday } from '../time/civil.js';
export const SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
// live: (end - start + 1440) % 1440 || 1440 (a block with the same start and end counts as a whole day here, but the editor refuses it)
export const blockMinutes = (b) => (toMin(b.end) - toMin(b.start) + 1440) % 1440 || 1440;
// week: {Monday: blocks, ...} -> [[cat, minutes]] biggest first
export function categoryMinutes(week, categorize) {
  const m = {}; Object.values(week).forEach((bl) => (bl || []).forEach((b) => { const c = b.category || categorize(b.activity); m[c] = (m[c] || 0) + blockMinutes(b); }));
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
// the last 7 days: pct is null where no routine
export function lastDays(today, progressOf) {
  const out = [];
  for (let i = 6; i >= 0; i--) { const d = addDays(today, -i), p = progressOf(d); out.push({ d, label: SHORT[weekday(d)], pct: p.total ? Math.round((100 * p.done) / p.total) : null }); }
  return out;
}
export function summary(week, days, categorize) {
  const cats = categoryMinutes(week, categorize), total = cats.reduce((s, c) => s + c[1], 0), used = days.filter((x) => x.pct != null);
  return { cats, weeklyHours: Math.round(total / 60), avgCompletion: used.length ? Math.round(used.reduce((s, x) => s + x.pct, 0) / used.length) : null, days };
}
