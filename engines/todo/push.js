// Reminders with the app closed: To-Do's plan (reminders.js) written through the Notifications engine's push channel, as the records the
// server reads and sends (users/{uid}/reminders/{id}, functions/push/reminders.js). One record per task and kind; a moved task rewrites it,
// a finished or deleted task cancels it, and one the server has already sent for the same moment is left alone.
import { pushChannel } from '../notify/channels.js';
import { zonedToEpoch } from '../time/civil.js';

export const recordId = (r) => 'todo-' + String(r.id).replace(/[^\w-]+/g, '-');
const toMs = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : Number(v) || 0);

// ring now (a place was reached): one record due at once, so the server alerts this person's devices even with the tab in the background
export async function ringNow({ store, uid, tz, taskId, title, body, at }) {
  const channel = pushChannel((path, rec) => { const { id, ...b } = rec; return store.create('reminders', { ...b, actions: ['done'], sourceKind: 'task', sourceId: taskId }, { id: path.slice(path.lastIndexOf('/') + 1) }); }, { uid, tz, door: 'todo' });
  await channel.send({ id: 'todo-place-' + taskId.replace(/[^\w-]+/g, '-') + '-' + at, fireAt: at, title, body, urgent: false, actions: [], link: '#todo', tag: 'place', items: 1, bundle: false });
}
// want = plan() rows, message(row) = reminders.message(); -> {scheduled, cancelled, kept}
export async function syncPush({ store, uid, tz, want, message, snoozeMin = 60 }) {
  const have = new Map((await store.query('reminders', [['door', '==', 'todo']]).catch(() => [])).map((r) => [r.id, r]));
  const out = { scheduled: 0, cancelled: 0, kept: 0 };
  // the server takes button names as plain words and `sourceKind`/`sourceId` for the button's target
  let row = null;
  const write = async (path, rec) => {
    const id = path.slice(path.lastIndexOf('/') + 1);
    if (rec.state === 'cancelled') return store.update({ kind: 'reminders', id }, { state: 'cancelled' });
    const { id: _, ...body } = rec, full = { ...body, actions: (rec.actions || []).map((a) => a.id || a), sourceKind: row.taskId ? 'task' : 'todo', sourceId: row.taskId || row.kind, snoozeMin };
    return have.has(id) ? store.update({ kind: 'reminders', id }, full) : store.create('reminders', full, { id });
  };
  const channel = pushChannel(write, { uid, tz, door: 'todo' }), wanted = new Set();
  for (const r of want) {
    const id = recordId(r), m = message(r), fireAt = zonedToEpoch(r.date, r.time, r.tz || tz), old = have.get(id); wanted.add(id);
    if (old && old.state !== 'cancelled' && toMs(old.fireAt) === fireAt && old.title === m.title && old.body === m.body) { out.kept++; continue; }
    row = r;
    await channel.schedule({ id, fireAt, title: m.title, body: m.body, urgent: !!m.urgent, actions: m.actions && m.actions.length ? ['done', 'snooze'] : [], link: '#todo', tag: r.id, snoozeMin, items: 1, bundle: false }); out.scheduled++;
  }
  for (const [id, r] of have) if (!wanted.has(id) && r.state === 'pending') { await channel.cancel(id); out.cancelled++; }
  return out;
}
