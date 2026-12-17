// Find a time for both: the busy times of the people are compared, the details are never shown. Free gaps inside each person's own day (wake to sleep, or the hours they set) are
// ranked and three are offered. Works across time zones (every busy time and the answer are minutes on one day in the viewer's zone).
import { addDays } from '../time/civil.js';
import { toMin, fromMin, hm } from './dates.js';

export const DEFAULTS = { from: '08:00', to: '21:00', buffer: 10, days: 7, count: 3, step: 15, weekdaysOnly: false };
// busy: [{start, end}] minutes of one day, any order -> merged
export function merge(busy) { const s = busy.filter((b) => b.end > b.start).map((b) => ({ start: b.start, end: b.end })).sort((a, b) => a.start - b.start), out = []; for (const x of s) { const l = out[out.length - 1]; if (l && x.start <= l.end) l.end = Math.max(l.end, x.end); else out.push(x); } return out; }
export function freeGaps(busy, lo, hi, buffer = 0) { const m = merge(busy.map((b) => ({ start: b.start - buffer, end: b.end + buffer }))), out = []; let c = lo; for (const b of m) { if (b.start > c) out.push({ start: c, end: Math.min(b.start, hi) }); c = Math.max(c, b.end); if (c >= hi) break; } if (c < hi) out.push({ start: c, end: hi }); return out.filter((g) => g.end > g.start); }
// people: [{id, name?, busyOn(date) -> [{start,end}], window?: {from,to}}]; minutes: length; -> up to `count` slots [{date, start, end, score, why}]
export function find(people, { minutes = 60, from, today, nowMin = 0, ...o } = {}) {
  const c = { ...DEFAULTS, ...o }, out = [], first = from || today;
  for (let i = 0; i < c.days * 3 && out.length < c.count * 6; i++) {
    const date = addDays(first, i); if (i >= c.days * 2 && out.length) break;
    const wd = new Date(date + 'T12:00:00Z').getUTCDay(); if (c.weekdaysOnly && (wd === 0 || wd === 6)) continue;
    const lo = Math.max(...people.map((p) => toMin((p.window && p.window.from) || c.from)), date === today ? Math.ceil((nowMin + 15) / c.step) * c.step : 0), hi = Math.min(...people.map((p) => toMin((p.window && p.window.to) || c.to)));
    if (hi - lo < minutes) continue;
    const busy = people.flatMap((p) => p.busyOn(date) || []);
    for (const g of freeGaps(busy, lo, hi, c.buffer)) {
      if (g.end - g.start < minutes) continue;
      for (const st of starts(g, minutes, c.step)) out.push({ date, start: st, end: st + minutes, score: score(st, minutes, g, i, date === today), gap: g.end - g.start });
    }
  }
  // best first, then at most one per day and spread: the first slot of each of the best days, then the rest
  out.sort((a, b) => b.score - a.score || (a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start));
  const pickd = [], days = new Set();
  for (const s of out) { if (!days.has(s.date)) { pickd.push(s); days.add(s.date); } if (pickd.length >= c.count) break; }
  for (const s of out) { if (pickd.length >= c.count) break; if (!pickd.includes(s) && !pickd.some((p) => p.date === s.date && Math.abs(p.start - s.start) < minutes)) pickd.push(s); }
  return pickd.slice(0, c.count).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start)).map((s) => ({ ...s, text: hm(s.start) + '\u2013' + hm(s.end), why: reason(s) }));
}
// start times inside a gap: the start, and a few round ones (on the hour and half hour) so the answer reads naturally
function starts(g, minutes, step) { const set = new Set([g.start]); for (let s = Math.ceil(g.start / 30) * 30; s + minutes <= g.end; s += 30) set.add(s); const lastFit = Math.floor((g.end - minutes) / step) * step; if (lastFit > g.start) set.add(lastFit); return [...set].filter((s) => s + minutes <= g.end); }
// earlier days score higher, round times higher, not tight to the edge of a gap, midday and evening preferred over very early or late
function score(st, minutes, g, dayIdx, isToday) { const round = st % 60 === 0 ? 8 : st % 30 === 0 ? 5 : 0, slack = Math.min(30, g.end - g.start - minutes) / 3, h = st / 60, pref = h >= 17 && h <= 20 ? 6 : h >= 11 && h <= 14 ? 5 : h >= 9 && h <= 16 ? 3 : 0; return 50 - dayIdx * 3 + round + slack + pref - (isToday ? 4 : 0); }
const reason = (s) => (s.start % 60 === 0 ? 'Both free, on the hour' : 'Both free');
export const textOf = (s) => s.text;
export { fromMin };
