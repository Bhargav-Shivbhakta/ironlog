// Minutes, "HH:MM", 5-minute snapping and the routine day (the day turns over at 04:30, not at midnight).
// Ported from apps/schedule.html: toMinutes, minutesToTime, sortKey, dayMinutes, durLabel, formatMinutesCompact, todayStr, nowMinutesOfRoutineDay.
// Everything works on plain numbers and date keys, never on the device zone, so the same inputs give the same output anywhere.
import { addDays, toZone } from '../time/civil.js';

export const DAY_TURN = 270;                      // 04:30: before this the routine day is still "yesterday" (live todayStr)
export const STEP = 5;                            // drag and the time chips snap to 5 minutes
export const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };          // live toMinutes (no checks)
export const okTime = (t) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(t || ''));
const p2 = (n) => String(n).padStart(2, '0');
export const hm = (min) => { const m = Math.max(0, Math.min(1439, min)); return p2(Math.floor(m / 60)) + ':' + p2(m % 60); };   // live minutesToTime (clamps)
export const hmWrap = (min) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return p2(Math.floor(m / 60)) + ':' + p2(m % 60); };
export const snap = (min, step = STEP) => Math.round(min / step) * step;
export const sortKey = (b) => { const s = toMin(b.start || '00:00'); return s < DAY_TURN ? s + 1440 : s; };           // live editor sortKey
export const dayMinutes = (b) => { const s = toMin(b.start || '00:00'), e = toMin(b.end || '00:00'); return e > s ? e - s : e < s ? e + 1440 - s : 0; };
export const durLabel = (m) => { if (!m) return '\u2014'; const h = Math.floor(m / 60), r = m % 60; return (h ? h + 'h' : '') + (h && r ? ' ' : '') + (r ? r + 'm' : ''); };
export const compact = (minutes) => { const h = Math.floor(minutes / 60), m = minutes % 60; if (h && m) return h + 'h ' + m + 'm'; if (h) return h + 'h'; return m + 'm'; };   // live formatMinutesCompact
export const dur = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };      // the widget's words
export const fmt12 = (t) => { const [h, m] = t.split(':').map(Number); let h12 = h % 12; if (h12 === 0) h12 = 12; return h12 + (m ? ':' + p2(m) : '') + ' ' + (h < 12 ? 'AM' : 'PM'); };
// wall = {date, minutes}: the device's calendar day and minutes since midnight. The routine day is the day the person is still living.
export function routineNow(wall) {
  const early = wall.minutes < DAY_TURN;
  return { date: early ? addDays(wall.date, -1) : wall.date, minutes: early ? wall.minutes + 1440 : wall.minutes };
}
// minutes (possibly past 1440) -> a block range {start,end} in minutes where an overnight block ends after midnight
export const span = (b) => { const s = toMin(b.start), e = toMin(b.end); return { s, e: e > s ? e : e < s ? e + 1440 : s }; };
export const overlaps = (a, b) => a.s < b.e && a.e > b.s;
// an instant as an ISO-8601 UTC string, from engines/time (no Date string helpers)
export const isoOf = (ms) => { const z = toZone(ms, 'UTC'), s = Math.floor((((ms % 60000) + 60000) % 60000) / 1000), f = ((ms % 1000) + 1000) % 1000; return `${z.date}T${z.time}:${String(s).padStart(2, '0')}.${String(f).padStart(3, '0')}Z`; };
export const utcDay = (ms) => toZone(ms, 'UTC').date;
