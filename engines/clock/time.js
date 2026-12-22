// Time words and small helpers (no Date, no zone): HH:MM text, 12/24 hour, durations, repeat-day text. Ported from apps/clock.html and the approved widget.
import { CFG } from './config.js';
import { pad as pad2 } from '../time/civil.js';
export { pad2 };
export const DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAYL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const hhmm = (h, m) => pad2(h) + ':' + pad2(m);
export const toMin = (t) => { const [h, m] = String(t).split(':'); return (+h) * 60 + (+m); };
export const fromMin = (n) => { const x = ((Math.round(n) % 1440) + 1440) % 1440; return hhmm(Math.floor(x / 60), x % 60); };
// "6:30", "0630", "18.45", "6 30", "6:30 pm", "7pm" -> "06:30" | null
export function parseTime(s) {
  const m = /^\s*(\d{1,2})(?:[:.\s]?(\d{2}))?\s*([ap]m?)?\s*$/i.exec(String(s == null ? '' : s)); if (!m) return null;
  let h = +m[1]; const mi = m[2] == null ? 0 : +m[2], ap = m[3] && m[3][0].toLowerCase();
  if (m[2] == null && !ap) return null;                                  // a bare "7" is not a time; "7pm" and "730" are
  if (ap) { if (h < 1 || h > 12) return null; h = (h % 12) + (ap === 'p' ? 12 : 0); }
  return h > 23 || mi > 59 ? null : hhmm(h, mi);
}
// the live display: 12-hour clock with AM / PM, or 24-hour
export function parts12(t) { const [h, m] = String(t).split(':').map(Number); return { h12: h % 12 === 0 ? 12 : h % 12, mm: m, ampm: h >= 12 ? 'PM' : 'AM' }; }
export const label = (t, use24 = true) => { if (use24) return String(t); const p = parts12(t); return p.h12 + ':' + pad2(p.mm) + ' ' + p.ampm; };
// countdown text: 12:05, or 1:02:05 from an hour
export function dur(sec) { const s = Math.max(0, Math.ceil(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? h + ':' + pad2(m) + ':' + pad2(x) : m + ':' + pad2(x); }
// the live timer and focus text: minutes can pass 59 (75:00)
export const mmss = (sec) => { const s = Math.max(0, Math.floor(sec)); return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60); };
export const lenWords = (sec) => { const m = Math.round(sec / 60); return sec % 60 === 0 || sec >= 600 ? (m >= 60 && m % 60 === 0 ? m / 60 + ' h' : m + ' min') : dur(sec); };
export const PRESETS = { once: [], wd: [1, 2, 3, 4, 5], we: [0, 6], all: [0, 1, 2, 3, 4, 5, 6] };
export const presetOf = (days) => { const s = [...(days || [])].sort().join(''); return !days || !days.length ? 'once' : s === '12345' ? 'wd' : s === '06' ? 'we' : days.length === 7 ? 'all' : ''; };
export function daysText(days) {
  const p = presetOf(days); if (p === 'once') return 'Once'; if (p === 'wd') return 'Weekdays'; if (p === 'we') return 'Weekends'; if (p === 'all') return 'Every day';
  return [...days].sort((a, b) => a - b).map((i) => DAYN[i]).join(', ');
}
export const snoozeLen = (prefs) => (CFG.snooze.options.includes(prefs && prefs.snooze) ? prefs.snooze : CFG.snooze.fallback);
