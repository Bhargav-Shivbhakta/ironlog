// Long-range projection (rating gap 9): what you own, year by year, if you keep saving what you save now, with a growth rate you pick.
// Plain arithmetic, no advice: the growth rate and the target are the person's to change. Reads baseline() and the net worth snapshot.
import { baseline } from './whatif.js';
import { snapshot } from './networth.js';

const r2 = (v) => Math.round(v * 100) / 100;
// -> {start, monthly, rows: [{year, value, saved, growth}], target, reach}; growth % a year (after rises in prices), target = yearly spending x times
export function project(book, today, me, { years = 30, growth = 4, monthly = null, times = 25, lastMonthSpent = 0 } = {}) {
  const b = baseline(book, today, me, lastMonthSpent), s = snapshot(book, today), start = r2(s.net), m = monthly == null ? Math.max(0, r2(b.net)) : Math.max(0, +monthly || 0);
  const g = Math.max(-5, Math.min(12, +growth || 0)) / 100, gm = Math.pow(1 + g, 1 / 12) - 1, target = r2(Math.max(0, b.spending) * 12 * Math.max(1, +times || 25));
  const rows = []; let v = start, saved = 0, reach = target > 0 && start >= target ? 0 : null;
  for (let y = 1; y <= Math.max(1, Math.min(60, years)); y++) {
    for (let k = 0; k < 12; k++) { v = v * (1 + gm) + m; saved += m; }
    rows.push({ year: y, value: r2(v), saved: r2(saved), growth: r2(v - start - saved) });
    if (reach == null && target > 0 && v >= target) reach = y;
  }
  return { start, monthly: m, growth: g * 100, rows, target, reach, spending: b.spending };
}
// the few years a person reads first
export const milestones = (p) => [5, 10, 20, 30].map((y) => p.rows.find((r) => r.year === y)).filter(Boolean);
