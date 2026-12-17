// Stats for the To-Do app (TODO-071) and the header streak: done this week, streak, active, overdue, last 7 days, best weekday. No points.
import { addDays, weekday, daysBetween } from './dates.js';

export function stats(all, today) {
  const done = all.filter((t) => t.done && !t.deleted && t.completedOn), openL = all.filter((t) => !t.done && !t.deleted), on = {};
  for (const t of done) on[t.completedOn] = (on[t.completedOn] || 0) + 1;
  const wd = weekday(today), weekStart = addDays(today, -((wd + 6) % 7));
  let streak = 0, d = on[today] ? today : addDays(today, -1); while (on[d]) { streak++; d = addDays(d, -1); }
  const days = Array.from({ length: 7 }, (_, i) => { const x = addDays(today, i - 6); return { date: x, n: on[x] || 0 }; });
  const byWd = [0, 0, 0, 0, 0, 0, 0]; for (const t of done) if (daysBetween(t.completedOn, today) <= 90) byWd[weekday(t.completedOn)]++;
  const best = byWd.some((n) => n >= 3) ? byWd.indexOf(Math.max(...byWd)) : null;
  return { doneThisWeek: done.filter((t) => t.completedOn >= weekStart && t.completedOn <= today).length, doneToday: on[today] || 0, streak, active: openL.length, overdue: openL.filter((t) => t.due && t.due < today).length, days, bestWeekday: best, total: done.length };
}
export const completionLine = (st, doneToday, left) => (left === 0 && doneToday > 0 ? 'All done for today' : left === 0 ? 'Nothing due today' : left + (left === 1 ? ' left today' : ' left today'));
