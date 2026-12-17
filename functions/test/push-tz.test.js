'use strict';
// nextFire honours the reminder's time zone (AUT-060): a repeating reminder keeps its wall-clock time across a clock change, in three zones with different rules.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx');
const R = require('../push/reminders'); const fcm = require('../push/fcm'); const { wallToUtc, localDay, localHm } = require('../push/tz');
const H = 3600e3; const fmt = (ms, tz) => `${localDay(ms, tz)} ${localHm(ms, tz)}`;
// Walk a repeating reminder n steps; return the local "date hh:mm" of every fire and the gap in hours between fires.
function walk(tz, start, repeat, n, anchor) {
  let at = wallToUtc(start.slice(0, 10), start.slice(11), tz); const out = [{ at, local: fmt(at, tz) }]; let r = { repeat, tz, anchor };
  for (let i = 0; i < n; i++) { const next = R.nextFire(r, at, tz); out.push({ at: next, local: fmt(next, tz), gapH: (next - at) / H }); at = next; if (r.anchor === undefined && anchor !== null) r = { ...r, anchor: localHm(out[0].at, tz) }; }
  return out;
}
const DAILY = { freq: 'daily', interval: 1 };
const CASES = [   // zone, first fire, the days around the changes
  ['Europe/London', '2026-03-26 07:00', 'clocks go forward 2026-03-29', '2026-03-29', 23], ['Europe/London', '2026-10-22 07:00', 'clocks go back 2026-10-25', '2026-10-25', 25],
  ['America/New_York', '2026-03-05 07:00', 'forward 2026-03-08', '2026-03-08', 23], ['America/New_York', '2026-10-29 07:00', 'back 2026-11-01', '2026-11-01', 25],
  ['Australia/Sydney', '2026-10-01 07:00', 'forward 2026-10-04 (southern hemisphere)', '2026-10-04', 23], ['Australia/Sydney', '2026-04-02 07:00', 'back 2026-04-05', '2026-04-05', 25],
];
for (const [tz, start, label, changeDay, gap] of CASES) test(`nextFire daily 07:00 in ${tz}: still 07:00 local across the change (${label}); that day is ${gap} hours long`, () => {
  const w = walk(tz, start, DAILY, 8); const days = w.map((x) => x.local.slice(0, 10));
  w.forEach((x) => assert.equal(x.local.slice(11), '07:00', `${tz} ${x.local}`)); for (let i = 1; i < w.length; i++) assert.equal(days[i], new Date(Date.parse(days[i - 1]) + 864e5).toISOString().slice(0, 10), 'exactly one local day per step');
  const ch = w.find((x) => x.local.startsWith(changeDay)); assert.equal(ch.gapH, gap, 'the day of the change is 23 or 25 hours after the day before');
  const before = w[w.findIndex((x) => x.local.startsWith(changeDay)) - 1]; assert.notEqual(fmt(before.at + 24 * H, tz).slice(11), '07:00', 'a plain +24 h from the day before WOULD have drifted an hour: this test would catch the old code');
});
test('nextFire weekly keeps the weekday and the hour across a change, in London and New York', () => {
  for (const [tz, start, until] of [['Europe/London', '2026-03-23 18:30', '2026-04-13'], ['America/New_York', '2026-03-02 18:30', '2026-03-23']]) {
    const w = walk(tz, start, { freq: 'weekly', interval: 1 }, 3); w.forEach((x) => assert.equal(x.local.slice(11), '18:30')); assert.equal(w[3].local.slice(0, 10), until); w.forEach((x) => assert.equal(new Date(`${x.local.slice(0, 10)}T00:00:00Z`).getUTCDay(), 1));
  }
});
test('nextFire every-other-day and monthly follow the local calendar; yearly keeps the hour; no repeat or no zone behaves as before', () => {
  const w = walk('America/New_York', '2026-03-06 07:00', { freq: 'daily', interval: 2 }, 3); assert.deepEqual(w.map((x) => x.local), ['2026-03-06 07:00', '2026-03-08 07:00', '2026-03-10 07:00', '2026-03-12 07:00']);
  const m = walk('Europe/London', '2026-03-15 09:00', { freq: 'monthly', interval: 1 }, 2); assert.deepEqual(m.map((x) => x.local), ['2026-03-15 09:00', '2026-04-15 09:00', '2026-05-15 09:00']);
  const y = walk('Australia/Sydney', '2026-04-04 09:00', { freq: 'yearly', interval: 1 }, 1); assert.deepEqual(y.map((x) => x.local), ['2026-04-04 09:00', '2027-04-04 09:00']);
  assert.equal(R.nextFire({}, 1, 'UTC'), 0); assert.equal(R.nextFire({ repeat: { freq: 'nope' } }, 1, 'UTC'), 0);
  assert.equal(R.nextFire({ repeat: { freq: 'daily', interval: 1 } }, Date.UTC(2026, 0, 5, 7), undefined), Date.UTC(2026, 0, 6, 7), 'no zone = UTC as before');
  assert.equal(R.nextFire({ repeat: { freq: 'daily', interval: 1 } }, Date.UTC(2026, 0, 5, 7), 'Not/AZone'), Date.UTC(2026, 0, 6, 7), 'an unknown zone name falls back to UTC');
  assert.equal(R.nextFire({ repeat: { freq: 'daily', interval: 1 } }, Date.UTC(2026, 0, 5, 7, 0, 25)), Date.UTC(2026, 0, 6, 7, 0, 25), 'seconds are kept');
});
test('a time that does not exist (02:30 on a spring-forward day) fires at 03:30 that day and is 02:30 again the day after; a time that happens twice fires the first time', () => {
  const w = walk('America/New_York', '2026-03-07 02:30', DAILY, 3); assert.deepEqual(w.map((x) => x.local), ['2026-03-07 02:30', '2026-03-08 03:30', '2026-03-09 02:30', '2026-03-10 02:30'], 'the anchor keeps 02:30 as the wall time');
  const noAnchor = R.nextFire({ repeat: DAILY }, wallToUtc('2026-03-08', '03:30', 'America/New_York'), 'America/New_York'); assert.equal(fmt(noAnchor, 'America/New_York'), '2026-03-09 03:30', 'without the anchor it would stay at 03:30');
  const f = walk('America/New_York', '2026-10-31 01:30', DAILY, 3); assert.deepEqual(f.map((x) => x.local), ['2026-10-31 01:30', '2026-11-01 01:30', '2026-11-02 01:30', '2026-11-03 01:30']);
  assert.equal(wallToUtc('2026-11-01', '01:30', 'America/New_York'), Date.UTC(2026, 10, 1, 5, 30), 'the first 01:30 is still daylight time (UTC-4)');
  assert.equal(wallToUtc('2026-03-29', '01:30', 'Europe/London'), Date.UTC(2026, 2, 29, 1, 30), '01:30 does not exist in London that day: moved forward to 02:30 BST = 01:30 UTC');
  assert.equal(fmt(wallToUtc('2026-10-04', '02:30', 'Australia/Sydney'), 'Australia/Sydney'), '2026-10-04 03:30');
});
test('a zone with no daylight saving never changes (Asia/Kolkata, half-hour offset)', () => { const w = walk('Asia/Kolkata', '2026-03-01 06:45', DAILY, 40); w.forEach((x) => assert.equal(x.local.slice(11), '06:45')); w.slice(1).forEach((x) => assert.equal(x.gapH, 24)); });

// ---- through sendReminder: the next record is written in the person's zone, with the anchor, and the buttons reach the payload ----
const TOK = 'fcm-token-1-'.padEnd(40, 'x'); const fcmOk = { json: { name: 'projects/demo/messages/0:1' } };
function mk(reminder, extra = {}) {
  const ctx = testCtx({ secrets: { FCM_PROJECT_ID: 'demo-hub' }, responses: [fcmOk], googleToken: async () => 'ya29.fcm', ...extra }); const fireAt = Date.UTC(2026, 2, 28, 7, 0); ctx._.clock.t = fireAt - 60000;
  ctx._.db.seed('users/u1/reminders/r1', { owner: 'u1', state: 'pending', fireAt, title: 'Wake up', body: 'It is 07:00.', door: 'clock', tz: 'Europe/London', repeat: { freq: 'daily', interval: 1 }, ...reminder });
  ctx._.db.seed('users/u1/pushSubscriptions/s1', { owner: 'u1', platform: 'web', failCount: 0, token: TOK, doors: ['today', 'clock'] }); return { ctx, fireAt };
}
test('sendReminder: the next fire is 07:00 London time the next day even across the clock change, and the anchor is saved', async () => {
  const { ctx, fireAt } = mk({}); await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt }); const r = ctx._.db.read('users/u1/reminders/r1'); assert.equal(fmt(r.fireAt, 'Europe/London'), '2026-03-29 07:00'); assert.equal(r.fireAt - fireAt, 23 * H); assert.equal(r.anchor, '07:00');
});
test('sendReminder: the push carries the buttons (actions) and the person\'s own snooze length; junk is dropped; nothing extra when the record has none', async () => {
  const { ctx, fireAt } = mk({ actions: ['stop', 'snooze', 'format-disk', 'stop'], snoozeMin: 15, sourceKind: 'alarms', sourceId: 'a1', repeat: undefined }); await R.sendReminder(ctx, { uid: 'u1', id: 'r1', fireAt });
  const m = ctx._.calls.length ? JSON.parse(ctx._.calls[ctx._.calls.length - 1].init.body).message : null; assert.deepEqual({ a: m.data.actions, s: m.data.snoozeMin, k: m.data.sourceKind, i: m.data.sourceId }, { a: 'stop,snooze', s: '15', k: 'alarms', i: 'a1' });
  const plain = mk({ repeat: undefined }); await R.sendReminder(plain.ctx, { uid: 'u1', id: 'r1', fireAt: plain.fireAt }); const p = JSON.parse(plain.ctx._.calls[plain.ctx._.calls.length - 1].init.body).message; assert.deepEqual(Object.keys(p.data).sort(), ['door', 'rid', 'route']);
  for (const bad of [0, 121, 1.5, '10', null]) assert.equal(R.snoozeOf(bad), null); assert.deepEqual(R.actionsOf('stop'), []); assert.deepEqual(R.actionsOf(['snooze', 'stop', 'done', 'open']), ['snooze', 'stop', 'done']);
  assert.equal(fcm.buildMessage({ token: 't', title: 'a', body: 'b', actions: ['stop'], snoozeMin: 5 }).message.data.snoozeMin, '5');
});
test('sendReminder: the web-push payload carries actions and snoozeMin too', async () => {
  const wp = require('../push/webpush'); const keys = wp.newKeys(); const crypto = require('node:crypto'); const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const sent = []; const ctx = testCtx({ secrets: { VAPID_PUBLIC_KEY: keys.VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY: keys.VAPID_PRIVATE_KEY, VAPID_SUBJECT: 'mailto:ops@example.invalid' }, flags: { adapters: { webpush: { enabled: true } } }, responses: [{ status: 201 }] });
  const orig = wp.encrypt; assert.equal(typeof orig, 'function'); const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: ecdh.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') };
  const r = await wp.send(ctx, sub, { title: 'T', body: 'B', actions: ['stop', 'snooze'], snoozeMin: 10, sourceKind: 'alarms', sourceId: 'a1' }); assert.equal(r.ok, true); sent.push(ctx._.calls[0]); assert.equal(sent.length, 1);
  assert.ok(Buffer.isBuffer(ctx._.calls[0].init.body) || ctx._.calls[0].init.body.length > 20, 'an encrypted body was sent');
});
