// What each view shows (Today, Upcoming, Week, Pending, All, Done), list and tag filters, saved and built-in smart lists, groups for the Tall size,
// the board and the Eisenhower grid, sections, and search with recent words. Pure: tasks in, task ids or groups out.
import { addDays, daysBetween, weekday } from './dates.js';
import { isBlocked } from './logic.js';

export const VIEWS = { today: 'Today', upcoming: 'Upcoming', week: 'Week', pending: 'Pending', all: 'All', done: 'Done' };
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const open = (t) => !t.done && !t.deleted;
// sorted the way the approved widget shows it: soonest day first, tasks that can start before waiting ones, higher priority, earlier time
export function smart(all) {
  return (a, b) => cmp(a.due || '9999', b.due || '9999') || (isBlocked(a, all) ? 1 : 0) - (isBlocked(b, all) ? 1 : 0) || (b.priority || 0) - (a.priority || 0)
    || cmp(a.dueTime || '99:99', b.dueTime || '99:99') || (a.order || 0) - (b.order || 0) || cmp(a.id, b.id);
}
export function passes(t, f) {
  if (!f) return true;
  if (f.list) return t.listId === f.list;
  if (f.lists) return f.lists.includes(t.listId);     // an area: every list in it (gap 4)
  if (f.tag) return (t.tags || []).includes(f.tag);
  if (f.section) return (t.section || '') === f.section;
  return true;
}
const hidden = (t, today) => !!t.startDate && t.startDate > today;                       // TODO-027: not before its start date
export function todayOpen(all, today, f) {
  return all.filter((t) => open(t) && !hidden(t, today) && passes(t, f) && ((t.due && t.due <= today) || (!t.due && t.startDate === today)))
    .sort((a, b) => ((a.due || today) < today ? 0 : 1) - ((b.due || today) < today ? 0 : 1) || smart(all)(a, b));
}
export const doneToday = (all, today, f) => all.filter((t) => t.done && !t.deleted && passes(t, f) && (t.completedOn === today || (!t.completedOn && t.due === today)));
export function viewTasks(all, view, today, f) {
  const L = all.filter((t) => !t.deleted && passes(t, f)), s = smart(all);
  if (view === 'today') return todayOpen(all, today, f).concat(doneToday(all, today, f));
  if (view === 'upcoming') return L.filter((t) => open(t) && t.due && t.due > today && !hidden(t, today)).sort(s);
  if (view === 'week') return L.filter((t) => open(t) && t.due && t.due <= addDays(today, 6) && !hidden(t, today)).sort(s);
  if (view === 'pending') return L.filter(open).sort(s);
  if (view === 'done') return L.filter((t) => t.done).sort((a, b) => cmp(b.doneAt || '', a.doneAt || ''));
  return L.filter(open).sort(s).concat(L.filter((t) => t.done));
}
// the Tall size groups
export const GROUPS = [['overdue', 'Overdue'], ['today', 'Today'], ['tomorrow', 'Tomorrow'], ['week', 'Later this week'], ['later', 'Later'], ['someday', 'Someday']];
export function groupOf(t, today) {
  if (!t.due) return 'someday';
  const d = daysBetween(today, t.due);
  return d < 0 ? 'overdue' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : d <= 6 ? 'week' : 'later';
}
export function grouped(all, today, f) {
  const o = all.filter((t) => open(t) && !hidden(t, today) && passes(t, f)).sort(smart(all));
  return GROUPS.map(([id, label]) => ({ id, label, tasks: o.filter((t) => groupOf(t, today) === id) })).filter((g) => g.tasks.length);
}
export const upcomingDays = (all, today, f, n = 7) => all.filter((t) => open(t) && t.due && t.due > today && t.due <= addDays(today, n) && !hidden(t, today) && passes(t, f)).sort(smart(all));

// ---- saved filters and smart lists (T-14) ----
// a filter: {list?, tag?, pri? (minimum), due?: 'overdue'|'today'|'week'|'none'|'any', who?: 'me'|'others'|'any', text?, blocked?: bool}
export function matches(t, q, ctx) {
  if (!open(t)) return false;
  if (q.list && t.listId !== q.list) return false;
  if (q.tag && !(t.tags || []).includes(q.tag)) return false;
  if (q.pri && (t.priority || 0) < q.pri) return false;
  if (q.due === 'overdue' && !(t.due && t.due < ctx.today)) return false;
  if (q.due === 'today' && t.due !== ctx.today) return false;
  if (q.due === 'week' && !(t.due && t.due >= ctx.today && t.due <= addDays(ctx.today, 6))) return false;
  if (q.due === 'none' && t.due) return false;
  if (q.who === 'me' && (t.assignees || []).length && !t.assignees.includes(ctx.me)) return false;
  if (q.who === 'others' && !((t.assignees || []).length && !t.assignees.includes(ctx.me))) return false;
  if (q.blocked != null && isBlocked(t, ctx.all) !== q.blocked) return false;
  if (q.text && !String(t.title + ' ' + (t.notes || '')).toLowerCase().includes(String(q.text).toLowerCase())) return false;
  return true;
}
export const BUILTIN = [
  { id: 'overdue', name: 'Overdue', icon: 'alarm-clock', q: { due: 'overdue' } },
  { id: 'high', name: 'High priority', icon: 'flag', q: { pri: 3 } },
  { id: 'nodate', name: 'No date', icon: 'inbox', q: { due: 'none' } },
  { id: 'waiting', name: 'Waiting on others', icon: 'users', q: { who: 'others' } },
  { id: 'thisweek', name: 'This week', icon: 'calendar-days', q: { due: 'week' } },
];
export const runFilter = (all, q, ctx) => all.filter((t) => !t.deleted && matches(t, q, { ...ctx, all })).sort(smart(all));
// Eisenhower: important = priority 2 or 3, urgent = due within two days (or overdue)
export function eisenhower(all, today) {
  const q = { do: [], plan: [], quick: [], later: [] };
  for (const t of all.filter(open)) {
    const imp = (t.priority || 0) >= 2, urg = !!t.due && daysBetween(today, t.due) <= 2;
    q[imp && urg ? 'do' : imp ? 'plan' : urg ? 'quick' : 'later'].push(t);
  }
  return [['do', 'Do now', q.do], ['plan', 'Plan it', q.plan], ['quick', 'Quick or hand over', q.quick], ['later', 'Later', q.later]].map(([id, label, tasks]) => ({ id, label, tasks: tasks.sort(smart(all)) }));
}
// board: columns by list, or by when
export function board(all, today, by = 'when', lists = []) {
  if (by === 'list') return [...lists.map((l) => ({ id: l.id, label: l.name, tasks: all.filter((t) => open(t) && t.listId === l.id).sort(smart(all)) })), { id: '', label: 'No list', tasks: all.filter((t) => open(t) && !t.listId).sort(smart(all)) }].filter((c) => c.tasks.length || c.id);
  return grouped(all, today).map((g) => ({ id: g.id, label: g.label, tasks: g.tasks }));
}
// sections inside a list (T-15): tasks with no section come first
export function sections(all, listId) {
  const L = all.filter((t) => open(t) && (!listId || t.listId === listId)), names = [...new Set(L.map((t) => t.section || ''))];
  return names.sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b))).map((n) => ({ name: n, tasks: L.filter((t) => (t.section || '') === n).sort(smart(all)) }));
}

// ---- search (T-06): words in the title, list, tags and notes; recent words kept ----
export function search(all, q, listName = () => '') {
  const w = String(q || '').toLowerCase().trim().split(/\s+/).filter(Boolean), s = smart(all);
  const R = all.filter((t) => !t.deleted && (!w.length ? !t.done : w.every((x) => (t.title + ' ' + listName(t.listId) + ' ' + (t.tags || []).join(' ') + ' ' + (t.notes || '') + ' ' + (t.subtasks || []).map((z) => z.title).join(' ')).toLowerCase().includes(x)))).sort(s);
  return { open: R.filter((t) => !t.done), done: R.filter((t) => t.done) };
}
export function pushRecent(list, q, max = 6) {
  const w = String(q || '').trim(); if (w.length < 2) return list || [];
  return [w, ...(list || []).filter((x) => x.toLowerCase() !== w.toLowerCase())].slice(0, max);
}
export const counts = (all, today) => ({
  open: all.filter(open).length, today: todayOpen(all, today).length, overdue: all.filter((t) => open(t) && t.due && t.due < today).length,
  doneToday: doneToday(all, today).length, upcoming: all.filter((t) => open(t) && t.due && t.due > today).length, weekday: weekday(today),
});
