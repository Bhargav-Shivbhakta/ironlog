// Reminders that ring with the app closed (T-03, AUT-060/062). This file decides WHAT should ring and WHEN; the server queue sends it
// (push adapter contract: features/todo/README.md "Server contract"). Times are local wall clock ({date, time}) plus the person's zone, so the server
// converts with the same rules as the Time engine (a reminder at 18:00 stays at 18:00 across a clock change).
import { addDays, toMin, fromMin } from './dates.js';

export const DEFAULTS = { on: false, lead: { 0: 10, 1: 10, 2: 15, 3: 30 }, overdueAfter: 30, quiet: { on: true, from: '22:00', to: '07:00', urgent: true }, digest: { on: true, at: '07:30' }, showTitle: false, snooze: 60, days: 7 };
export const cfg = (s) => ({ ...DEFAULTS, ...(s || {}), lead: { ...DEFAULTS.lead, ...((s && s.lead) || {}) }, quiet: { ...DEFAULTS.quiet, ...((s && s.quiet) || {}) }, digest: { ...DEFAULTS.digest, ...((s && s.digest) || {}) } });
export const leadFor = (t, s) => (Number.isFinite(t.remindMinutes) && t.remindMinutes >= 0 ? t.remindMinutes : cfg(s).lead[t.priority || 0]);
// minutes -> {date, time}, minutes counted from the start of `date` (may be negative or past midnight)
const at = (date, min) => { const d = Math.floor(min / 1440); return { date: addDays(date, d), time: fromMin(min - d * 1440) }; };
export function inQuiet(time, quiet) {
  if (!quiet || !quiet.on) return false; const m = toMin(time), a = toMin(quiet.from), b = toMin(quiet.to);
  return a <= b ? m >= a && m < b : m >= a || m < b;
}
// a reminder that would ring in quiet hours waits until they end (urgent ones may ring when the person allows it)
export function afterQuiet(fire, quiet, priority) {
  if (!inQuiet(fire.time, quiet) || (quiet.urgent && priority >= 3)) return fire;
  const m = toMin(fire.time), b = toMin(quiet.to), a = toMin(quiet.from);
  return m >= a && a > b ? { date: addDays(fire.date, 1), time: quiet.to } : { date: fire.date, time: quiet.to };
}
const key = (id, kind) => 'task:' + id + ':' + kind;
export const NAG = [15, 30, 60], NAG_MAX = 8;     // "keep reminding" every 15, 30 or 60 minutes after the due time
// the reminders that should exist, for open tasks with a time, from now to `days` ahead
export function plan(tasks, { today, nowMin }, settings, tz) {
  const s = cfg(settings); if (!s.on) return [];
  const out = [], last = addDays(today, s.days), nowAbs = (d) => (d === today ? 0 : 0);
  void nowAbs;
  for (const t of tasks) {
    if (t.done || t.deleted || !t.due || !t.dueTime || t.due > last) continue;
    if (t.snoozedUntil && t.snoozedUntil.date >= today) { out.push(make(t, 'snoozed', { date: t.snoozedUntil.date, time: t.snoozedUntil.time }, tz)); continue; }
    const lead = leadFor(t, s), due = toMin(t.dueTime);
    const fire = afterQuiet(at(t.due, due - lead), s.quiet, t.priority || 0), late = afterQuiet(at(t.due, due + s.overdueAfter), s.quiet, t.priority || 0);
    for (const [kind, f] of [['due', fire], ['overdue', late]]) { if (f.date < today || (f.date === today && toMin(f.time) < nowMin)) continue; out.push(make(t, kind, f, tz)); }
    // "keep reminding" (gap 10, 2026-12-23): after the due time, again every `nag` minutes until it is done, at most NAG_MAX times, and never in quiet hours
    if (NAG.includes(t.nag)) for (let k = 1; k <= NAG_MAX; k++) { const m = due + k * t.nag; if (m >= 1440) break; const f = at(t.due, m); if (inQuiet(f.time, s.quiet) && !(s.quiet.urgent && (t.priority || 0) >= 3)) break;
      if (f.date < today || (f.date === today && toMin(f.time) < nowMin)) continue; out.push(make(t, 'nag' + k, f, tz)); }
  }
  if (s.digest.on) for (let i = 0; i < 2; i++) { const d = addDays(today, i); if (i === 0 && toMin(s.digest.at) <= nowMin) continue; out.push({ id: 'digest:' + d, kind: 'digest', date: d, time: s.digest.at, tz, taskId: null, ref: null, priority: 1 }); }
  return out.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
}
const make = (t, kind, f, tz) => ({ id: key(t.id, kind), kind, date: f.date, time: f.time, tz, taskId: t.id, ref: { kind: 'tasks', id: t.id }, priority: t.priority || 0 });
// what to send and what to take back, given what the server already holds
export function reconcile(existing, wanted) {
  const have = new Map(existing.map((r) => [r.id, r])), want = new Map(wanted.map((r) => [r.id, r]));
  const same = (a, b) => a.date === b.date && a.time === b.time;
  return { schedule: wanted.filter((r) => !have.has(r.id) || !same(have.get(r.id), r)), cancel: existing.filter((r) => !want.has(r.id)).map((r) => r.id) };
}
// the message on the lock screen. The title is hidden unless the person turned that on (a task title can hold a medical or money word).
export function message(r, task, settings, count = 0) {
  const s = cfg(settings), actions = [{ id: 'done', label: 'Done' }, { id: 'snooze', label: 'Snooze 1 hour' }];
  if (r.kind === 'digest') return { title: 'Today', body: count ? count + (count === 1 ? ' task today' : ' tasks today') : 'Your day is clear', tag: r.id, data: { kind: 'digest' }, actions: [] };
  if (r.kind === 'nudge') return { title: 'Still open today', body: 'Some tasks for today are not done yet', tag: r.id, data: { kind: r.kind }, actions: [] };
  const shown = s.showTitle && task ? task.title : null;
  const nag = /^nag\d+$/.test(r.kind), body = r.kind === 'overdue' ? (shown ? shown + ' is overdue' : 'A task is overdue') : nag ? (shown ? shown + ' is still not done' : 'A task is still not done') : (shown ? shown : 'A task is due soon');
  return { title: r.kind === 'overdue' ? 'Overdue' : nag ? 'Still to do' : 'Due soon', body, tag: r.id, data: { kind: r.kind, ref: r.ref }, actions, urgent: (task && task.priority) >= 3 };
}
// a button on the notification: done or snooze (the engine applies it)
export function snoozeTo({ today, nowMin }, minutes) { const x = at(today, nowMin + minutes); return x; }
