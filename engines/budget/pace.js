// Pace: spending so far against the plan so far (the widget's "On pace · $40 under"), and the pace alert ("you will pass the food limit on the 24th").
import { spendPos, addDaysStr } from './dates.js';
import { ordinal } from './core.js';
const n = (v) => Number(v) || 0;
export function pace({ limit, spent, today }) {
  const { day, days } = spendPos(today);          // the budget month (dates.js): the calendar month unless Month starts on is set
  const expected = n(limit) * day / days, diff = expected - n(spent);
  return { ok: diff >= 0, text: diff >= 0 ? 'On pace' : 'Over pace', amount: Math.abs(diff), under: diff >= 0, expected, day, days, daysLeft: days - day };
}
// When will spending reach the limit at today's average daily rate? Needs at least 5 days of the month, else no alert.
export function paceAlert({ limit, spent, today, minDays = 5 }) {
  const { day, days, from } = spendPos(today);
  if (!(n(limit) > 0) || day < minDays) return { alert: false, reason: 'early' };
  if (n(spent) >= n(limit)) return { alert: true, passed: true, text: 'You have passed the limit' };
  const rate = n(spent) / day; if (rate <= 0) return { alert: false };
  const hit = Math.ceil(day + (n(limit) - n(spent)) / rate);
  if (hit >= days) return { alert: false, rate };
  const date = addDaysStr(from, hit - 1);
  return { alert: true, passed: false, day: hit, date, daysEarly: days - hit, text: 'At this pace you pass the limit on the ' + ordinal(+date.slice(8, 10)) };
}
