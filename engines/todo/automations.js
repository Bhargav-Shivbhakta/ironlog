// The To-Do automations (docs/architecture/17-automations-2.md). Each has a mode the person picks: Do it, Ask me, Off, and one Undo. Rules only; the engine runs them.
//   AUT-010 bill due -> "Pay ..." task          AUT-011 bill task ticked -> bill paid (+ expense)   AUT-012 grocery trip -> one task, items by store   AUT-013 birthdays -> gift and wish tasks
//   AUT-032 running low -> one "Restock" task    AUT-005 tasks done -> task block ticked             AUT-007 block ticked -> its tasks ticked           AUT-017 evening "still needs you"
//   AUT-018 timed tasks show in Schedule/Calendar (display, always on)   AUT-053 "Can't do it" (Ask)   AUT-052 fit tasks into free time (Ask)   DIGEST morning "move overdue" (Ask)
//   REPEAT suggest a repeat after 3 (Ask)   OWNER suggest who to give it to (Ask)   AUT-050 Up next "Later" moves the block too (Do)
import { addDays, daysBetween } from './dates.js';
import { RULES } from './config.js';

export const MODES = ['do', 'ask', 'off'];
export const MODE_LABEL = { do: 'Do it', ask: 'Ask me', off: 'Off', show: 'On' };
export const AUTOMATIONS = {
  'AUT-010': { name: 'A bill is due', does: 'Makes a "Pay" task with a reminder; it ticks itself when the bill is paid.', mode: 'do', app: 'budget', undo: 'Delete the task' },
  'AUT-011': { name: 'Bill task ticked', does: 'Marks the bill paid and logs the expense.', mode: 'ask', app: 'budget', undo: 'Unpay the bill and remove the expense' },
  'AUT-012': { name: 'Grocery trip', does: 'One task with the items left, by store; it ticks itself when the trip is done.', mode: 'do', app: 'grocery', undo: 'Delete the task' },
  'AUT-013': { name: 'Birthdays and occasions', does: 'A gift task a week ahead and a wish task on the day.', mode: 'do', app: 'calendar', undo: 'Delete the tasks' },
  'AUT-032': { name: 'Running low', does: 'One "Restock" task listing what is low.', mode: 'ask', app: 'grocery', undo: 'Delete the task' },
  'AUT-005': { name: 'Tasks done', does: 'Ticks a Schedule block when every task linked to it is done.', mode: 'do', app: 'schedule', undo: 'Untick the block' },
  'AUT-007': { name: 'Block ticked', does: 'Ticks the tasks linked to a block you ticked.', mode: 'do', app: 'schedule', undo: 'Untick the tasks' },
  'AUT-017': { name: 'Evening nudge', does: 'At 20:00, one reminder with what still needs you.', mode: 'do', app: 'todo', undo: null },
  'AUT-018': { name: 'Timed tasks in Schedule', does: 'Tasks with a time or a day show in Schedule and Calendar.', mode: 'show', app: 'schedule', undo: null },
  'AUT-053': { name: "Can't do it", does: 'Three ready choices: next free time, pass it on, skip this time.', mode: 'ask', app: 'todo', undo: 'Back to how it was' },
  'AUT-052': { name: 'Fit tasks into free time', does: 'Suggests a time for each task with an estimate.', mode: 'ask', app: 'schedule', undo: 'Remove the times' },
  'AUT-050': { name: 'Later moves the block too', does: 'Moving a task later in Up next also moves its Schedule block.', mode: 'do', app: 'schedule', undo: 'Back to the old time' },
  DIGEST: { name: 'Morning: move overdue', does: 'At 07:30: "3 are overdue. Move them to today?"', mode: 'ask', app: 'todo', undo: 'Back to the old days' },
  REPEAT: { name: 'Suggest a repeat', does: 'After the same task three times: "Make it repeat?"', mode: 'ask', app: 'todo', undo: 'Remove the repeat' },
  OWNER: { name: 'Suggest who', does: 'Pre-selects the person who usually does this kind of task.', mode: 'ask', app: 'todo', undo: null },
};
export const IDS = Object.keys(AUTOMATIONS);
export const modeOf = (settings, id) => { const m = settings && settings.auto && settings.auto[id], d = AUTOMATIONS[id].mode; if (d === 'show') return 'show'; return MODES.includes(m) ? m : d; };
// tasks an automation already made today (the cap is 3 new tasks a day across all rules)
export const madeToday = (all, today) => all.filter((t) => !t.deleted && t.from && t.addedOn === today).length;
export const room = (all, today) => Math.max(0, RULES.autoCapPerDay - madeToday(all, today));
const base = (over) => ({ listId: null, assignees: [], due: null, dueTime: null, startDate: null, repeat: null, priority: 0, tags: [], est: null, dependsOn: [], subtasks: [], blockRefs: [], link: '', notes: '', done: false, doneAt: null, completedOn: null, doneBy: null, givenBy: null, order: Date.now(), ...over });
const has = (all, app, ref) => all.some((t) => !t.deleted && t.from && t.from.app === app && t.from.ref === ref);
const money = (n) => (Number.isFinite(n) ? ' ' + (Math.round(n * 100) / 100).toString() : '');

// AUT-010: bill {id, name, amount, due, paid} -> a task when due within `ahead` days
export function billTask(bill, all, today, { ahead = 3, at = '09:00' } = {}) {
  if (!bill || bill.paid || !bill.due || has(all, 'budget', bill.id)) return null; const d = daysBetween(today, bill.due); if (d > ahead) return null;
  const due = bill.due < today ? today : bill.due;
  return { text: 'Pay ' + bill.name + (Number.isFinite(bill.amount) ? ' (' + money(bill.amount).trim() + ')' : ''), task: base({ title: 'Pay ' + bill.name, due, dueTime: at, priority: d <= 0 ? 2 : 1, notes: Number.isFinite(bill.amount) ? 'Amount:' + money(bill.amount) : '', from: { app: 'budget', ref: bill.id, amount: Number.isFinite(bill.amount) ? bill.amount : null }, addedOn: today }) };
}
// AUT-012: trip {week, date, lines: [{name, store}]} -> one task with a step per item, sections by store
export function tripTask(trip, all, today) {
  const lines = (trip && trip.lines) || []; if (!lines.length || has(all, 'grocery', 'trip:' + trip.week)) return null;
  const stores = [...new Set(lines.map((l) => l.store || 'Anywhere'))].sort();
  const subtasks = stores.flatMap((s) => lines.filter((l) => (l.store || 'Anywhere') === s).map((l, i) => ({ id: 'g' + s.length + i + l.name.length, title: l.name + (stores.length > 1 ? ' · ' + s : ''), done: false })));
  return { text: 'Grocery trip: ' + lines.length + ' item' + (lines.length === 1 ? '' : 's') + ' left', task: base({ title: 'Grocery trip', due: trip.date || today, dueTime: null, est: 45, subtasks, section: 'Shopping', notes: stores.length > 1 ? 'Stores: ' + stores.join(', ') : '', from: { app: 'grocery', ref: 'trip:' + trip.week }, addedOn: today }) };
}
// AUT-013: occasion {id, name, date, circle} -> [gift task (close circle, 7 days ahead), wish task on the day]
export function occasionTasks(o, all, today, { gift = 7 } = {}) {
  const out = [], d = daysBetween(today, o.date); if (d < 0) return out;
  if (o.circle === 'close' && d <= gift && !has(all, 'calendar', 'gift:' + o.id)) out.push({ text: 'Gift for ' + o.name, task: base({ title: 'Gift for ' + o.name, due: addDays(o.date, -1) < today ? today : addDays(o.date, -1), priority: 1, from: { app: 'calendar', ref: 'gift:' + o.id }, addedOn: today }) });
  if (d <= 1 && !has(all, 'calendar', 'wish:' + o.id)) out.push({ text: 'Wish ' + o.name, task: base({ title: 'Wish ' + o.name + ' a happy ' + (o.kind || 'day'), due: o.date, dueTime: '09:00', from: { app: 'calendar', ref: 'wish:' + o.id }, addedOn: today }) });
  return out;
}
// AUT-032: names that are low -> one Restock task (or the names to add to the open one)
export function restockTask(names, all, today) {
  const list = [...new Set((names || []).map((n) => String(n).trim()).filter(Boolean))]; if (!list.length) return null;
  const open = all.find((t) => !t.deleted && !t.done && t.from && t.from.app === 'pantry'), have = open ? new Set((open.subtasks || []).map((s) => s.title.toLowerCase())) : new Set();
  const fresh = list.filter((n) => !have.has(n.toLowerCase())); if (!fresh.length) return null;
  const steps = fresh.map((n, i) => ({ id: 'r' + i + n.length, title: n, done: false }));
  if (open) return { text: 'Restock: ' + fresh.join(', '), update: { id: open.id, subtasks: [...(open.subtasks || []), ...steps] } };
  return { text: 'Restock: ' + list.join(', '), task: base({ title: 'Restock', due: today, subtasks: steps, from: { app: 'pantry', ref: 'low' }, addedOn: today }) };
}
// AUT-005: after a task is ticked, the blocks (by blockId + date) whose linked tasks are all done
export function blocksToTick(task, all, date) {
  return (task.blockRefs || []).filter((b) => b.blockId).filter((b) => { const linked = all.filter((t) => !t.deleted && (t.blockRefs || []).some((x) => x.blockId === b.blockId && (t.due || date) === (task.due || date))); return linked.length && linked.every((t) => t.done); }).map((b) => ({ blockId: b.blockId, date }));
}
// AUT-007: tasks to tick for a ticked block
export const tasksForBlock = (all, blockId, date) => all.filter((t) => !t.deleted && !t.done && (t.blockRefs || []).some((b) => b.blockId === blockId) && (!t.due || t.due <= date));
// AUT-017: what still needs you tonight
export function needsYou(all, today, { bills = [] } = {}) {
  const late = all.filter((t) => !t.done && !t.deleted && t.due && t.due < today), now = all.filter((t) => !t.done && !t.deleted && t.due === today), ob = bills.filter((b) => !b.paid && b.due && b.due < today);
  const n = late.length + now.length + ob.length; if (!n) return null;
  const parts = []; if (ob.length) parts.push(ob.length + (ob.length === 1 ? ' bill is' : ' bills are') + ' overdue'); if (now.length || late.length) parts.push((now.length + late.length) + ((now.length + late.length) === 1 ? ' task' : ' tasks') + ' still open');
  return { count: n, text: parts.join(', '), tasks: [...late, ...now].map((t) => t.id), bills: ob.map((b) => b.id) };
}
// AUT-018: the tasks Schedule and Calendar show (no copy): a task with a time is a block, a task with a day only is a dated item
export function agendaItems(all, day) {
  return all.filter((t) => !t.deleted && !t.done && t.due === day).map((t) => ({ id: t.id, title: t.title, time: t.dueTime || null, minutes: t.est || null, app: 'todo', priority: t.priority || 0 })).sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
}
