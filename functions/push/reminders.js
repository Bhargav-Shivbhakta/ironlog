'use strict';
const { NAME: BRAND_NAME } = require('../config/brand');
// Reminders (docs/architecture/08-server.md 8.3): one queued task per reminder, not a minute-by-minute scan.
//   onReminderWritten -> enqueue a Cloud Task named from (uid, id, fireAt) | sendReminder (task handler) -> re-read, quiet hours, FCM per token, mark sent, queue the next repeat.
// Cloud Tasks can schedule at most 30 days ahead: a further reminder gets a wake-up task at 29 days.
// Delivery: tokens whose `doors` include the reminder's door, else Today's, else any; ONE message per token so a shared browser subscription never rings twice.
// Status: built, not tested live. Needs the Cloud Tasks queue functions deployed (index.js) and FCM switched on (push/fcm.js).
const { sha256 } = require('../lib/crypto');
const store = require('../lib/store');
const { deliver } = require('./send'); const sharePaused = require('../lib/sharepaused');
const quiet = require('./quiet'); const { localDay, localHm, wallToUtc, okTz } = require('./tz');

const MAX_PENDING = 250;   // pending reminders per person (review M2: each one is a queued task and a push per device)
const DAY = 86400e3; const MAX_AHEAD = 30 * DAY; const WAKE_AT = 29 * DAY; const SHARDS = (ctx) => Number(ctx.secret('REMINDER_SHARDS')) || 1;
const toMs = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : typeof v === 'number' ? v : v ? Date.parse(v) : 0);
const shardOf = (ctx, uid) => parseInt(sha256(uid).slice(0, 8), 16) % SHARDS(ctx);
const taskName = (uid, id, fireAt, tag = '') => sha256(`${uid}|${id}|${fireAt}|${tag}`).slice(0, 40);

async function enqueue(ctx, t) { try { await ctx.tasks.enqueue(t); return true; } catch (e) { if (e && (e.code === 6 || /ALREADY_EXISTS/.test(String(e.message)))) return false; throw e; } }

// A repeating reminder needs the bundle of its door's app (ENTITLEMENTS §5.2, lib/catalog.js DOOR_BUNDLE): Today, Clock alarms and Calendar are free.
// Read from entitlements/{uid}, never the claim or the record. An unknown door is treated as paid (Day) and fails closed.
const { DOOR_BUNDLE } = require('../lib/catalog');
async function repeatAllowed(ctx, uid, door) {
  const b = Object.prototype.hasOwnProperty.call(DOOR_BUNDLE, door || 'today') ? DOOR_BUNDLE[door || 'today'] : 'd'; if (b === '') return true;
  const e = await store.get(ctx.db, `entitlements/${uid}`); return !!(e && e.effective && e.effective[b] * 1000 > ctx.now());
}
async function onReminderWritten(ctx, { uid, id, after, before }) {
  if (!after || after.state !== 'pending' || !toMs(after.fireAt)) return { outcome: 'none' }; // deleting or cancelling needs no call: the queued task finds a mismatch
  // The client writes reminders (rules: never-shareable kind), so the server decides what it queues (review M2): repeats need their door's bundle; a NEW pending reminder past the cap is not queued.
  if (after.repeat && after.repeat.freq && !(await repeatAllowed(ctx, uid, after.door))) { ctx.log.info('refused', { fn: 'onReminderWritten', uid, reason: 'plan', outcome: 'refused' }); return { outcome: 'refused', reason: 'plan' }; }
  if (!before || before.state !== 'pending') {
    const n = (await ctx.db.collection(`users/${uid}/reminders`).where('state', '==', 'pending').limit(MAX_PENDING + 1).get()).size;
    if (n > MAX_PENDING) { ctx.log.info('refused', { fn: 'onReminderWritten', uid, reason: 'limit', outcome: 'refused' }); return { outcome: 'refused', reason: 'limit' }; }
  }
  const fireAt = toMs(after.fireAt); const now = ctx.now(); const far = fireAt - now > MAX_AHEAD;
  const atMs = far ? now + WAKE_AT : Math.max(fireAt, now);
  const queued = await enqueue(ctx, { queue: `reminders-${String(shardOf(ctx, uid)).padStart(2, '0')}`, name: taskName(uid, id, fireAt, far ? 'wake' : ''), atMs, data: { uid, id, fireAt, wake: far } });
  return { outcome: queued ? (far ? 'wake-queued' : 'queued') : 'duplicate' };
}

const doorTokens = (subs, door) => { const by = (d) => subs.filter((s) => (s.doors || []).includes(d)); const m = by(door); return m.length ? m : by('today').length ? by('today') : subs; };
// The next time a repeating reminder fires, as the same WALL-CLOCK time on the next local day / week / month / year in the reminder's own zone (AUT-060, Clock): adding 24 hours to an instant
// drifts an hour after a clock change, so the date is moved in the calendar of `tz` and only then turned back into an instant. `r.anchor` ("HH:MM", written after the first send) keeps the wall time
// the person chose even when one day had to shift it (02:30 does not exist on a spring-forward day: it fires at 03:30, and the next day is 02:30 again). Months and years keep the old overflow rule
// (31 January + 1 month = 3 March); without a zone the answer is in UTC as before.
function nextFire(r, after, tz) {
  const rep = r.repeat; if (!rep || !rep.freq) return 0; const n = Math.max(1, Math.min(52, rep.interval || 1)); const zone = okTz(tz || r.tz || 'UTC');
  const [y, m, d] = localDay(after, zone).split('-').map(Number); const hm = r.anchor && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.anchor) ? r.anchor : localHm(after, zone);
  let t; if (rep.freq === 'daily') t = Date.UTC(y, m - 1, d + n); else if (rep.freq === 'weekly') t = Date.UTC(y, m - 1, d + 7 * n); else if (rep.freq === 'monthly') t = Date.UTC(y, m - 1 + n, d); else if (rep.freq === 'yearly') t = Date.UTC(y + n, m - 1, d); else return 0;
  return wallToUtc(new Date(t).toISOString().slice(0, 10), hm, zone) + (after % 60000);   // utc-ok: t is a calendar date built with Date.UTC, read back in UTC
}
// What a notification's buttons may be, and how long Snooze is (the person's own setting, carried from the reminder record to the push payload). Anything else is dropped.
const ACTIONS = ['stop', 'snooze', 'done', 'open'];
const actionsOf = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => ACTIONS.includes(x)))].slice(0, 3) : []);
const snoozeOf = (v) => (Number.isInteger(v) && v >= 1 && v <= 120 ? v : null);
const idOf = (v) => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : '');

async function sendReminder(ctx, { uid, id, fireAt, wake }) {
  const ref = ctx.db.doc(`users/${uid}/reminders/${id}`); const r = await store.get(ctx.db, `users/${uid}/reminders/${id}`);
  if (!r || r.state !== 'pending' || toMs(r.fireAt) !== fireAt) return { outcome: 'stale' }; // moved, cancelled, done or deleted since the task was made
  const now = ctx.now();
  if (wake || fireAt - now > MAX_AHEAD) { await onReminderWritten(ctx, { uid, id, after: r, before: r }); return { outcome: 'requeued' }; }
  const settings = (await store.get(ctx.db, `users/${uid}/settings/notify`)) || {}; const tz = r.tz || settings.tz;
  if (!r.urgent && quiet.inQuiet(now, settings.quiet, tz)) { const end = quiet.quietEnd(now, settings.quiet, tz); await enqueue(ctx, { queue: `reminders-${String(shardOf(ctx, uid)).padStart(2, '0')}`, name: taskName(uid, id, fireAt, `q${end}`), atMs: end, data: { uid, id, fireAt } }); ctx.log.info('deferred', { fn: 'sendReminder', uid, reason: 'quiet', outcome: 'deferred' }); return { outcome: 'deferred', until: end }; }
  const snap = await ctx.db.collection(`users/${uid}/pushSubscriptions`).get(); const subs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const already = new Set(r.sentTo || []); const targets = doorTokens(subs, r.door || 'today').filter((s) => !already.has(s.id));
  let retry = null; let delivered = already.size;
  for (const s of targets) {
    const res = await deliver(ctx, s, { title: r.title || 'Reminder', body: r.body || '', route: r.link, door: r.door, rid: id, link: r.link, actions: actionsOf(r.actions), snoozeMin: snoozeOf(r.snoozeMin), sourceKind: idOf(r.sourceKind), sourceId: idOf(r.sourceId) });
    const sub = ctx.db.doc(`users/${uid}/pushSubscriptions/${s.id}`);
    if (res.ok) { delivered++; already.add(s.id); await sub.set({ failCount: 0, lastUsedAt: now }, { merge: true }); continue; }
    if (res.ours) ctx.log.error('push config problem', { fn: 'sendReminder', code: res.code });
    if (res.drop) { await sub.delete(); ctx.log.info('token dropped', { fn: 'sendReminder', uid, code: res.code }); } // gone for good (UNREGISTERED)
    else if (res.retry) retry = res;                                                                       // FCM side busy: not the token's fault
    else if ((s.failCount || 0) + 1 >= 3) { await sub.delete(); ctx.log.info('token dropped', { fn: 'sendReminder', uid, reason: 'failures' }); } // 3 failures in a row
    else await sub.set({ failCount: (s.failCount || 0) + 1 }, { merge: true });
  }
  if (retry) { await ref.set({ sentTo: [...already] }, { merge: true }); throw Object.assign(new Error('push.retry'), { code: 'push.retry', retryAfterSec: retry.retryAfterSec }); } // the queue retries with back-off (5 attempts, then dead-letter)
  const next = nextFire(r, fireAt, tz);
  if (next) await ref.set({ state: 'pending', fireAt: ctx.ts(Math.max(next, now + 60000)), sentTo: [], sentAt: now, delivered, anchor: r.anchor || localHm(fireAt, tz) }, { merge: true }); // the write queues the next task
  else await ref.set({ state: 'sent', sentAt: now, delivered, sentTo: [...already], expireAt: ctx.ts(now + 7 * DAY) }, { merge: true });
  ctx.log.info('sent', { fn: 'sendReminder', uid, count: delivered, outcome: 'sent' });
  return { outcome: 'sent', delivered, next: next || null };
}

// "Served to you", hand-overs, proposals: a generic push, no content.
async function onInboxCreated(ctx, { uid, id, data }) {
  if (!data || data.status !== 'new') return { outcome: 'none' };
  // A hand-over or note about a task on a list whose sharing the owner paused tells the recipient nothing (To-Do sharePaused; the owner always hears).
  if (data.listId && !(await sharePaused.mayTell(ctx, { owner: data.owner || data.from, recipient: uid, listId: data.listId, circleId: data.circleId }))) return { outcome: 'paused' };
  const subs = (await ctx.db.collection(`users/${uid}/pushSubscriptions`).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const settings = (await store.get(ctx.db, `users/${uid}/settings/notify`)) || {}; if (quiet.inQuiet(ctx.now(), settings.quiet, settings.tz)) return { outcome: 'quiet' };
  let n = 0; for (const s of doorTokens(subs, 'today').slice(0, 5)) { const res = await deliver(ctx, s, { title: BRAND_NAME, body: 'You have something new', route: 'inbox', door: 'today', rid: id }); if (res.ok) n++; else if (res.drop) await ctx.db.doc(`users/${uid}/pushSubscriptions/${s.id}`).delete(); }
  return { outcome: 'sent', delivered: n };
}

module.exports = { MAX_PENDING, onReminderWritten, sendReminder, onInboxCreated, nextFire, taskName, doorTokens, actionsOf, snoozeOf };
