// The morning card ("6 today. 3 are overdue. Move them to today?"), "Can't do it" choices (AUT-053), "Too much for today" (T-20), the evening
// "2 left. Move to tomorrow?" card, and the Sunday recap. Pure: they propose; the engine applies one choice and keeps one Undo.
import { addDays, daysBetween, weekday, isWeekend, toMin, fromMin } from './dates.js';
import { smart } from './views.js';

const open = (t) => !t.done && !t.deleted;
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
export const overdueOf = (all, today) => all.filter((t) => open(t) && t.due && t.due < today);
export const todayOf = (all, today) => all.filter((t) => open(t) && t.due === today);

// the morning card. null when nothing is overdue and nothing is due
export function morning(all, today, { skipped = null } = {}) {
  const over = overdueOf(all, today), due = todayOf(all, today);
  if (!over.length && !due.length) return null;
  if (skipped === today) return null;
  const total = over.length + due.length;
  const text = over.length ? `${total} today. ${plural(over.length, 'is', 'are')} overdue. Move ${over.length === 1 ? 'it' : 'them'} to today?` : `${plural(total, 'task', 'tasks')} today.`;
  return { date: today, text, total, overdue: over.map((t) => t.id), due: due.map((t) => t.id), choices: over.length ? ['today', 'spread', 'pick'] : [] };
}
// "spread": the most important first, at most `perDay` a day, weekdays only unless the task is on a weekend already; today first
export function spread(overdue, all, today, { perDay = 3, days = 5, weekdaysOnly = true } = {}) {
  const order = overdue.slice().sort((a, b) => (b.priority || 0) - (a.priority || 0) || (a.due < b.due ? -1 : 1) || smart(all)(a, b));
  const load = {}; for (const t of all.filter(open)) if (t.due) load[t.due] = (load[t.due] || 0) + 1;
  const out = []; let d = today;
  const days_ = []; for (let i = 0; days_.length < days && i < 21; i++) { const x = addDays(today, i); if (!weekdaysOnly || !isWeekend(x) || i === 0) days_.push(x); }
  for (const t of order) {
    const day = days_.find((x) => (load[x] || 0) < perDay + (x === today ? 0 : 0)) || days_[days_.length - 1];
    out.push({ id: t.id, due: day }); load[day] = (load[day] || 0) + 1;
  }
  return out;
}
// "Can't do it": three ready choices, best first (AUT-053). ctx: {today, nowMin, freeSlots: [{date, start, end}] , partner: {id, name} | null}
export function cantDo(t, ctx) {
  const need = Math.max(15, t.est || 15), out = [];
  const slot = (ctx.freeSlots || []).find((s) => (s.date > ctx.today || toMin(s.start) >= ctx.nowMin) && toMin(s.end) - Math.max(toMin(s.start), s.date === ctx.today ? ctx.nowMin : 0) >= need);
  if (slot) { const at = s => fromMin(Math.max(toMin(slot.start), slot.date === ctx.today ? ctx.nowMin : 0)); out.push({ id: 'slot', label: slot.date === ctx.today ? 'Later today at ' + at() : 'Next free time: ' + slot.date + ' ' + at(), patch: { due: slot.date, dueTime: at() } }); }
  else out.push({ id: 'tomorrow', label: 'Tomorrow', patch: { due: addDays(ctx.today, 1) } });
  if (ctx.partner) out.push({ id: 'pass', label: 'Ask ' + ctx.partner.name + ' to take it', patch: { assignees: [ctx.partner.id], givenBy: ctx.me || null }, request: true });
  out.push({ id: 'skip', label: 'Skip this time', patch: t.repeat ? { skipOnce: true } : { due: null }, skip: !!t.repeat });
  return out.slice(0, 3);
}
// "Too much for today": minutes planned (estimates, 15 when none) against the free minutes; the tasks it would move, lowest priority and latest first
export function tooMuch(all, today, freeMin, { defaultMin = 15 } = {}) {
  if (!(freeMin >= 0)) return null;
  const list = todayOf(all, today), planned = list.reduce((s, t) => s + (t.est || defaultMin), 0);
  if (planned <= freeMin) return null;
  const move = []; let left = planned;
  for (const t of list.slice().sort((a, b) => (a.priority || 0) - (b.priority || 0) || (b.dueTime || '') .localeCompare(a.dueTime || '') || (b.order || 0) - (a.order || 0))) {
    if (left <= freeMin || (t.priority || 0) >= 3 || t.dueTime) continue; move.push(t.id); left -= t.est || defaultMin; if (move.length >= 2) break;
  }
  if (!move.length) return null;
  return { planned, freeMin, over: planned - freeMin, move, text: 'Too much for today. Move ' + (move.length === 1 ? 'one' : 'two') + '?' };
}
// fit timed estimates into free slots (T-20): returns [{id, date, time}] for tasks with an estimate and no time
export function fit(all, today, slots, nowMin) {
  const out = [], cur = slots.map((s) => ({ ...s, a: Math.max(toMin(s.start), s.date === today ? nowMin : 0), b: toMin(s.end) }));
  for (const t of todayOf(all, today).filter((x) => !x.dueTime && x.est).sort(smart(all))) {
    const s = cur.find((x) => x.date === today && x.b - x.a >= t.est); if (!s) continue;
    out.push({ id: t.id, date: today, time: fromMin(s.a) }); s.a += t.est;
  }
  return out;
}
// the 20:00 card
export function evening(all, today, nowMin, { from = 20 * 60 } = {}) {
  if (nowMin < from) return null;
  const left = todayOf(all, today); if (!left.length) return null;
  return { text: `${plural(left.length, 'task', 'tasks')} left. Move to tomorrow?`, ids: left.map((t) => t.id), to: addDays(today, 1) };
}
// Sunday recap (T-32): finished this week against last week; no points
export function recap(all, today) {
  const wd = weekday(today), start = addDays(today, -((wd + 6) % 7)), prev = addDays(start, -7);
  const done = all.filter((t) => t.done && !t.deleted && t.completedOn), a = done.filter((t) => t.completedOn >= start && t.completedOn <= today).length, b = done.filter((t) => t.completedOn >= prev && t.completedOn < start).length;
  const text = a === 0 ? 'A quiet week. Nothing is due that cannot wait.' : a > b ? `${plural(a, 'task', 'tasks')} done this week, ${a - b} more than last week.` : a === b ? `${plural(a, 'task', 'tasks')} done this week, the same as last week.` : `${plural(a, 'task', 'tasks')} done this week, ${b - a} fewer than last week.`;
  return { done: a, last: b, text, overdue: overdueOf(all, today).length };
}
export { daysBetween };
