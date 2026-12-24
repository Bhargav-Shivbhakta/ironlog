// Mood on check-in (rating gap 7, like Finch and Daylio): one word a day per pledge, kept in the pledge's own record (never in a partner's
// view: share.js builds views from an allow-list). Pure helpers; the engine writes moods.<date> with Undo.
import { addDays } from '../time/civil.js';
export const MOODS = Object.freeze([[1, 'Hard'], [2, 'Low'], [3, 'Okay'], [4, 'Good'], [5, 'Great']]);
export const moodWord = (v) => (MOODS.find((m) => m[0] === v) || [0, ''])[1];
export const cleanMood = (v) => { const n = Math.round(+v); return n >= 1 && n <= 5 ? n : null; };
// moods on kept days against moods on the other logged days, in words, from the last `days` days (needs 3 moods to say anything)
export function moodSummary(p, T, days = 28) {
  const from = addDays(T, -(days - 1)), log = p.log || {}, kept = [], other = [];
  for (const [d, v] of Object.entries(p.moods || {})) { if (d < from || d > T || !cleanMood(v)) continue; (log[d] ? kept : other).push(v); }
  const n = kept.length + other.length; if (n < 3) return null;
  const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null), k = avg(kept), o = avg(other), all = avg([...kept, ...other]);
  const line = k != null && o != null && k - o >= 0.75 ? 'You feel better on the days you keep it.' : `Mostly ${moodWord(Math.round(all)).toLowerCase()} lately.`;
  return { n, kept: k, other: o, all, word: moodWord(Math.round(all)), line };
}
