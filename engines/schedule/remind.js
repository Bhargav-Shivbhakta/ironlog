// Reminders before blocks (S-05), the countdown ring and timed steps (S-13), and "plan my week" (S-19). Pure.
// Web push is not an alarm: the app says so in its settings text (docs/product/schedule-ten.md risk 1); a reliable alarm needs the native app.
import { toMin, hm, dur } from './clock.js';
import { addDays } from '../time/civil.js';

export const LEAD = { event: 15, training: 30, work: 10, meal: 10, chore: 5, self: 5, study: 10, other: 5 };
export const QUIET = { from: 1350, to: 420 };                    // 22:30 to 07:00
const inQuiet = (m, q) => (q.from > q.to ? m >= q.from || m < q.to : m >= q.from && m < q.to);
// items: [{id, title, start:min, cat, done, type}] -> [{id, key, at (min), text}], one per item, none inside quiet hours, none for done items, none already past
export function plan(date, items, { now = 0, lead = LEAD, quiet = QUIET, off = [] } = {}) {
  const out = [];
  for (const it of items) {
    if (it.done || off.includes(it.cat) || it.cat === 'sleep' || it.cat === 'free') continue;
    const at = it.start - (lead[it.type === 'event' ? 'event' : it.cat] ?? 10); if (at < now || inQuiet(at, quiet)) continue;
    out.push({ id: it.id, key: 'sch_' + date + '_' + it.id, at, fireAt: date + 'T' + hm(at), text: it.title + ' at ' + hm(it.start) });
  }
  return out.sort((a, b) => a.at - b.at);
}
export const SNOOZE = [10, 30, 60];
// the ring: how much of the block is gone, and the words that go with it (the ring has a text time for screen readers)
export function countdown(block, nowMin) {
  const s = toMin(block.start), e = toMin(block.end) > s ? toMin(block.end) : toMin(block.end) + 1440, n = nowMin < s && nowMin + 1440 <= e ? nowMin + 1440 : nowMin;
  if (n < s) return { state: 'upcoming', pct: 0, left: e - s, text: 'Starts in ' + dur(s - n) };
  if (n >= e) return { state: 'over', pct: 1, left: 0, text: 'Time is up' };
  return { state: 'now', pct: (n - s) / (e - s), left: e - n, text: dur(e - n) + ' left' };
}
// timed steps inside a block: [{title, minutes}] run one after another from the block's start (or from when it was started)
export function stepAt(steps, elapsedMin) {
  let t = 0;
  for (let i = 0; i < steps.length; i++) { const m = steps[i].minutes || 0; if (elapsedMin < t + m) return { index: i, step: steps[i], left: t + m - elapsedMin, of: steps.length }; t += m; }
  return { index: steps.length, step: null, left: 0, of: steps.length };
}
export const stepsTotal = (steps) => steps.reduce((s, x) => s + (x.minutes || 0), 0);
// plan my week (S-19), rules first: habits [{title, minutes, perWeek, category, window:[from,to], days?:[0..6]}] go into the open windows of the week.
// freeFor(date) -> [{start,end}] minutes. Returns {blocks:[{date,start,end,title,category,why}], unplaced:[{title, placed, wanted}]}. Never writes.
export function planWeek(weekStart, habits, freeFor) {
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), used = {}, blocks = [], unplaced = [];
  const load = (d) => (used[d] || []).reduce((s, x) => s + x.len, 0);
  for (const h of habits.slice().sort((a, b) => b.perWeek - a.perWeek || b.minutes - a.minutes)) {
    let placed = 0; const order = week.slice().sort((a, b) => load(a) - load(b) || a.localeCompare(b));
    for (const d of order) {
      if (placed >= h.perWeek) break;
      if ((used[d] || []).some((x) => x.title === h.title)) continue;
      const taken = used[d] || [], win = h.window || [0, 1440];
      const slots = freeFor(d).map((w) => ({ start: Math.max(w.start, win[0]), end: Math.min(w.end, win[1]) })).filter((w) => w.end - w.start >= h.minutes);
      for (const w of slots) {
        let s = Math.ceil(w.start / 5) * 5; const clash = () => taken.find((x) => s < x.end && s + h.minutes > x.start);
        let c; while ((c = clash())) s = Math.ceil(c.end / 5) * 5; if (s + h.minutes > w.end) continue;
        (used[d] = used[d] || []).push({ start: s, end: s + h.minutes, len: h.minutes, title: h.title });
        blocks.push({ date: d, start: s, end: s + h.minutes, title: h.title, category: h.category || null, why: 'Open ' + hm(w.start) + '\u2013' + hm(w.end) + ', ' + (load(d) - h.minutes ? 'a lighter day' : 'an empty day') + '.' }); placed++; break;
      }
    }
    if (placed < h.perWeek) unplaced.push({ title: h.title, placed, wanted: h.perWeek });
  }
  return { blocks: blocks.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start), unplaced };
}
