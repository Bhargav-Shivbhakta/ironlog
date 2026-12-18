'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req } = require('./support/ctx');
const R = require('../push/reminders'); const reg = require('../push/register'); const fcm = require('../push/fcm'); const quiet = require('../push/quiet');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const H = 3600e3; const D = 86400e3;
const fcmOk = { json: { name: 'projects/demo/messages/0:1' } };
const fcmErr = (status, errorCode, message = 'x', headers) => ({ status, headers, json: { error: { code: status, message, status: errorCode, details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode }] } } });
const TOK = (n) => `fcm-token-${n}-`.padEnd(40, 'x');
function mk({ responses = [], settings, reminder = {}, subs = [{ id: 's1', token: TOK(1), doors: ['today', 'diet'] }] } = {}) {
  const ctx = testCtx({ secrets: { FCM_PROJECT_ID: 'demo-hub' }, responses, googleToken: async () => 'ya29.fcm' });
  const fireAt = ctx.now() + H; ctx._.db.seed('users/u1/reminders/r1', { owner: 'u1', state: 'pending', fireAt, title: 'Time to log', body: 'Open Home Hub', link: 'diet/log', door: 'diet', tz: 'UTC', ...reminder });
  for (const s of subs) ctx._.db.seed(`users/u1/pushSubscriptions/${s.id}`, { owner: 'u1', platform: 'web', failCount: 0, ...s });
  if (settings) ctx._.db.seed('users/u1/settings/notify', settings); return { ctx, fireAt };
}
test('reminders: writing a pending reminder queues one task named from uid+id+fireAt; same write again is a duplicate; cancelled queues nothing', async () => {
  const { ctx, fireAt } = mk(); const after = ctx._.db.read('users/u1/reminders/r1');
  assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after })).outcome, 'queued'); const t = ctx._.enq[0];
  assert.equal(t.atMs, fireAt); assert.match(t.queue, /^reminders-\d\d$/); assert.equal(t.name, R.taskName('u1', 'r1', fireAt)); assert.deepEqual(t.data, { uid: 'u1', id: 'r1', fireAt, wake: false });
  assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after: { ...after, fireAt: fireAt + H } })).outcome, 'queued'); assert.notEqual(ctx._.enq[1].name, t.name, 'a moved time is a new task');
  assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after: { ...after, state: 'cancelled' } })).outcome, 'none'); assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after: null })).outcome, 'none');
  ctx.tasks.enqueue = async () => { const e = new Error('ALREADY_EXISTS'); e.code = 6; throw e; }; assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after })).outcome, 'duplicate');
});
test('reminders (review M2, CEO bundles): a repeating reminder needs its door\'s bundle (Clock, Calendar, Today free); a new pending reminder past the cap is not queued; moving one already pending is not counted again', async () => {
  const rep = (door) => ({ repeat: { freq: 'daily', interval: 1 }, door }); const sec = (c, d) => Math.floor(c.now() / 1000) + d;
  let { ctx } = mk({ reminder: rep('todo') }); let after = ctx._.db.read('users/u1/reminders/r1');
  assert.deepEqual(await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after }), { outcome: 'refused', reason: 'plan' }); assert.equal(ctx._.enq.length, 0, 'no entitlement record = free');
  ctx._.db.seed('entitlements/u1', { effective: { b: 0, d: sec(ctx, -60), h: 0 } }); assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after })).outcome, 'refused', 'lapsed Day');
  ctx._.db.seed('entitlements/u1', { effective: { b: 0, d: sec(ctx, 86400), h: 0 } }); assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after })).outcome, 'queued');
  assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after: { ...after, door: 'diet', fireAt: after.fireAt + 1 } })).outcome, 'refused', 'a Diet repeat needs Body, not Day');
  for (const door of ['clock', 'calendar', 'today']) { const m = mk({ reminder: rep(door) }); assert.equal((await R.onReminderWritten(m.ctx, { uid: 'u1', id: 'r1', after: m.ctx._.db.read('users/u1/reminders/r1') })).outcome, 'queued', `${door} repeats are free`); }
  assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after: { ...after, door: 'nope', fireAt: after.fireAt + 2 } })).outcome, 'queued', 'unknown door falls back to Day (held here)');
  ({ ctx } = mk()); after = ctx._.db.read('users/u1/reminders/r1'); assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after })).outcome, 'queued', 'a one-off reminder is free');
  for (let i = 0; i < R.MAX_PENDING; i++) ctx._.db.seed(`users/u1/reminders/x${i}`, { owner: 'u1', state: 'pending', fireAt: ctx.now() + H });
  assert.deepEqual(await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after }), { outcome: 'refused', reason: 'limit' });
  assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after: { ...after, fireAt: after.fireAt + H }, before: after })).outcome, 'queued', 'already pending: a move is not a new reminder');
});
test('reminders: more than 30 days ahead gets a wake-up task at 29 days that re-queues it', async () => {
  const { ctx } = mk({ reminder: { fireAt: Date.UTC(2026, 11, 17, 12) + 40 * D } }); const after = ctx._.db.read('users/u1/reminders/r1');
  assert.equal((await R.onReminderWritten(ctx, { uid: 'u1', id: 'r1', after })).outcome, 'wake-queued'); assert.equal(ctx._.enq[0].atMs, ctx.now() + 29 * D); assert.equal(ctx._.enq[0].data.wake, true);
  ctx._.clock.t += 29 * D; const r = await R.sendReminder(ctx, ctx._.enq[0].data); assert.equal(r.outcome, 'requeued'); assert.equal(ctx._.enq.length, 2); assert.equal(ctx._.enq[1].data.wake, false);
});
test('sendReminder: sends one FCM message per token (door match first), generic text, marks sent with 7-day TTL', async () => {
  const { ctx, fireAt } = mk({ responses: [fcmOk], subs: [{ id: 's1', token: TOK(1), doors: ['today', 'diet'] }, { id: 's2', token: TOK(2), doors: ['training'] }] });
  const r = await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); assert.equal(r.outcome, 'sent'); assert.equal(r.delivered, 1);
  const c = ctx._.calls[0]; assert.equal(c.url, 'https://fcm.googleapis.com/v1/projects/demo-hub/messages:send'); assert.equal(c.init.headers.authorization, 'Bearer ya29.fcm');
  const m = JSON.parse(c.init.body).message; assert.equal(m.token, TOK(1)); assert.deepEqual(m.notification, { title: 'Time to log', body: 'Open Home Hub' }); assert.equal(m.data.route, 'diet/log'); assert.ok(m.webpush && m.apns && m.android);
  const d = ctx._.db.read('users/u1/reminders/r1'); assert.equal(d.state, 'sent'); assert.equal(d.expireAt, ctx.now() + 7 * D);
  assert.ok(!JSON.stringify(ctx._.logs).includes(TOK(1)), 'push address never logged');
});
test('sendReminder: falls back to Today tokens, then any token; a repeat of the same task does nothing', async () => {
  const { ctx, fireAt } = mk({ responses: [fcmOk], reminder: { door: 'skin' }, subs: [{ id: 's1', token: TOK(1), doors: ['today'] }, { id: 's2', token: TOK(2), doors: ['diet'] }] });
  assert.equal((await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt })).delivered, 1); assert.equal(JSON.parse(ctx._.calls[0].init.body).message.token, TOK(1));
  assert.equal((await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt })).outcome, 'stale'); assert.equal(ctx._.calls.length, 1);
  assert.deepEqual(R.doorTokens([{ id: 'a', doors: ['diet'] }], 'skin').map((s) => s.id), ['a']);
});
test('sendReminder: stale tasks do nothing (moved time, cancelled, deleted, done)', async () => {
  const { ctx, fireAt } = mk();
  assert.equal((await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt: fireAt - 1 })).outcome, 'stale'); assert.equal((await R.sendReminder(ctx, { uid: 'u1', id: 'nope', fireAt })).outcome, 'stale');
  await ctx.db.doc('users/u1/reminders/r1').set({ state: 'cancelled' }, { merge: true }); assert.equal((await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt })).outcome, 'stale'); assert.equal(ctx._.calls.length, 0);
});
test('quiet hours: reminder inside the window is deferred to its end (crossing midnight, time zones); urgent ones go through', async () => {
  const q = { enabled: true, from: '22:00', to: '07:00' };
  assert.equal(quiet.inQuiet(Date.UTC(2026, 11, 17, 23, 30), q, 'UTC'), true); assert.equal(quiet.inQuiet(Date.UTC(2026, 11, 17, 6, 59), q, 'UTC'), true); assert.equal(quiet.inQuiet(Date.UTC(2026, 11, 17, 7, 0), q, 'UTC'), false); assert.equal(quiet.inQuiet(Date.UTC(2026, 11, 17, 12), q, 'UTC'), false);
  assert.equal(quiet.inQuiet(Date.UTC(2026, 11, 17, 13), q, 'Asia/Tokyo'), true, '13:00 UTC is 22:00 in Tokyo'); assert.equal(quiet.inQuiet(Date.UTC(2026, 11, 17, 12), q, 'Asia/Tokyo'), false);
  assert.equal(quiet.inQuiet(Date.UTC(2026, 11, 17, 12), { ...q, enabled: false }, 'UTC'), false); assert.equal(quiet.inQuiet(Date.UTC(2026, 11, 17, 12), { from: '09:00', to: '09:00' }, 'UTC'), false); assert.equal(quiet.inQuiet(1, q, 'Not/AZone'), true, 'bad zone falls back to UTC; 00:00 is quiet');
  const { ctx, fireAt } = mk({ settings: { quiet: q, tz: 'UTC' }, reminder: { tz: 'UTC' } }); ctx._.clock.t = Date.UTC(2026, 11, 17, 23, 30);
  const r = await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); assert.equal(r.outcome, 'deferred'); assert.equal(r.until, Date.UTC(2026, 11, 18, 7, 0)); assert.equal(ctx._.enq[0].atMs, r.until); assert.equal(ctx._.calls.length, 0); assert.equal(ctx._.db.read('users/u1/reminders/r1').state, 'pending');
  const u = mk({ settings: { quiet: q }, reminder: { urgent: true, tz: 'UTC' }, responses: [fcmOk] }); u.ctx._.clock.t = Date.UTC(2026, 11, 17, 23, 30); assert.equal((await R.sendReminder(u.ctx, { uid: 'u1', id: 'r1', fireAt: u.fireAt })).outcome, 'sent');
});
test('FCM errors per the official table: UNREGISTERED drops the token; 3 failures in a row drop it; QUOTA/UNAVAILABLE/INTERNAL retry via the queue without counting', async () => {
  let { ctx, fireAt } = mk({ responses: [fcmErr(404, 'UNREGISTERED', 'Requested entity was not found.')] }); await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); assert.equal(ctx._.db.read('users/u1/pushSubscriptions/s1'), undefined); assert.equal(ctx._.db.read('users/u1/reminders/r1').state, 'sent');
  ({ ctx, fireAt } = mk({ responses: [fcmErr(400, 'INVALID_ARGUMENT', 'The registration token is not a valid FCM registration token')] })); await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); assert.equal(ctx._.db.read('users/u1/pushSubscriptions/s1'), undefined);
  ({ ctx, fireAt } = mk({ responses: [fcmErr(403, 'SENDER_ID_MISMATCH')], subs: [{ id: 's1', token: TOK(1), doors: ['diet'], failCount: 1 }] })); await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); assert.equal(ctx._.db.read('users/u1/pushSubscriptions/s1').failCount, 2, 'kept, counted');
  ({ ctx, fireAt } = mk({ responses: [fcmErr(403, 'SENDER_ID_MISMATCH')], subs: [{ id: 's1', token: TOK(1), doors: ['diet'], failCount: 2 }] })); await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); assert.equal(ctx._.db.read('users/u1/pushSubscriptions/s1'), undefined, 'third failure drops it');
  for (const [st, ec, hdr] of [[429, 'QUOTA_EXCEEDED'], [503, 'UNAVAILABLE', { 'retry-after': '30' }], [500, 'INTERNAL']]) {
    ({ ctx, fireAt } = mk({ responses: [fcmErr(st, ec, 'x', hdr)] })); assert.equal(await code(R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt })), 'push.retry', ec); assert.equal(ctx._.db.read('users/u1/reminders/r1').state, 'pending'); assert.equal(ctx._.db.read('users/u1/pushSubscriptions/s1').failCount, 0);
  }
  ({ ctx, fireAt } = mk({ responses: [fcmErr(401, 'THIRD_PARTY_AUTH_ERROR')] })); await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); assert.ok(ctx._.logs.some((l) => l[0] === 'E' && l[1] === 'push config problem'), 'ours: ops alert');
  ({ ctx, fireAt } = mk({ responses: [{ throw: 'AbortError' }] })); assert.equal(await code(R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt })), 'push.retry', 'network failure retries');
  const off = mk(); off.ctx.secret = () => undefined; assert.equal((await fcm.send(off.ctx, { token: 'x' })).code, 'push.off');
});
test('retry after a partial failure does not ring the first device twice', async () => {
  const { ctx, fireAt } = mk({ responses: [fcmOk, fcmErr(503, 'UNAVAILABLE'), fcmOk], subs: [{ id: 's1', token: TOK(1), doors: ['diet'] }, { id: 's2', token: TOK(2), doors: ['diet'] }] });
  assert.equal(await code(R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt })), 'push.retry'); const r = await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); assert.equal(r.delivered, 2);
  const tokens = ctx._.calls.map((c) => JSON.parse(c.init.body).message.token); assert.deepEqual(tokens, [TOK(1), TOK(2), TOK(2)]);
});
test('repeats: the next fireAt is written back as pending (the write queues the next task); one-off reminders end as sent', async () => {
  const { ctx, fireAt } = mk({ responses: [fcmOk], reminder: { repeat: { freq: 'weekly', interval: 2 } } }); const r = await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt });
  assert.equal(r.next, fireAt + 14 * D); const d = ctx._.db.read('users/u1/reminders/r1'); assert.equal(d.state, 'pending'); assert.equal(d.fireAt, fireAt + 14 * D); assert.deepEqual(d.sentTo, []);
  assert.equal(R.nextFire({ repeat: { freq: 'monthly', interval: 1 } }, Date.UTC(2026, 0, 31)), Date.UTC(2026, 2, 3)); assert.equal(R.nextFire({ repeat: { freq: 'nope' } }, 1), 0); assert.equal(R.nextFire({}, 1), 0);
});
test('inbox push is generic ("You have something new"), skips quiet hours, drops dead tokens', async () => {
  const { ctx } = mk({ responses: [fcmOk] }); const r = await R.onInboxCreated(ctx, { uid: 'u1', id: 'm1', data: { status: 'new', type: 'served', text: 'SECRET TEXT' } }); assert.equal(r.delivered, 1);
  const m = JSON.parse(ctx._.calls[0].init.body).message; assert.ok(!JSON.stringify(m).includes('SECRET')); assert.equal(m.notification.body, 'You have something new');
  const q = mk({ settings: { quiet: { from: '00:00', to: '23:59' }, tz: 'UTC' } }); assert.equal((await R.onInboxCreated(q.ctx, { uid: 'u1', id: 'm', data: { status: 'new' } })).outcome, 'quiet');
  const dead = mk({ responses: [fcmErr(404, 'UNREGISTERED')] }); await R.onInboxCreated(dead.ctx, { uid: 'u1', id: 'm', data: { status: 'new' } }); assert.equal(dead.ctx._.db.read('users/u1/pushSubscriptions/s1'), undefined);
});
test('registerPush: validates, is idempotent per token, merges doors, caps devices, rate limited; unregister removes a door then the token', async () => {
  const ctx = testCtx(); const r1 = await reg.register(ctx, req('u1', { token: TOK(1), door: 'diet', platform: 'web' })); const r2 = await reg.register(ctx, req('u1', { token: TOK(1), door: 'training', platform: 'web' }));
  assert.equal(r1.id, r2.id); assert.deepEqual(r2.doors, ['diet', 'training']); assert.equal(ctx._.db.paths('users/u1/pushSubscriptions').length, 1);
  for (const bad of [{ token: 'short', door: 'diet', platform: 'web' }, { token: TOK(2), door: 'nope', platform: 'web' }, { token: TOK(2), door: 'diet', platform: 'tv' }, { token: 'a b'.padEnd(30, 'x'), door: 'diet', platform: 'web' }]) assert.equal(await code(reg.register(ctx, req('u1', bad))), 'input.invalid');
  assert.equal(await code(reg.register(ctx, req('u1', { token: TOK(3), door: 'diet', platform: 'web' }, { noApp: true }))), 'appcheck.required');
  const full = testCtx(); for (let i = 0; i < 10; i++) { full._.clock.t += 3600e3 * 5; await reg.register(full, req('u1', { token: TOK(i + 10), door: 'today', platform: 'ios' })).catch(() => {}); }
  const many = testCtx(); for (let i = 0; i < 10; i++) many._.db.seed(`users/u1/pushSubscriptions/x${i}`, { token: TOK(i) }); assert.equal(await code(reg.register(many, req('u1', { token: TOK(99), door: 'diet', platform: 'web' }))), 'quota.exceeded');
  const rl = testCtx(); for (let i = 0; i < 20; i++) await reg.register(rl, req('u1', { token: TOK(i), door: 'diet', platform: 'web' })).catch(() => {}); assert.equal(await code(reg.register(rl, req('u1', { token: TOK(50), door: 'diet', platform: 'web' }))), 'rate.limited');
  assert.deepEqual((await reg.unregister(ctx, req('u1', { token: TOK(1), door: 'diet' }))).doors, ['training']); assert.equal((await reg.unregister(ctx, req('u1', { token: TOK(1), door: 'training' }))).removed, true); assert.equal((await reg.unregister(ctx, req('u1', { token: TOK(1), door: 'x' }))).removed, false);
});
test('fcm.classify: documented table', () => {
  const h = { get: (n) => (n === 'retry-after' ? '7' : null) };
  assert.deepEqual(fcm.classify({ ok: true }), { ok: true }); assert.equal(fcm.classify({ error: 'timeout', headers: h }).retry, true);
  assert.equal(fcm.classify({ status: 503, headers: h, json: { error: { status: 'UNAVAILABLE' } } }).retryAfterSec, 7); assert.equal(fcm.classify({ status: 418, headers: h }).code, 'UNKNOWN');
});
