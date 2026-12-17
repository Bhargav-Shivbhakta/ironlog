// Chore reminders before and after the due moment (chores-ten #1, AUT-017 style). Quiet when the chore is done, moved, on hold or not yours.
// Pure: the plan for one day is data ({key, at, ...}); the device or the server's dailyPlan queues it, and `stillNeeded` is asked again at fire time.
import { CFG } from './config.js';
import { statusFor, doneToday, isSnoozed, fmtTime12 } from './rules.js';

export const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };
export const fromMin = (m) => { const x = ((m % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
export const DEFAULT_REMINDERS = Object.freeze({ before: { on: true, minutes: CFG.remind.before.minutes, noTimeAt: CFG.remind.before.noTimeAt, dayBefore: false, dayBeforeAt: '18:00' },
  after: { on: true, minutes: CFG.remind.after.minutes, max: CFG.remind.after.max, eveningAt: CFG.remind.after.eveningAt }, quiet: { ...CFG.remind.quiet } });
export const withDefaults = (s = {}) => ({ before: { ...DEFAULT_REMINDERS.before, ...s.before }, after: { ...DEFAULT_REMINDERS.after, ...s.after }, quiet: { ...DEFAULT_REMINDERS.quiet, ...s.quiet } });

// a chore is still worth a reminder: not done, not moved to later, not on hold, due (or overdue), and yours
export function stillNeeded(c, who, today, sync, hold) {
  if (doneToday(c, today) || isSnoozed(c, today)) return false;
  if (hold && hold(c, today)) return false;
  if ((c.assignedTo || []).indexOf(who) === -1) return false;
  return ['today', 'overdue'].indexOf(statusFor(c, today, sync)) !== -1;
}
// a time inside quiet hours moves to the end of them; past the end of the day it is dropped
function quietShift(min, q) {
  const a = toMin(q.from), b = toMin(q.to); if (a === b) return min;
  const inQuiet = a < b ? min >= a && min < b : min >= a || min < b;
  if (!inQuiet) return min;
  return min >= a && a > b ? null : b;       // late evening: dropped; early morning: moved to the end of quiet hours
}
// the moment a chore is due today: the time Schedule gave it (plannedAt), else its own time, else none
export const dueMoment = (c, today) => (c.plannedAt && c.plannedAt.date === today ? c.plannedAt.start : c.dueTime || null);

// settings: withDefaults(...). Returns today's reminders for `who`, in time order. dayBefore reminders are for chores due tomorrow and are made the evening before.
export function planDay(chores, { who, today, settings, sync, hold, tomorrow, nameOf = (x) => x }) {
  const s = withDefaults(settings), out = [];
  const add = (r) => { if (r.atMin < 0 || r.atMin >= 1440) return; const at = quietShift(r.atMin, s.quiet); if (at != null) { const { atMin, ...rest } = r; out.push({ ...rest, at: fromMin(at) }); } };   // past midnight: dropped
  const open = chores.filter((c) => stillNeeded(c, who, today, sync, hold));
  for (const c of open) {
    const due = dueMoment(c, today), overdueDays = statusFor(c, today, sync) === 'overdue';
    if (s.before.on && !overdueDays) {
      const at = due ? toMin(due) - s.before.minutes : toMin(s.before.noTimeAt);
      add({ key: `chore_${c.id}_${today}_before`, choreId: c.id, kind: 'before', date: today, atMin: Math.max(0, at), title: c.name, body: due ? 'Due at ' + fmtTime12(due) : 'Due today' });
    }
    if (s.after.on && due && !overdueDays) add({ key: `chore_${c.id}_${today}_after1`, choreId: c.id, kind: 'after', n: 1, date: today, atMin: toMin(due) + s.after.minutes, title: c.name, body: 'Still open since ' + fmtTime12(due) });
  }
  if (s.after.on && open.length) {            // one evening line for everything still open (more than one: a count)
    const names = open.map((c) => c.name);
    add({ key: `chores_${who}_${today}_evening`, choreIds: open.map((c) => c.id), kind: 'evening', n: Math.min(2, s.after.max), date: today, atMin: toMin(s.after.eveningAt), title: names.length === 1 ? names[0] : names.length + ' chores still need you', body: names.length === 1 ? 'Still open today' : names.slice(0, 3).join(', ') + (names.length > 3 ? ' and more' : '') });
  }
  if (s.before.on && s.before.dayBefore && tomorrow) {
    for (const c of tomorrow.filter((x) => (x.assignedTo || []).indexOf(who) !== -1)) add({ key: `chore_${c.id}_${tomorrow.date}_daybefore`, choreId: c.id, kind: 'dayBefore', date: today, atMin: toMin(s.before.dayBeforeAt), title: c.name, body: 'Due tomorrow' });
  }
  const cap = Math.max(1, s.after.max);       // no chore gets more than `max` "after" reminders in a day
  const per = {}; return out.sort((a, b) => a.at.localeCompare(b.at) || a.key.localeCompare(b.key)).filter((r) => { if (r.kind === 'before' || r.kind === 'dayBefore') return true; const ids = r.choreId ? [r.choreId] : r.choreIds; return ids.every((id) => (per[id] = (per[id] || 0) + 1) <= cap); });
}
// asked at fire time: which of the day's reminders should really go out now (still open, time reached, not already sent)
export function dueNowReminders(plan, chores, { who, today, nowMin, sync, hold, sent = [] }) {
  const byId = Object.fromEntries(chores.map((c) => [c.id, c]));
  return plan.filter((r) => toMin(r.at) <= nowMin && toMin(r.at) > nowMin - 90 && sent.indexOf(r.key) === -1).filter((r) => (r.choreId ? [r.choreId] : r.choreIds).some((id) => byId[id] && stillNeeded(byId[id], who, today, sync, hold)));
}
