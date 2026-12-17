// The day's agenda: which events fall on a date (repeats), automatic blocks, clashes, free windows and free slots.
// Ported from apps/schedule.html: eventOccursOn, eventsForDate, findScheduleConflicts, isFlexibleRoutineActivity, mergeIntervals, freeWindowsForDate, rankedOpenTasks.
// Changed on purpose: the workout days come from the Training plan the caller passes (`pattern`), not one fixed list; the day starts and ends at the person's wake and sleep
// (derived from their first and last block), not at two fixed profiles' hours; "now" is passed in.
import { parseKey, weekday, daysBetween, addDays as plusDays } from '../time/civil.js';
import { toMin, hm } from './clock.js';

const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();       // m = 1..12
// live eventOccursOn: old events (recurring, startDate, weekday) are implicitly weekly; new ones carry repeat {type, until}
export function eventOccursOn(ev, dateStr) {
  if (!ev.recurring) return ev.date === dateStr;
  if (!ev.startDate || dateStr < ev.startDate) return false;
  const repeat = ev.repeat || { type: 'weekly', until: null };
  if (repeat.until && dateStr > repeat.until) return false;
  if (repeat.type === 'daily') return true;
  const d = parseKey(dateStr), s = parseKey(ev.startDate);
  if (repeat.type === 'monthly') return d.d === Math.min(s.d, dim(d.y, d.m));        // the 31st lands on the last day of a shorter month
  if (repeat.type === 'yearly') return d.m === s.m && d.d === Math.min(s.d, dim(d.y, d.m));
  if (repeat.type === 'every2weeks') return weekday(dateStr) === (ev.weekday != null ? ev.weekday : weekday(ev.startDate)) && Math.floor(daysBetween(ev.startDate, dateStr) / 7) % 2 === 0;
  return weekday(dateStr) === (ev.weekday != null ? ev.weekday : weekday(ev.startDate));
}
const timeSort = (a, b) => (a.time || '99:99').localeCompare(b.time || '99:99');
// ctx: {events, auto: {workoutsOn, groceryOn, groceryWeekday}, pattern: {weekday: title}, groceryTitle}
export function eventsForDate(dateStr, ctx) {
  const wd = weekday(dateStr), auto = ctx.auto || {}, list = [];
  (ctx.events || []).forEach((ev) => { if (!ev.deleted && eventOccursOn(ev, dateStr)) list.push({ ...ev, occDate: dateStr, auto: false }); });
  if (auto.workoutsOn && ctx.pattern && ctx.pattern[wd]) list.push({ id: 'auto-workout-' + dateStr, title: ctx.pattern[wd], time: '', occDate: dateStr, auto: true, link: 'training' });
  if (auto.groceryOn && wd === auto.groceryWeekday) list.push({ id: 'auto-grocery-' + dateStr, title: ctx.groceryTitle || 'Grocery run', time: '', occDate: dateStr, auto: true, link: 'grocery' });
  return list.sort(timeSort);
}

// clashes for a proposed time (live findScheduleConflicts). ctx: {events: eventsForDate(date), blocks: that day's blocks, tasks: open timed tasks [{id,title,due,dueTime,endTime,estimate,done}]}
export function conflicts(dateStr, startTime, endTime, excludeId, ctx) {
  if (!startTime) return { hard: [], routine: [] };
  const start = toMin(startTime);
  let end = endTime ? toMin(endTime) : start + 45;
  if (end <= start) end = endTime && toMin(endTime) < start ? 1440 : start + 45;
  const hard = [], routine = [];
  (ctx.events || []).forEach((it) => {
    if (it.id === excludeId || it.kind === 'task' || it.auto || !it.time) return;
    const a = toMin(it.time), b = it.endTime && toMin(it.endTime) > a ? toMin(it.endTime) : a + 45;
    if (start < b && end > a) hard.push(it.title);
  });
  (ctx.blocks || []).forEach((bl) => { const a = toMin(bl.start), b = toMin(bl.end); if (start < b && end > a) routine.push(bl.activity); });
  (ctx.tasks || []).forEach((t) => {
    if (t.id === excludeId || t.done || t.due !== dateStr || !t.dueTime) return;
    const a = toMin(t.dueTime), b = t.endTime && toMin(t.endTime) > a ? toMin(t.endTime) : a + (Number(t.estimate) || 45);
    if (start < b && end > a) hard.push(t.title);
  });
  return { hard: [...new Set(hard)], routine: [...new Set(routine)] };
}

export function isFlexible(activity, { studyOpen = true, isStudy = () => false } = {}) {
  if (/free|flexible|open|reset|break/i.test(activity || '')) return true;
  return studyOpen && isStudy(activity);
}
export function mergeIntervals(intervals) {
  const sorted = intervals.filter((x) => x.end > x.start).sort((a, b) => a.start - b.start), merged = [];
  sorted.forEach((it) => { const last = merged[merged.length - 1]; if (last && it.start <= last.end) last.end = Math.max(last.end, it.end); else merged.push({ start: it.start, end: it.end }); });
  return merged;
}
// open windows of a day (live freeWindowsForDate). ctx: {blocks, events (for the date), tasks, dayStart, dayEnd (minutes), nowMin (only when the date is today), flexible(activity), minLen (20)}
export function freeWindows(dateStr, ctx) {
  const dayStart = ctx.dayStart, dayEnd = ctx.dayEnd, flex = ctx.flexible || (() => false), busy = [], push = (s, e) => busy.push({ start: Math.max(dayStart, s), end: Math.min(dayEnd, e) });
  (ctx.blocks || []).forEach((bl) => { if (flex(bl.activity)) return; const s = toMin(bl.start), e = toMin(bl.end); if (e <= s) return; push(s, e); });
  (ctx.events || []).forEach((it) => { if (!it.time) return; const s = toMin(it.time); push(s, it.endTime && toMin(it.endTime) > s ? toMin(it.endTime) : s + 45); });
  (ctx.tasks || []).filter((t) => t.due === dateStr && t.dueTime && !t.done).forEach((t) => { const s = toMin(t.dueTime); push(s, t.endTime && toMin(t.endTime) > s ? toMin(t.endTime) : s + (Number(t.estimate) || 30)); });
  const merged = mergeIntervals(busy), out = []; let cursor = dayStart;
  merged.forEach((it) => { if (it.start > cursor) out.push({ start: cursor, end: it.start }); cursor = Math.max(cursor, it.end); });
  if (cursor < dayEnd) out.push({ start: cursor, end: dayEnd });
  const now = ctx.nowMin == null ? null : ctx.nowMin;
  return out.map((s) => ({ start: now == null ? s.start : Math.max(s.start, now), end: s.end })).filter((s) => s.end - s.start >= (ctx.minLen || 20));
}
// Tasks to fit into free time, most urgent first (live rankedOpenTasks; the live priority is 1 = most urgent, 0 or none = last)
export function rankTasks(tasks) {
  const rank = (t) => (!t.priority ? 99 : t.priority);
  return tasks.filter((t) => !t.done).slice().sort((a, b) => (rank(a) - rank(b)) || ((Number(a.estimate) || 30) - (Number(b.estimate) || 30)));
}
// R-12: free slots that fit `minutes`, optionally inside [from, to]; each slot is the whole window, cut to the range
export function freeSlots(dateStr, { minutes = 15, from = null, to = null } = {}, ctx) {
  return freeWindows(dateStr, { ...ctx, minLen: 1 }).map((w) => ({ date: dateStr, start: Math.max(w.start, from == null ? 0 : from), end: Math.min(w.end, to == null ? 1440 : to) })).filter((w) => w.end - w.start >= minutes);
}
// The first window of `minutes` at or after `after` on a date, else the earliest on the next days (at most `days` ahead). Returns {date, start, end} in minutes.
export function nextFree(dateStr, minutes, after, ctxFor, days = 1) {
  for (let i = 0; i <= days; i++) {
    const d = i === 0 ? dateStr : plusDays(dateStr, i), slots = freeSlots(d, { minutes, from: i === 0 ? after : null }, ctxFor(d));
    if (slots.length) return { date: d, start: slots[0].start, end: slots[0].start + minutes };
  }
  return null;
}
export const slotText = (s) => hm(s.start) + '\u2013' + hm(s.end);
