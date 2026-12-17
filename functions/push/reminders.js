'use strict';
// Reminders (docs/architecture/08-server.md 8.3): one queued task per reminder, not a minute-by-minute scan.
//   onReminderWritten -> enqueue a Cloud Task named from (uid, id, fireAt) | sendReminder (task handler) -> re-read, quiet hours, FCM per token, mark sent, queue the next repeat.
// Cloud Tasks can schedule at most 30 days ahead: a further reminder gets a wake-up task at 29 days.
// Delivery: tokens whose `doors` include the reminder's door, else Today's, else any; ONE message per token so a shared browser subscription never rings twice.
// Status: built, not tested live. Needs the Cloud Tasks queue functions deployed (index.js) and FCM switched on (push/fcm.js).
const { sha256 } = require('../lib/crypto');
const store = require('../lib/store');
const fcm = require('./fcm');
const quiet = require('./quiet');

const DAY = 86400e3; const MAX_AHEAD = 30 * DAY; const WAKE_AT = 29 * DAY; const SHARDS = (ctx) => Number(ctx.secret('REMINDER_SHARDS')) || 1;
const toMs = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : typeof v === 'number' ? v : v ? Date.parse(v) : 0);
const shardOf = (ctx, uid) => parseInt(sha256(uid).slice(0, 8), 16) % SHARDS(ctx);
const taskName = (uid, id, fireAt, tag = '') => sha256(`${uid}|${id}|${fireAt}|${tag}`).slice(0, 40);

async function enqueue(ctx, t) { try { await ctx.tasks.enqueue(t); return true; } catch (e) { if (e && (e.code === 6 || /ALREADY_EXISTS/.test(String(e.message)))) return false; throw e; } }

async function onReminderWritten(ctx, { uid, id, after }) {
  if (!after || after.state !== 'pending' || !toMs(after.fireAt)) return { outcome: 'none' }; // deleting or cancelling needs no call: the queued task finds a mismatch
  const fireAt = toMs(after.fireAt); const now = ctx.now(); const far = fireAt - now > MAX_AHEAD;
  const atMs = far ? now + WAKE_AT : Math.max(fireAt, now);
  const queued = await enqueue(ctx, { queue: `reminders-${String(shardOf(ctx, uid)).padStart(2, '0')}`, name: taskName(uid, id, fireAt, far ? 'wake' : ''), atMs, data: { uid, id, fireAt, wake: far } });
  return { outcome: queued ? (far ? 'wake-queued' : 'queued') : 'duplicate' };
}

const doorTokens = (subs, door) => { const by = (d) => subs.filter((s) => (s.doors || []).includes(d)); const m = by(door); return m.length ? m : by('today').length ? by('today') : subs; };
function nextFire(r, after) {
  const rep = r.repeat; if (!rep || !rep.freq) return 0; const n = Math.max(1, Math.min(52, rep.interval || 1)); const d = new Date(after);
  if (rep.freq === 'daily') d.setUTCDate(d.getUTCDate() + n); else if (rep.freq === 'weekly') d.setUTCDate(d.getUTCDate() + 7 * n); else if (rep.freq === 'monthly') d.setUTCMonth(d.getUTCMonth() + n); else if (rep.freq === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + n); else return 0;
  return d.getTime();
}

async function sendReminder(ctx, { uid, id, fireAt, wake }) {
  const ref = ctx.db.doc(`users/${uid}/reminders/${id}`); const r = await store.get(ctx.db, `users/${uid}/reminders/${id}`);
  if (!r || r.state !== 'pending' || toMs(r.fireAt) !== fireAt) return { outcome: 'stale' }; // moved, cancelled, done or deleted since the task was made
  const now = ctx.now();
  if (wake || fireAt - now > MAX_AHEAD) { await onReminderWritten(ctx, { uid, id, after: r }); return { outcome: 'requeued' }; }
  const settings = (await store.get(ctx.db, `users/${uid}/settings/notify`)) || {}; const tz = r.tz || settings.tz;
  if (!r.urgent && quiet.inQuiet(now, settings.quiet, tz)) { const end = quiet.quietEnd(now, settings.quiet, tz); await enqueue(ctx, { queue: `reminders-${String(shardOf(ctx, uid)).padStart(2, '0')}`, name: taskName(uid, id, fireAt, `q${end}`), atMs: end, data: { uid, id, fireAt } }); ctx.log.info('deferred', { fn: 'sendReminder', uid, reason: 'quiet', outcome: 'deferred' }); return { outcome: 'deferred', until: end }; }
  const snap = await ctx.db.collection(`users/${uid}/pushSubscriptions`).get(); const subs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const already = new Set(r.sentTo || []); const targets = doorTokens(subs, r.door || 'today').filter((s) => !already.has(s.id));
  let retry = null; let delivered = already.size;
  for (const s of targets) {
    const res = await fcm.send(ctx, { token: s.token, title: r.title || 'Reminder', body: r.body || '', route: r.link, door: r.door, rid: id, link: r.link });
    const sub = ctx.db.doc(`users/${uid}/pushSubscriptions/${s.id}`);
    if (res.ok) { delivered++; already.add(s.id); await sub.set({ failCount: 0, lastUsedAt: now }, { merge: true }); continue; }
    if (res.ours) ctx.log.error('push config problem', { fn: 'sendReminder', code: res.code });
    if (res.drop) { await sub.delete(); ctx.log.info('token dropped', { fn: 'sendReminder', uid, code: res.code }); } // gone for good (UNREGISTERED)
    else if (res.retry) retry = res;                                                                       // FCM side busy: not the token's fault
    else if ((s.failCount || 0) + 1 >= 3) { await sub.delete(); ctx.log.info('token dropped', { fn: 'sendReminder', uid, reason: 'failures' }); } // 3 failures in a row
    else await sub.set({ failCount: (s.failCount || 0) + 1 }, { merge: true });
  }
  if (retry) { await ref.set({ sentTo: [...already] }, { merge: true }); throw Object.assign(new Error('push.retry'), { code: 'push.retry', retryAfterSec: retry.retryAfterSec }); } // the queue retries with back-off (5 attempts, then dead-letter)
  const next = nextFire(r, fireAt);
  if (next) await ref.set({ state: 'pending', fireAt: ctx.ts(Math.max(next, now + 60000)), sentTo: [], sentAt: now, delivered }, { merge: true }); // the write queues the next task
  else await ref.set({ state: 'sent', sentAt: now, delivered, sentTo: [...already], expireAt: ctx.ts(now + 7 * DAY) }, { merge: true });
  ctx.log.info('sent', { fn: 'sendReminder', uid, count: delivered, outcome: 'sent' });
  return { outcome: 'sent', delivered, next: next || null };
}

// "Served to you", hand-overs, proposals: a generic push, no content.
async function onInboxCreated(ctx, { uid, id, data }) {
  if (!data || data.status !== 'new') return { outcome: 'none' };
  const subs = (await ctx.db.collection(`users/${uid}/pushSubscriptions`).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const settings = (await store.get(ctx.db, `users/${uid}/settings/notify`)) || {}; if (quiet.inQuiet(ctx.now(), settings.quiet, settings.tz)) return { outcome: 'quiet' };
  let n = 0; for (const s of doorTokens(subs, 'today').slice(0, 5)) { const res = await fcm.send(ctx, { token: s.token, title: 'Home Hub', body: 'You have something new', route: 'inbox', door: 'today', rid: id }); if (res.ok) n++; else if (res.drop) await ctx.db.doc(`users/${uid}/pushSubscriptions/${s.id}`).delete(); }
  return { outcome: 'sent', delivered: n };
}

module.exports = { onReminderWritten, sendReminder, onInboxCreated, nextFire, taskName, doorTokens };
