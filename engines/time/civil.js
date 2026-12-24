// Pure calendar maths on date keys ("YYYY-MM-DD") and time zones.
// A date key is a calendar day with no time and no zone. Local dates always come from the zone's wall clock
// (Intl), never from toISOString (which is UTC and gives the wrong day in the evening west of Greenwich).
const KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
export const pad = (n, w = 2) => String(n).padStart(w, '0');
// milliseconds of a stored time: a number, a Date, a Firestore Timestamp ({toMillis} or {seconds}) or a date string; 0 when absent
export const msOf = (x) => (x == null ? 0 : typeof x === 'number' ? x : x instanceof Date ? x.getTime() : typeof x.toMillis === 'function' ? x.toMillis() : x.seconds != null ? x.seconds * 1000 : Date.parse(x) || 0);
const WEEKDAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

export function parseKey(key) {
  const m = KEY.exec(key);
  if (!m) throw new Error(`bad date key "${key}"`);
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) throw new Error(`bad date key "${key}"`);
  return { y, m: mo, d };
}
export const isKey = (key) => { try { parseKey(key); return typeof key === 'string'; } catch { return false; } };
const days = (key) => { const { y, m, d } = parseKey(key); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
const fromDays = (n) => { const t = new Date(n * 86400000); return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };

export const addDays = (key, n) => fromDays(days(key) + n);
export const daysBetween = (a, b) => days(b) - days(a);
export const weekday = (key) => (((days(key) + 4) % 7) + 7) % 7; // 0 = Sunday (1970-01-01 was a Thursday)

export function normaliseWeekStart(ws) {
  if (typeof ws === 'number' && ws >= 0 && ws <= 6) return ws;
  if (typeof ws === 'string' && ws.slice(0, 3).toLowerCase() in WEEKDAYS) return WEEKDAYS[ws.slice(0, 3).toLowerCase()];
  throw new Error(`bad week start "${ws}"`);
}
export function weekStartOf(key, weekStart = 'mon') {
  const ws = normaliseWeekStart(weekStart);
  return addDays(key, -((weekday(key) - ws + 7) % 7));
}
// The person's first day of the week (Settings › Language and region; core/region/region.js sets it). Calendar, Schedule and Pledge follow it through
// startOfWeek(); weekStartOf(key) without a second argument stays Monday, as before, for the engines that count ISO-style weeks.
let PREF = 'mon';
export const setWeekStart = (w) => { try { normaliseWeekStart(w); PREF = String(w).slice(0, 3).toLowerCase(); } catch { /* keep the last good one */ } return PREF; };
export const weekStartPref = () => PREF;
export const startOfWeek = (key) => weekStartOf(key, PREF);
export const weekStartIndex = () => (normaliseWeekStart(PREF) + 6) % 7;          // 0 = Monday, the index of Monday-first day lists (Mon..Sun)
export function weekOf(key, weekStart = 'mon') {
  const start = weekStartOf(key, weekStart);
  return { start, end: addDays(start, 6), days: Array.from({ length: 7 }, (_, i) => addDays(start, i)) };
}

// ---- zones -------------------------------------------------------------------------------------------------
const fmtCache = new Map();
function fmt(tz) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    fmtCache.set(tz, f);
  }
  return f;
}
export function isZone(tz) { try { fmt(tz); return typeof tz === 'string' && tz.length > 0; } catch { return false; } }
// the device's zone: asking Intl for it costs a formatter each time (the shell asks thousands of times while it draws), so it is kept for the page's life; in node (tests) a changed TZ variable asks again
let devZone = null;
export const deviceZone = () => { const k = typeof process !== 'undefined' && process.env ? process.env.TZ : ''; if (!devZone || devZone.k !== k) devZone = { k, v: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }; return devZone.v; };

// The shell asks "what day and minute is it" many times a second while it draws (todayKey, nowMin, hhmm): formatToParts is the slow part, so the answer for the same second and zone is kept (one entry per zone; every caller gets its own copy)
const lastZone = new Map();
export function toZone(t, tz) {
  const ms = t instanceof Date ? t.getTime() : t, sec = Math.floor(ms / 1000), hit = lastZone.get(tz);
  if (hit && hit.sec === sec) return { ...hit.v };
  const v = zoneParts(ms, tz); if (Number.isFinite(sec)) lastZone.set(tz, { sec, v }); return { ...v };
}
function zoneParts(ms, tz) {
  const p = {};
  for (const { type, value } of fmt(tz).formatToParts(ms)) p[type] = value;
  const hour = +p.hour % 24;
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, hour, minute: +p.minute, second: +p.second, time: `${pad(hour)}:${p.minute}`, weekday: weekday(date) };
}
export const dateKey = (t, tz = deviceZone()) => toZone(t, tz).date;

const offsetAt = (ms, tz) => { const p = toZone(ms, tz); const { y, m, d } = parseKey(p.date); return Date.UTC(y, m - 1, d, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };

// Wall-clock time in a zone -> the instant. A time inside a spring-forward gap moves forward by the gap;
// a time that happens twice (autumn) resolves to the earlier one.
export function zonedToEpoch(key, time, tz) {
  const { y, m, d } = parseKey(key);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  const o1 = offsetAt(wall - offsetAt(wall, tz), tz);      // offset in force near the guess
  const candidates = new Set([wall - offsetAt(wall - 86400000, tz), wall - offsetAt(wall + 86400000, tz), wall - o1]);
  const valid = [...candidates].filter((ms) => offsetAt(ms, tz) === wall - ms).sort((a, b) => a - b);
  if (valid.length) return valid[0];
  return wall - offsetAt(wall - 86400000, tz); // gap: interpret with the offset from before the change
}
// An instant as an ISO-8601 UTC string (for "saved at" stamps; never for a local day: use dateKey)
export const instant = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}Z`; };
