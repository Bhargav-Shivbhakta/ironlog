// The Plan tray, suggested times before deadlines, own blocks, and breaking a big job into dated steps (CR-30..36).
// Pure: the tray holds To-Do tasks with no day; dragging one onto a day makes a block (a Calendar event of kind "block" linked to the task); a suggestion is a free gap before a deadline.
import { addDays, daysBetween } from '../time/civil.js';
import { t as tr } from './strings.js';
import { toMin, fromMin } from './dates.js';
import { freeGaps } from './findtime.js';



export const PROGRESS_CHOICES = [['', 'Not started'], ['started', 'Started'], ['half', 'Half way'], ['done', 'Done']];
export const progressPct = (p) => ({ started: 25, half: 50, done: 100 }[p] || 0);
// the tray: open tasks with no day, most urgent first, then shortest
export const tray = (tasks, { limit = 30 } = {}) => tasks.filter((t) => !t.done && !t.deleted && !t.due).sort((a, b) => (b.priority || 0) - (a.priority || 0) || (Number(a.est) || 45) - (Number(b.est) || 45) || String(a.title).localeCompare(String(b.title))).slice(0, limit);
// a task dropped on a day (and a start time) -> a block record; the task keeps its own state
export function blockFor(task, date, startMin, { minutes } = {}) {
  const len = Math.max(15, Math.min(480, minutes || Number(task.est) || 45)), s = Math.max(0, Math.min(1439 - 1, startMin));
  return { title: task.title, kind: 'block', date, time: fromMin(s), minutes: len, taskRef: task.id, private: true, alerts: [5], category: 'block' };
}
// blocks of a day -> {start,end} busy (a block is the person's own plan: it counts as busy for finding times, never shown to others)
export const busyOf = (items) => items.filter((i) => i.t != null && (i.src === 'event' || i.src === 'routine' || i.kind === 'block')).map((i) => ({ start: i.t, end: i.t + (i.dur || 45) }));
// suggested times before each deadline: tasks with a day and an estimate and no time; the latest free gap that day or the nearest day before, working back; `dayBusy(date)` -> busy ranges
export function suggest(tasks, { today, nowMin, dayBusy, window = { from: '09:00', to: '20:00' }, look = 7, max = 6 }) {
  const out = [], used = new Map();
  for (const t of tasks.filter((x) => !x.done && !x.deleted && x.due && !x.dueTime && x.due >= today).sort((a, b) => (a.due < b.due ? -1 : 1))) {
    const need = Math.max(15, Number(t.est) || 45), span = Math.min(look, daysBetween(today, t.due));
    for (let back = 0; back <= span; back++) {
      const date = addDays(t.due, -back); if (date < today) break;
      const lo = Math.max(toMin(window.from), date === today ? Math.ceil((nowMin + 10) / 15) * 15 : 0), hi = toMin(window.to), busy = (dayBusy(date) || []).concat(used.get(date) || []);
      const gap = freeGaps(busy, lo, hi, 5).filter((g) => g.end - g.start >= need)[0]; if (!gap) continue;
      const start = Math.ceil(gap.start / 15) * 15; if (start + need > gap.end) continue;
      (used.get(date) || used.set(date, []).get(date)).push({ start, end: start + need }); out.push({ taskId: t.id, title: t.title, due: t.due, date, start, end: start + need, text: fromMin(start) + '\u2013' + fromMin(start + need), why: back === 0 ? tr('Before it is due') : back === 1 ? tr('1 day before it is due') : tr('{n} days before it is due', { n: back }) }); break;
    }
    if (out.length >= max) break;
  }
  return out;
}
// a big job into dated steps: steps [{title, est?}] spread evenly over the days before `due` (at most one a day, none on a day with no room)
export function spreadSteps(steps, { due, today, perDay = 1 }) {
  const n = steps.length, days = Math.max(1, daysBetween(today, due)); if (!n) return [];
  return steps.map((s, i) => ({ title: s.title, est: s.est || 0, due: addDays(today, Math.min(days, Math.floor(((i + 1) * days) / Math.max(1, Math.ceil(n / perDay)) / (perDay > 1 ? 1 : 1)) || 1)) })).map((s) => ({ ...s, due: s.due > due ? due : s.due < today ? today : s.due }));
}
// clash warning on a deadline: a deadline on a day that already has `limit` timed events (CR-37)
export const deadlineLoad = (items, date, limit = 4) => { const n = items.filter((i) => i.date === date && i.t != null).length; return n >= limit ? { warn: true, n } : { warn: false, n }; };
