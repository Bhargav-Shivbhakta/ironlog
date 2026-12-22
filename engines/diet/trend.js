// Weight trend. Port of apps/diet.html weightTrendSlope and the page's trend rule (last 30 days of weigh-ins when there are 3 or more,
// else all of them), plus the projected days to goal. Pure.
import { daysBetween } from '../time/civil.js';

export function weightTrendSlope(points) {   // least squares, kg per day; points {x: day offset, y: kg}
  const n = points.length; if (n < 2) return null;
  const mx = points.reduce((s, p) => s + p.x, 0) / n, my = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0, den = 0; points.forEach((p) => { num += (p.x - mx) * (p.y - my); den += (p.x - mx) * (p.x - mx); });
  return den ? num / den : 0;
}
// weighed: [{date, weight}] oldest first. Returns {slopePerDay, weekly, used} or null with fewer than 3 weigh-ins.
export function trendOf(weighed) {
  if (!weighed || weighed.length < 3) return null;
  const last = weighed[weighed.length - 1].date, recent = weighed.filter((w) => daysBetween(w.date, last) <= 30), use = recent.length >= 3 ? recent : weighed;
  const first = use[0].date, slope = weightTrendSlope(use.map((w) => ({ x: daysBetween(first, w.date), y: w.weight })));
  return { slopePerDay: slope, weekly: slope * 7, used: use.length };
}
// Days to goal at the current trend. null when flat (< 0.005 kg/day) or when the trend moves away from the goal.
export function daysToGoal(slopePerDay, latestKg, goalKg, startKg) {
  if (Math.abs(slopePerDay) < 0.005) return { state: 'flat', days: null };
  const toward = goalKg < startKg ? slopePerDay < 0 : slopePerDay > 0;
  if (!toward) return { state: 'away', days: null };
  return { state: 'toward', days: Math.ceil((goalKg - latestKg) / slopePerDay) };
}
// The trend as a line to draw on the weight chart: the same points trendOf used. {from, to, start, end, weekly, used} or null.
export function trendLine(weighed) {
  const t = trendOf(weighed); if (!t) return null;
  const use = weighed.slice(-t.used), first = use[0].date, xs = use.map((w) => daysBetween(first, w.date)), n = use.length;
  const mx = xs.reduce((s, x) => s + x, 0) / n, my = use.reduce((s, w) => s + w.weight, 0) / n, at = (x) => my + t.slopePerDay * (x - mx);
  return { from: first, to: use[n - 1].date, start: at(0), end: at(xs[n - 1]), weekly: t.weekly, used: n };
}
