// What other apps put on a day, read in place (no copies): tasks with a day, chores due, routine blocks, bills and renewals. Each source says which app it comes from so the row wears that app's colour.
// Ports: {tasks: () => [task], chores: () => [chore], routine: (weekdayName) => [block], deadlines: (from, to) => [{id, title, date, app, ref, amount?}], planTray: () => [task]}.
import { addDays, weekday, daysBetween } from '../time/civil.js';
import { fmtScheduleTime } from './dates.js';

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const APP = { event: 'calendar', reminder: 'calendar', task: 'todo', chore: 'chores', routine: 'schedule', deadline: 'budget', holiday: 'calendar', sub: 'calendar', busy: 'calendar' };
export const SRC = { event: ['Event', 'Calendar'], reminder: ['Reminder', 'Calendar'], task: ['Task', 'To-Do'], chore: ['Chore', 'Chores'], routine: ['Routine', 'Schedule'], deadline: ['Due', 'Budget'], holiday: ['Holiday', 'Calendar'], sub: ['Calendar', 'Subscribed'], busy: ['Busy', 'Other calendar'] };
// live loadChoresEvents: the day each chore is next due (as the live Calendar computes it)
export function choreDue(c, today) {
  if (c.freqType === 'asNeeded') return null;
  if (!c.lastCompleted && c.dueOverride) return c.dueOverride;
  if (c.freqType === 'daily') return c.lastCompleted ? addDays(c.lastCompleted, 1) : today;
  if (c.freqType === 'everyNDays') return c.lastCompleted ? addDays(c.lastCompleted, c.freqDays) : today;
  if (c.freqType === 'specificDays') {
    const start = c.lastCompleted ? addDays(c.lastCompleted, 1) : today;
    for (let i = 0; i < 14; i++) { const dd = addDays(start, i); if (c.days && c.days.indexOf(WEEKDAY_NAMES[weekday(dd)]) !== -1) return dd; }
  }
  return null;
}
export const taskItems = (tasks, who = 'me') => tasks.filter((t) => !t.done && !t.deleted && t.due).map((t) => ({ id: 'task:' + t.id, ref: t.id, src: 'task', title: t.title, date: t.due, t: t.dueTime ? +t.dueTime.slice(0, 2) * 60 + +t.dueTime.slice(3, 5) : null, dur: Number(t.est) || 0, who: t.shared || t.owner === null ? 'both' : who, sub: 'To-Do', progress: t.progress || null, done: false }));
// Calendar follows Chores (CEO 2026-12-24, CHR-131): a chore moved to later shows on its new day, a late one shows on today (with how late), the rest on their due day
export function choreDay(c, today) {
  const due = choreDue(c, today); if (!due) return null;
  if (c.snoozedUntil && c.snoozedUntil > today && c.lastCompleted !== today) return { date: c.snoozedUntil > due ? c.snoozedUntil : due, late: 0 };
  return due < today ? { date: today, late: daysBetween(due, today) } : { date: due, late: 0 };
}
export const choreItems = (chores, today, who = 'both') => chores.filter((c) => !c.deleted).map((c) => ({ c, d: choreDay(c, today) })).filter((x) => x.d).map(({ c, d }) => ({ id: 'chore:' + c.id, ref: c.id, src: 'chore', title: c.name || c.title, date: d.date, t: null, dur: 0, who, sub: 'Chores', ...(d.late ? { late: d.late } : {}) }));
// live eventsForRecurringWeekday: every block of the weekday, by start time, label from activity/title/name/label; time kept raw, display time pretty
export function routineBlocks(blocks) {
  const out = [];
  (Array.isArray(blocks) ? blocks.slice().sort((a, b) => (a.start || '').localeCompare(b.start || '')) : []).forEach((item) => {
    const label = item.activity || item.title || item.name || item.label || (typeof item === 'string' ? item : null); if (!label) return;
    out.push({ title: label, time: item.start || '', endTime: item.end || '', displayTime: item.start ? fmtScheduleTime(item.start) + (item.end ? ' \u2013 ' + fmtScheduleTime(item.end) : '') : '' });
  });
  return out;
}
export const routineItems = (blocks, date, who = 'me') => routineBlocks(blocks).map((b, i) => { const s = b.time ? +b.time.slice(0, 2) * 60 + +b.time.slice(3, 5) : null, e = b.endTime ? +b.endTime.slice(0, 2) * 60 + +b.endTime.slice(3, 5) : null; return { id: 'routine:' + date + ':' + i, ref: date + ':' + i, src: 'routine', title: b.title, date, t: s, dur: s != null && e != null && e > s ? e - s : 0, who, sub: 'Schedule' }; });
// open tasks tied to a routine block by its name and weekday (the old app's scheduleBlock; To-Do's blockRefs)
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const linkTasks = (items, tasks) => items.map((i) => { const day = new Date(i.date + 'T12:00:00Z').getUTCDay(); const linked = (tasks || []).filter((x) => !x.done && !x.deleted && (x.blockRefs || []).some((b) => b.label === i.title && (b.weekday == null || b.weekday === day || b.weekday === DAY_NAMES[day]))).map((x) => ({ id: x.id, title: x.title })); return linked.length ? { ...i, linked } : i; });
export const deadlineItems = (list) => list.filter((d) => d && d.date).map((d) => ({ id: 'due:' + d.app + ':' + d.id, ref: d.id, src: 'deadline', app: d.app || 'budget', title: d.title, date: d.date, t: null, dur: 0, who: d.who || 'both', sub: d.sub || SRC.deadline[1], amount: d.amount || null }));
export const holidayItems = (list, calId = 'holidays') => list.map((h) => ({ id: 'hol:' + calId + ':' + h.date + ':' + h.name, ref: calId, src: 'holiday', title: h.name, date: h.date, t: null, dur: 0, who: 'both', sub: h.local && h.local !== h.name ? h.local : 'Public holiday', cal: calId }));
// the time-ordered list of a day: upcoming timed items, all-day items, then what has passed (live order for today); for other days timed then untimed
export function orderDay(list, date, today, nowMin) {
  const timed = list.filter((i) => i.t != null).sort((a, b) => a.t - b.t || String(a.title).localeCompare(String(b.title))), all = list.filter((i) => i.t == null);
  if (date < today) return timed.concat(all);
  const past = (i) => date === today && i.t + (i.dur || 0) <= nowMin;
  return date > today ? timed.concat(all) : timed.filter((i) => !past(i)).concat(all, timed.filter(past));
}
