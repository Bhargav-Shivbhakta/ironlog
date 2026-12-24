// Date and time helpers for the Calendar: Monday-first weeks, month grids, words for days. Everything works on date keys ('YYYY-MM-DD') and minutes, never on the device zone.
import { addDays, weekday, daysBetween, parseKey, startOfWeek, weekStartIndex } from '../time/civil.js';
export { addDays, weekday, daysBetween, parseKey };
const p2 = (n) => String(n).padStart(2, '0');
export const dow = (k) => (weekday(k) + 6) % 7;                          // 0 = Monday
export const monday = (k) => startOfWeek(k);          // the first day of k's week: Monday, or the person's choice in Language and region (the name stays)
export const col = (k) => (dow(k) - weekStartIndex() + 7) % 7;          // k's column in a week drawn from that first day
// a Monday-first list of seven (day names), turned to start on the person's first day
export const byWeek = (a) => { const i = weekStartIndex(); return [...a.slice(i), ...a.slice(0, i)]; };
export const dn = (k) => +k.slice(8);
export const mon = (k) => +k.slice(5, 7) - 1;
export const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();   // m = 1..12
export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };
export const fromMin = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return p2(Math.floor(x / 60)) + ':' + p2(x % 60); };
export const hm = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(x / 60) + ':' + p2(x % 60); };   // the widget's 9:40
// minutes after midnight of `date` -> {date, time} (negative or past midnight roll the day)
export function at(date, min) { const d = Math.floor(min / 1440); return { date: addDays(date, d), time: fromMin(min - d * 1440) }; }
export function addMonths(k, n) { const { y, m, d } = parseKey(k), t = m - 1 + n, yy = y + Math.floor(t / 12), mm = ((t % 12) + 12) % 12 + 1; return `${String(yy).padStart(4, '0')}-${p2(mm)}-${p2(Math.min(d, dim(yy, mm)))}`; }
export const ym = (k) => k.slice(0, 7);
export const monthFirst = (k) => k.slice(0, 7) + '-01';
export const shiftMonth = (k7, n) => addMonths(k7 + '-01', n).slice(0, 7);
export function isoWeek(k) { const t = addDays(k, 3 - dow(k)), { y } = parseKey(t), j4 = `${y}-01-04`; return 1 + Math.round((daysBetween(j4, t) - 3 + dow(j4)) / 7); }
// the cells of a month grid: leading blanks, then each day
export function monthCells(k7) { const { y, m } = parseKey(k7 + '-01'), first = k7 + '-01', out = []; for (let i = 0; i < col(first); i++) out.push(null); for (let d = 1; d <= dim(y, m); d++) out.push(`${k7}-${p2(d)}`); return out; }
export const weekDays = (k) => Array.from({ length: 7 }, (_, i) => addDays(monday(k), i));
export const durText = (n) => (n < 60 ? n + ' min' : n % 60 ? Math.floor(n / 60) + ' h ' + (n % 60) + ' min' : n / 60 + ' h');
export const time12 = (t) => { const m = toMin(t); if (m == null) return ''; const h = Math.floor(m / 60); return ((h + 11) % 12 + 1) + ':' + p2(m % 60) + ' ' + (h < 12 ? 'AM' : 'PM'); };
// the live Calendar's pretty time (fmtScheduleTime): "4:00 AM"
export function fmtScheduleTime(t) { if (!t) return ''; const parts = t.split(':'); let h = parseInt(parts[0], 10); const m = parts[1] || '00', ap = h >= 12 ? 'PM' : 'AM'; h = h % 12; if (h === 0) h = 12; return h + ':' + m + ' ' + ap; }
export function displayTime(t) { if (t && /^\d{1,2}:\d{2}$/.test(t)) return fmtScheduleTime(t); return t; }
// a day as people type it: "2026-12-24", "24 Dec", "1st February 2027", "Feb 1, 2027". Without a year it is the first such day on or after `base`. null when it is not a day.
const MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function dayFrom(text, base) {
  const s = String(text || '').trim().toLowerCase().replace(/,/g, ' ').replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/\bof\b/g, ' ').replace(/\s+/g, ' ');
  const real = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= dim(y, m) ? `${y}-${p2(m)}-${p2(d)}` : null);
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (m) return real(+m[1], +m[2], +m[3]);
  m = /^(?:(\d{1,2}) ([a-z]{3,9})|([a-z]{3,9}) (\d{1,2}))(?: (\d{4}))?$/.exec(s); if (!m) return null;
  const mo = MONTH.indexOf((m[2] || m[3]).slice(0, 3)) + 1, d = +(m[1] || m[4]); if (!mo) return null; if (m[5]) return real(+m[5], mo, d);
  const y = +String(base).slice(0, 4), a = real(y, mo, d); return a && a >= base ? a : real(y + 1, mo, d);
}
export const parseKeySafe = (k) => { try { parseKey(k); return true; } catch { return false; } };
