// One delivery interface, three backends. A channel is { id, available(), send(msg), schedule(msg), cancel(id) } (all may be async).
//   msg = { id, fireAt, title, body, priority, urgent, bundle, items, actions:[{id,label}], link, tag }
// local = the native iOS plugin HHReminders (works offline; obeys Silent and Focus)   push = our functions/ server (FCM + web push)   memory = tests and the dev page
import { snoozeLabel, LABEL } from './tone.js';
import { toZone } from '../time/civil.js';

export const withLabels = (msg) => ({ ...msg, actions: msg.actions.map((a) => ({ id: a, label: a === 'snooze' ? snoozeLabel(msg.snoozeMin) : LABEL[a] })) });
// an ISO 8601 instant in UTC for the native plugin, built with the Time engine (no toISOString: core/structure.test.js)
const iso = (ms) => { const t = toZone(ms, 'UTC'); return `${t.date}T${t.time}:${String(t.second).padStart(2, '0')}.${String(Math.floor(ms) % 1000 + 1000).slice(1)}Z`; };

// plugin = the Capacitor plugin object (Capacitor.Plugins.HHReminders): { schedule({id,title,body,at}), cancel({id}) }
export function localChannel(plugin, { isNative = () => !!plugin } = {}) {
  const put = (m) => plugin.schedule({ id: m.id, title: m.title, body: m.body, at: iso(Math.max(m.fireAt, Date.now() + 1000)), actions: m.actions.map((a) => a.id), category: m.bundle ? 'bundle' : 'notice', urgent: m.urgent });
  return { id: 'local', available: () => isNative(), send: (m) => put(withLabels(m)), schedule: (m) => put(withLabels(m)), cancel: (id) => plugin.cancel({ id }) };
}
// write = (path, record) -> Promise, a Firestore set under the signed-in person. The record is exactly what functions/push/reminders.js reads.
export function pushChannel(write, { uid, tz, door = 'today', online = () => true } = {}) {
  const rec = (m) => { const w = withLabels(m); return { id: w.id, door, link: w.link || '#today', sourceKind: 'notify', sourceId: w.tag, fireAt: w.fireAt, title: w.title, body: w.body, state: 'pending', urgent: w.urgent, actions: w.actions, tz, data: { items: w.items, bundle: w.bundle } }; };
  const path = (id) => `users/${uid}/reminders/${id}`;
  return { id: 'push', available: () => !!uid && online(), send: (m) => write(path(m.id), rec(m)), schedule: (m) => write(path(m.id), rec(m)), cancel: (id) => write(path(id), { state: 'cancelled' }) };
}
export function memoryChannel(id = 'memory', available = true) {
  const log = [], ch = { id, log, on: available, available: () => ch.on, send: (m) => { log.push({ op: 'send', m }); }, schedule: (m) => { log.push({ op: 'schedule', m }); }, cancel: (x) => { log.push({ op: 'cancel', id: x }); } };
  return ch;
}
// the first channel that is available; the others stay quiet so one notice never rings twice on one device
export function createDelivery(channels) {
  const pick = () => channels.find((c) => c.available()) || null;
  return { pick, send: async (m) => { const c = pick(); if (c) await c.send(m); return c ? c.id : null; }, schedule: async (m) => { const c = pick(); if (c) await c.schedule(m); return c ? c.id : null; }, cancel: async (id, via) => { const c = (via && channels.find((x) => x.id === via)) || pick(); if (c) await c.cancel(id); } };
}
