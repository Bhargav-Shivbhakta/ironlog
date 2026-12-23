// The chore state changes of apps/chores.html as pure functions: they take plain objects and return new ones (nothing is mutated, nothing is saved).
// completeChore, undoCompletion, snoozeChore, unsnoozeChore, confirmIssue, recalcLastCompleted, validateChoreInput, validateBackup.
import { addDays } from '../time/civil.js';
import { fmtShort } from './rules.js';

export const sameChore = (h, c) => (h.choreId ? h.choreId === c.id : h.task === c.name);

// o: {today, who, id, date?, doneBy?: [names], rating?, note?, confirmDuplicate?, nextAssignee?}
// -> {error, message} | {confirm: 'duplicate', message} | {chore, entry, history}. entry.before is what Undo puts back (the old chore.undo).
export function completeChore(chore, history, o) {
  const today = o.today, date = o.date || today;
  if (date > today) return { error: 'future', message: 'That date is in the future' };
  if (date === today && chore.lastCompleted === today) return { error: 'already', message: '"' + chore.name + '" is already marked done today' };
  if (date !== today && !o.confirmDuplicate && history.some((h) => !h.kind && h.date === date && sameChore(h, chore))) return { confirm: 'duplicate', message: '"' + chore.name + '" is already logged on ' + fmtShort(date) + '. Log it again?' };
  const doers = o.doneBy && o.doneBy.length ? o.doneBy.slice() : [o.who];
  const before = { lastCompleted: chore.lastCompleted || null, snoozedUntil: chore.snoozedUntil || null, assignedTo: (chore.assignedTo || []).slice(), rotationIndex: chore.rotationIndex || 0, passedBy: chore.passedBy || null, date };
  const entry = { id: o.id, choreId: chore.id, date, task: chore.name, by: doers.join(' & '), doers, rating: o.rating || null, notes: o.note || null, recordedBy: o.who, before };
  const c = { ...chore };
  if (!c.lastCompleted || date > c.lastCompleted) c.lastCompleted = date;
  c.snoozedUntil = null; c.passedBy = null;
  if (c.rotationEnabled && c.rotationMembers && c.rotationMembers.length > 1) {
    const cur = Math.max(0, c.rotationMembers.indexOf(c.assignedTo[0]));
    c.rotationIndex = (cur + 1) % c.rotationMembers.length;
    c.assignedTo = [c.rotationMembers[c.rotationIndex]];
    if (o.nextAssignee && c.rotationMembers.indexOf(o.nextAssignee) !== -1) { c.rotationIndex = c.rotationMembers.indexOf(o.nextAssignee); c.assignedTo = [o.nextAssignee]; }   // fair rotation chose
  }
  const h = [entry, ...history].sort((a, b) => b.date.localeCompare(a.date));
  return { chore: c, entry, history: h };
}
export function undoCompletion(chore, history, entry) {
  const u = entry.before, c = { ...chore };
  c.lastCompleted = u.lastCompleted || null; c.snoozedUntil = u.snoozedUntil || null; c.assignedTo = u.assignedTo.slice(); c.rotationIndex = u.rotationIndex; c.passedBy = u.passedBy || null;
  return { chore: c, history: history.filter((h) => h.id !== entry.id) };
}
export const snoozeChore = (chore, days, today) => ({ ...chore, snoozedUntil: addDays(today, days) });
// pick-a-date version (the widget's "Pick a date"): only a day after today
export function snoozeToDate(chore, date, today) {
  if (!date) return { error: 'empty', message: 'Pick a date first' };
  if (date <= today) return { error: 'past', message: 'Pick a day after today' };
  return { chore: { ...chore, snoozedUntil: date } };
}
export const unsnoozeChore = (chore) => ({ ...chore, snoozedUntil: null });

// o: {reason, assignee?, who, today, id, days? (default 1: back tomorrow)} -> {error, message} | {chore, event}
export function confirmIssue(chore, o) {
  if (o.reason === 'Passing to someone else' && !o.assignee) return { error: 'who', message: 'Choose who should take this chore' };
  const c = { ...chore }, today = o.today;
  c.lastIssue = { reason: o.reason, date: today, reportedBy: o.who };
  if (o.assignee) {
    c.assignedTo = [o.assignee];
    c.passedBy = { by: o.who, date: today, reason: o.reason };
    c.snoozedUntil = null;
    if (c.rotationEnabled && c.rotationMembers) {
      c.rotationMembers = c.rotationMembers.slice();
      if (c.rotationMembers.indexOf(o.assignee) === -1) c.rotationMembers.push(o.assignee);
      c.rotationIndex = c.rotationMembers.indexOf(o.assignee);
    }
  } else c.snoozedUntil = addDays(today, o.days || 1);
  const event = { id: o.id, kind: o.assignee ? 'reassigned' : 'issue', choreId: c.id, date: today, task: c.name, by: o.who, to: o.assignee || null, reason: o.reason };
  return { chore: c, event, message: o.assignee ? 'Handed to ' + o.assignee : 'Noted. It comes back tomorrow.' };
}
// "I'll do it instead": the chore moves to who, and says who it came from
export const takeOver = (chore, who, today) => ({ ...chore, passedBy: { by: (chore.assignedTo || [])[0] || null, date: today, reason: 'Took over' }, assignedTo: [who], snoozedUntil: null });
// the partner says no to a pass: it goes back to the person who passed it
export const declinePass = (chore) => (chore.passedBy && chore.passedBy.by ? { ...chore, assignedTo: [chore.passedBy.by], passedBy: null } : chore);

// A chore's due date comes from its latest completion: after a record is deleted or moved, put lastCompleted right.
export function recalcLastCompleted(chore, history) {
  const dates = history.filter((x) => !x.kind && sameChore(x, chore)).map((x) => x.date).sort();
  return { ...chore, lastCompleted: dates.length ? dates[dates.length - 1] : null };
}

// v: {name, assigned: [], freqType, n, days: [], syncProfile, syncBlocks: []}
export function validateChoreInput(v, chores, excludeId) {
  if (!v.name) return { field: 'name', msg: 'Give the chore a name.' };
  if (chores.some((c) => c.id !== excludeId && (c.name || '').trim().toLowerCase() === v.name.toLowerCase())) return { field: 'name', msg: 'A chore called "' + v.name + '" already exists. Pick a different name.' };
  if (!v.assigned.length) return { field: 'assign', msg: 'Pick at least one person for this chore.' };
  if (v.freqType === 'everyNDays') { const n = Number(v.n); if (!Number.isInteger(n) || n < 1 || n > 365) return { field: 'n', msg: '"Every N days" needs a whole number from 1 to 365.' }; }
  if (v.freqType === 'specificDays' && !v.days.length) return { field: 'days', msg: 'Pick at least one weekday.' };
  if (v.syncProfile && !v.syncBlocks.length) return { field: 'sync', msg: 'Tick at least one Schedule block, or set the link back to "Not linked".' };
  return null;
}
export function validateBackup(data) {
  if (!data || typeof data !== 'object') return 'it is not a chores backup file.';
  if (!Array.isArray(data.chores) || !Array.isArray(data.history)) return 'it has no chores and history lists.';
  const freqs = ['daily', 'everyNDays', 'specificDays', 'asNeeded'];
  for (let i = 0; i < data.chores.length; i++) { const c = data.chores[i]; if (!c || typeof c.id !== 'string' || typeof c.name !== 'string' || freqs.indexOf(c.freqType) === -1 || !Array.isArray(c.assignedTo)) return 'chore #' + (i + 1) + ' is missing a name, an id, a valid frequency or who it is assigned to.'; }
  for (let i = 0; i < data.history.length; i++) { const h = data.history[i]; if (!h || typeof h.date !== 'string' || typeof h.task !== 'string') return 'history entry #' + (i + 1) + ' is missing a date or a chore name.'; }
  return null;
}
