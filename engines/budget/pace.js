// Pace: spending so far against the plan so far (the widget's "On pace · $40 under"), and the pace alert ("you will pass the food limit on the 24th").
import { dim, keyOf } from './dates.js';
import { ordinal } from './core.js';
const n = (v) => Number(v) || 0;
export function pace({ limit, spent, today }) {
  const y = +today.slice(0, 4), m = +today.slice(5, 7), day = +today.slice(8), days = dim(y, m);
  const expected = n(limit) * day / days, diff = expected - n(spent);
  return { ok: diff >= 0, text: diff >= 0 ? 'On pace' : 'Over pace', amount: Math.abs(diff), under: diff >= 0, expected, day, days, daysLeft: days - day };
}
// When will spending reach the limit at today's average daily rate? Needs at least 5 days of the month, else no alert.
export function paceAlert({ limit, spent, today, minDays = 5 }) {
  const y = +today.slice(0, 4), m = +today.slice(5, 7), day = +today.slice(8), days = dim(y, m);
  if (!(n(limit) > 0) || day < minDays) return { alert: false, reason: 'early' };
  if (n(spent) >= n(limit)) return { alert: true, passed: true, text: 'You have passed the limit' };
  const rate = n(spent) / day; if (rate <= 0) return { alert: false };
  const hit = Math.ceil(day + (n(limit) - n(spent)) / rate);
  if (hit >= days) return { alert: false, rate };
  return { alert: true, passed: false, day: hit, date: keyOf(y, m, hit), daysEarly: days - hit, text: 'At this pace you pass the limit on the ' + ordinal(hit) };
}
