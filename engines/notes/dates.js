// Day words for lists: the live dueInfo and ago, the mockup's short and long due labels. Dates are 'YYYY-MM-DD' keys; the clock is passed in (no Date.now here).
import { addDays, daysBetween, parseKey, weekday, dateKey } from '../time/civil.js';

export { addDays, daysBetween, parseKey, weekday };
export const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const md = (key) => { const { m, d } = parseKey(key); return MON3[m - 1] + ' ' + d; };
// the live dueInfo: {t, c: 'over'|'warn'|'', n} or null
export function dueInfo(due, today) {
  if (!due) return null; const n = daysBetween(today, due);
  if (n < 0) return { t: 'Overdue ' + -n + 'd', c: 'over', n }; if (n === 0) return { t: 'Due today', c: 'warn', n }; if (n === 1) return { t: 'Due tomorrow', c: 'warn', n };
  if (n <= 3) return { t: 'Due in ' + n + ' days', c: 'warn', n }; return { t: 'Due ' + md(due), c: '', n };
}
// the live ago(t): "just now", "5 min ago", "3h ago", "yesterday", "4d ago", else "Dec 3". `dateOf(ms)` gives the local day key of that moment.
export function ago(t, now, dateOf = null) {
  const s = (now - t) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  const d = Math.floor(s / 86400); if (d === 1) return 'yesterday'; if (d < 7) return d + 'd ago';
  return md(dateOf ? dateOf(t) : dateKey(t));
}
// the mockup's short label on a list: today, tomorrow, overdue, a weekday within a week, else "18 Dec"
export function dueShort(due, today) {
  const d = daysBetween(today, due); if (d === 0) return 'today'; if (d === 1) return 'tomorrow'; if (d < 0) return 'overdue'; const p = parseKey(due);
  return d < 7 ? DAYS[weekday(due)].slice(0, 3) : p.d + ' ' + MON3[p.m - 1];
}
export function dueLong(due, today) { const d = daysBetween(today, due), p = parseKey(due); return (d === 0 ? 'Today, ' : d === 1 ? 'Tomorrow, ' : '') + DAYS[weekday(due)] + ' ' + p.d + ' ' + MONTHS[p.m - 1]; }
// the four quick choices under "Due": none, today, tomorrow, and the coming Friday (this week's or next)
export function duePresets(today) { const w = weekday(today), fri = addDays(today, (5 - w + 7) % 7 || 7); return [['', 'None'], [today, 'Today'], [addDays(today, 1), 'Tomorrow'], [fri, 'Friday']]; }
export const msOf = (x) => (x == null ? 0 : typeof x === 'number' ? x : x instanceof Date ? x.getTime() : typeof x.toMillis === 'function' ? x.toMillis() : x.seconds != null ? x.seconds * 1000 : Date.parse(x) || 0);
