// Date keys ('YYYY-MM-DD') for the To-Do engine: the Time engine's calendar maths plus what To-Do needs on top (months, clock strings).
import { parseKey, addDays, daysBetween, weekday, weekOf } from '../time/civil.js';

export { addDays, daysBetween, weekday, weekOf, parseKey };
const pad = (n) => String(n).padStart(2, '0');
export const lastDayOf = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();          // m = 1..12
export function addMonths(key, n) {                                                   // the 31st plus a month is the last day of that month, as in the live app
  const { y, m, d } = parseKey(key), t = (y * 12 + (m - 1)) + n, ny = Math.floor(t / 12), nm = (t % 12 + 12) % 12 + 1;
  return `${String(ny).padStart(4, '0')}-${pad(nm)}-${pad(Math.min(d, lastDayOf(ny, nm)))}`;
}
export const isWeekend = (key) => weekday(key) === 0 || weekday(key) === 6;
export const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };
export const fromMin = (m) => { const x = Math.max(0, Math.min(1439, Math.round(m))); return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };
const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export { DAYN, MON3 };
// "Today", "Tomorrow", "Yesterday", a weekday within the week, else "Fri, Dec 18" (the live dayLabel)
export function dayLabel(date, today) {
  if (!date) return '';
  const diff = daysBetween(today, date);
  if (diff === 0) return 'Today'; if (diff === 1) return 'Tomorrow'; if (diff === -1) return 'Yesterday';
  const { m, d } = parseKey(date), wd = weekday(date);
  if (diff > 1 && diff < 7) return DAYN[wd];
  return DAYN[wd].slice(0, 3) + ', ' + MON3[m - 1] + ' ' + d;
}
export const longLabel = (date, today) => (date ? (daysBetween(today, date) < -1 ? -daysBetween(today, date) + ' days ago' : dayLabel(date, today)) : 'Someday');
export function time12(t) { if (!t) return ''; const p = String(t).split(':'), h = +p[0], mi = +p[1] || 0; return ((h + 11) % 12 + 1) + ':' + pad(mi) + ' ' + (h < 12 ? 'AM' : 'PM'); }

// an instant as an ISO-8601 UTC string, built from the parts (not toISOString: local dates come from the Time engine)
export function isoOf(ms) { const d = new Date(ms), p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(d.getUTCFullYear(), 4)}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.${p(d.getUTCMilliseconds(), 3)}Z`; }
