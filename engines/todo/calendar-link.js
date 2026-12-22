// "Add to calendar": a task with a day becomes an event in the Calendar app, built by Calendar's own model. When a connected calendar
// (Google, Outlook, iCloud) has sending switched on, the event is marked for it, and Calendar's sync sends it on. One event per task.
import { build } from '../calendar/model.js';

// the connected account that takes new events: one with sending on, preferring "put my new events there too"
export const target = (accounts) => { const all = Object.values(accounts || {}).filter((a) => a.writeBack && a.calendarIds && a.calendarIds[0]); return all.find((a) => a.sendNew) || all[0] || null; };
export function eventFor(task, { me = null, tz = null, out = null } = {}) {
  const r = build({ title: task.title, date: task.due, startTime: task.dueTime || undefined, allDay: !task.dueTime, minutes: task.est || 30, notes: task.notes || '', alerts: [] }, { me, tz });
  if (r.error) return r;
  return { ok: true, value: { ...r.value, from: { app: 'todo', ref: task.id }, ...(out ? { pushTo: out.calendarIds[0] } : {}) } };
}
export async function addToCalendar({ engine, store, id }) {
  const task = engine.byId(id); if (!task) return { error: 'This task is gone.' };
  if (!task.due) return { error: 'Give the task a day first.' };
  const have = await store.query('events', [['from.ref', '==', id]]).catch(() => []);
  if (have.some((e) => !e.deleted)) return { error: 'Already on your calendar.' };
  const settings = await store.get({ kind: 'settings', id: 'calendar' }).catch(() => null), out = target(settings && settings.accounts);
  const { me, tz } = engine.ctx(), r = eventFor(task, { me, tz, out }); if (!r.ok) return { error: r.message };
  const ref = await store.create('events', r.value);
  return { msg: out ? 'Added to your calendar. ' + (out.label || 'Your other calendar') + ' gets it at the next sync.' : 'Added to your calendar', undo: async () => { await store.softDelete(ref); } };
}
