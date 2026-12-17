// Routines any person can make (S-12, S-08, S-16): starter routines to begin from, a proposal from what you actually did, copy last week, copy a day,
// and the shape of a day (wake and sleep follow the first and last block). The live app held two people's fixed weeks as private data; here a routine is just data
// the person owns: a name, seven days of blocks, and optionally alternating weeks (blocks.js `variants`).
import { toMin, hm } from './clock.js';
import { WEEK_ORDER, withIds, dayName } from './blocks.js';
import { addDays, weekday } from '../time/civil.js';

const B = (s, e, a, cat, link) => ({ start: s, end: e, activity: a, category: cat || null, link: link ? { app: link } : null });
const wk = (day) => ({ Monday: day, Tuesday: day, Wednesday: day, Thursday: day, Friday: day });
const OFF = [B('08:30', '09:15', 'Slow breakfast', 'meal', 'diet'), B('13:00', '13:45', 'Lunch', 'meal', 'diet'), B('16:00', '17:00', 'Walk or workout', 'training', 'training'), B('19:30', '20:15', 'Dinner', 'meal', 'diet'), B('21:30', '22:00', 'Wind down', 'self', 'skin')];
export const STARTERS = [
  { id: 'office', name: 'Office week', about: 'Work 9 to 5, a workout, dinner and a wind-down.', days: { ...wk([B('07:00', '07:45', 'Workout', 'training', 'training'), B('07:45', '08:15', 'Breakfast', 'meal', 'diet'), B('09:00', '12:30', 'Work', 'work'), B('12:30', '13:15', 'Lunch', 'meal', 'diet'), B('13:15', '17:00', 'Work', 'work'), B('18:45', '19:15', 'Tidy up', 'chore', 'chores'), B('19:30', '20:15', 'Dinner', 'meal', 'diet'), B('21:30', '22:00', 'Wind down', 'self', 'skin')]), Saturday: OFF, Sunday: OFF } },
  { id: 'student', name: 'Student week', about: 'Classes, study blocks, meals and sleep.', days: { ...wk([B('08:00', '08:30', 'Breakfast', 'meal', 'diet'), B('09:00', '12:00', 'Classes', 'study'), B('12:30', '13:15', 'Lunch', 'meal', 'diet'), B('14:00', '16:00', 'Study', 'study', 'todo'), B('17:30', '18:15', 'Workout', 'training', 'training'), B('19:00', '19:45', 'Dinner', 'meal', 'diet'), B('21:30', '22:00', 'Wind down', 'self', 'skin')]), Saturday: [B('10:00', '12:00', 'Study', 'study', 'todo'), ...OFF], Sunday: OFF } },
  { id: 'home', name: 'Home and family', about: 'Meals, chores and time out, around the house.', days: { ...wk([B('07:30', '08:00', 'Breakfast', 'meal', 'diet'), B('09:00', '10:00', 'Tidy up', 'chore', 'chores'), B('12:30', '13:15', 'Lunch', 'meal', 'diet'), B('16:00', '16:45', 'Walk', 'training', 'training'), B('18:30', '19:15', 'Dinner', 'meal', 'diet'), B('21:00', '21:30', 'Wind down', 'self', 'skin')]), Saturday: [B('10:00', '11:00', 'Groceries', 'chore', 'grocery'), ...OFF], Sunday: OFF } },
  { id: 'shift', name: 'Shift work', about: 'A late shift with the rest of the day around it.', days: { ...wk([B('08:00', '08:30', 'Breakfast', 'meal', 'diet'), B('10:00', '10:45', 'Workout', 'training', 'training'), B('13:00', '13:45', 'Lunch', 'meal', 'diet'), B('15:00', '23:00', 'Shift', 'work')]), Saturday: OFF, Sunday: OFF } },
];
export const starter = (id) => { const s = STARTERS.find((x) => x.id === id); if (!s) return null; const days = {}; for (const d of WEEK_ORDER) days[d] = withIds((s.days[d] || []).map((b) => ({ ...b }))); return { name: s.name, days }; };
// entries: [{date, title, start:'HH:MM', end, app?}]. A block is proposed when the same thing happened about the same time on the same weekday in at least 3 of the last 4 weeks.
export function suggest(entries, today, { weeks = 4, need = 3, tol = 20 } = {}) {
  const from = addDays(today, -7 * weeks), keyT = (t) => String(t).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(), groups = new Map();
  for (const e of entries) {
    if (!e.date || e.date < from || e.date >= today || !e.start) continue;
    const k = weekday(e.date) + '|' + keyT(e.title); (groups.get(k) || groups.set(k, []).get(k)).push(e);
  }
  const out = [];
  for (const g of groups.values()) {
    const sorted = g.slice().sort((a, b) => toMin(a.start) - toMin(b.start)); let best = [];
    for (const a of sorted) { const near = sorted.filter((b) => Math.abs(toMin(b.start) - toMin(a.start)) <= tol); const weeksSeen = new Set(near.map((x) => Math.floor((Date.parse(x.date) - Date.parse(from)) / 6048e5))); if (weeksSeen.size > new Set(best.map((x) => Math.floor((Date.parse(x.date) - Date.parse(from)) / 6048e5))).size) best = near; }
    const n = new Set(best.map((x) => x.date)).size; if (n < need) continue;
    const mid = best.map((x) => toMin(x.start)).sort((a, b) => a - b)[Math.floor(best.length / 2)], len = best.map((x) => Math.max(5, toMin(x.end || x.start) - toMin(x.start) || 30)).sort((a, b) => a - b)[Math.floor(best.length / 2)];
    out.push({ weekday: dayName(best[0].date), activity: best[0].title, start: hm(Math.round(mid / 5) * 5), end: hm(Math.min(1439, Math.round(mid / 5) * 5 + len)), evidence: 'On ' + n + ' of the last ' + weeks + ' ' + dayName(best[0].date) + 's', n, app: best[0].app || null });
  }
  return out.sort((a, b) => WEEK_ORDER.indexOf(a.weekday) - WEEK_ORDER.indexOf(b.weekday) || toMin(a.start) - toMin(b.start));
}
// copy last week: the week as it really went (moves included) becomes the routine. days: {date: blocks}
export function copyWeek(days) {
  const out = {}; for (const d of WEEK_ORDER) out[d] = [];
  for (const [date, blocks] of Object.entries(days)) out[dayName(date)] = withIds(blocks.filter((b) => b.type !== 'event').map((b) => ({ start: b.start, end: b.end, activity: b.activity, category: b.category || null, link: b.link || null })));
  return out;
}
// copy one day's blocks to other days (replaces them); new ids so the copies tick on their own
export function copyDay(week, from, targets) {
  const out = { ...week }; for (const t of targets) { if (t === from) continue; out[t] = (week[from] || []).map((b, i) => { const { id, ...r } = b; return { ...r, id: (id || 'b') + '-' + t.slice(0, 3).toLowerCase() + i }; }); }
  return out;
}
// wake and sleep follow the day (S-08): a Sleep block gives both; else half an hour before the first block and after the last. Always plain minutes.
export function dayShape(blocks, { before = 30, after = 0 } = {}) {
  const bl = blocks.filter((b) => b.start && b.end); if (!bl.length) return null;
  const sleepB = bl.find((b) => b.category === 'sleep' || /^sleep$/i.test(b.activity || ''));
  if (sleepB) return { wake: toMin(sleepB.end) % 1440, sleep: toMin(sleepB.start) % 1440, from: 'sleep block' };
  const starts = bl.map((b) => toMin(b.start)).filter((m) => m >= 270).sort((a, b) => a - b), ends = bl.map((b) => (toMin(b.end) <= toMin(b.start) ? 1440 : toMin(b.end))).sort((a, b) => b - a);
  if (!starts.length) return null;
  return { wake: Math.max(0, starts[0] - before), sleep: Math.min(1439, ends[0] + after), from: 'first and last block' };
}
// the live free-time finder used two fixed profiles' hours; here a person's day is the shape above, with a plain default
export const dayBounds = (shape) => (shape ? { dayStart: shape.wake, dayEnd: shape.sleep } : { dayStart: 300, dayEnd: 1320 });
