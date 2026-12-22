'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const path = require('node:path'); const { pathToFileURL } = require('node:url');
const { testCtx, grant, YEAR } = require('./support/ctx');
const D = require('../push/daily'); const tzu = require('../push/tz');

test('golden: bill status, due date and days away equal engines/budget/bills.js for 3 years of days and every bill shape', async () => {
  const E = await import(pathToFileURL(path.join(__dirname, '../../engines/budget/bills.js')).href);
  const bills = [{ id: 'm', dueDay: 31 }, { id: 'm2', dueDay: 1, freq: 'monthly', lastLoggedMonth: '2027-02' }, { id: 'q', freq: 'quarterly', nextDue: '2027-03-31', dueDay: 31 }, { id: 'y', freq: 'yearly', nextDue: '2027-12-15' }, { id: 'p', dueDay: 15, lastLoggedMonth: '2027-06' }];
  let n = 0; for (let d = new Date('2026-12-01T00:00:00Z'); d < new Date('2029-12-01T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
    const today = d.toISOString().slice(0, 10);
    for (const b of bills) { assert.equal(D.billStatus(b, today), E.status(b, today), `${b.id} ${today}`); assert.equal(D.dueDate(b, today), E.dueDate(b, today)); assert.equal(D.daysAway(b, today), E.daysAway(b, today)); n++; }
  }
  assert.ok(n > 5000);
});
test('time zones: wall-clock times convert across daylight saving; unknown zones fall back to UTC', () => {
  assert.equal(new Date(tzu.zoned('2027-01-15', '09:00', 'America/New_York')).toISOString(), '2027-01-15T14:00:00.000Z');
  assert.equal(new Date(tzu.zoned('2027-07-15', '09:00', 'America/New_York')).toISOString(), '2027-07-15T13:00:00.000Z');
  assert.equal(new Date(tzu.zoned('2027-03-28', '09:00', 'Europe/London')).toISOString(), '2027-03-28T08:00:00.000Z');
  assert.equal(new Date(tzu.zoned('2027-01-15', '09:00', 'Nope/Zone')).toISOString(), '2027-01-15T09:00:00.000Z');
  assert.equal(tzu.localDay(Date.UTC(2027, 0, 15, 23, 30), 'Asia/Tokyo'), '2027-01-16');
});
const seed = (c, o = {}) => { const db = c._.db; grant(db, 'u1', { b: YEAR, d: YEAR, h: YEAR }); db.seed('users/u1', { householdId: 'h1' }); db.seed('users/u1/pushSubscriptions/s1', { lastUsedAt: c._.clock.t - 86400e3, kind: 'webpush' });
  db.seed('users/u1/settings/notify', { tz: 'UTC' }); db.seed('users/u1/bills/b1', { name: 'Rent secret-name', amount: 777, dueDay: 19 }); db.seed('households/h1/bills/b2', { name: 'Gas', dueDay: 1, lastLoggedMonth: '2026-12' });
  db.seed('households/h1/bills/b3', { name: 'Old', dueDay: 10 }); db.seed('households/h1/occasions/o1', { name: 'Birthday secret', month: 12, day: 18 }); if (o.auto) db.seed('users/u1/automations/rules', o.auto); };
test('dailyPlan queues generic reminders for due bills, an evening nudge for overdue, a night-before occasion; no names or amounts; re-run adds nothing', async () => {
  const c = testCtx(); seed(c);                          // today 2026-12-17 12:00 UTC
  const r = await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' }); assert.deepEqual([...r.rules].sort(), ['AUT-010', 'AUT-013', 'AUT-017']);
  const rems = c._.db.paths('users/u1/reminders/').map((p) => c._.db.read(p)); assert.equal(rems.length, 3); assert.ok(rems.every((x) => x.state === 'pending' && x.source === 'dailyPlan' && x.owner === 'u1'));
  assert.ok(!JSON.stringify(rems).includes('secret') && !JSON.stringify(rems).includes('777'));
  const bill = rems.find((x) => x.ruleId === 'AUT-010'); assert.equal(new Date(bill.fireAt).toISOString(), '2026-12-19T09:00:00.000Z'); assert.equal(new Date(rems.find((x) => x.ruleId === 'AUT-013').fireAt).toISOString(), '2026-12-17T21:00:00.000Z');
  assert.equal(c._.enq.at(-1).name, 'daily-u1-2026-12-18'); assert.equal(c._.enq.at(-1).queue, 'daily-plan'); assert.equal(new Date(c._.enq.at(-1).atMs).toISOString(), '2026-12-18T05:30:00.000Z');
  assert.equal((await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' })).queued, 0);
});
test('dailyPlan respects the person: rule off, master off, ask mode makes proposals not reminders, no Home bundle, idle person stops the chain', async () => {
  let c = testCtx(); seed(c, { auto: { master: true, rules: { 'AUT-010': { mode: 'off' }, 'AUT-017': { mode: 'ask' } } } }); await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' });
  assert.deepEqual(c._.db.paths('users/u1/reminders/').map((p) => c._.db.read(p).ruleId), ['AUT-013']); assert.equal(c._.db.paths('users/u1/proposals/').length, 1); assert.equal(c._.db.read(c._.db.paths('users/u1/proposals/')[0]).state, 'new');
  c = testCtx(); seed(c, { auto: { master: false } }); assert.equal((await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' })).queued, 0);
  c = testCtx(); seed(c); grant(c._.db, 'u1', { b: YEAR, d: YEAR, h: 0 }); assert.deepEqual((await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' })).rules, ['AUT-013']);
  c = testCtx(); seed(c); c._.db.seed('users/u1/pushSubscriptions/s1', { lastUsedAt: c._.clock.t - 15 * 86400e3 }); const n = c._.enq.length; assert.deepEqual(await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' }), { outcome: 'idle' }); assert.equal(c._.enq.length, n);
});
test('registering a push device starts the daily chain once per day', async () => {
  const reg = require('../push/register'); const { req } = require('./support/ctx'); const c = testCtx(); const ua = require('node:crypto').createECDH('prime256v1'); ua.generateKeys();
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/zzz-long', keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: require('node:crypto').randomBytes(16).toString('base64url') } };
  await reg.register(c, req('u1', { subscription: sub, door: 'today' })); assert.equal(c._.enq.filter((t) => t.queue === 'daily-plan').length, 1); await reg.register(c, req('u1', { subscription: sub, door: 'diet' })); assert.equal(c._.enq.filter((t) => t.queue === 'daily-plan').length, 2);
});

test('budget alerts: low balance once a month, pace once a week, generic text; alerts.bills false silences bill reminders', () => {
  const money = { alerts: { bills: false, low: 200, pace: true }, accounts: [{ id: 'a', type: 'checking', balance: 150 }, { id: 'b', type: 'checking', balance: 900 }, { id: 'c', type: 'credit', balance: 10 }], cats: [{ id: 'k', budget: 300 }], txns: [{ type: 'expense', date: '2026-12-10', amount: 250 }] };
  const bills = [{ b: { id: 'm', dueDay: 17 }, scope: 'u' }];
  const got = D.plan({ bills, money, today: '2026-12-17' });
  assert.deepEqual(got.map((x) => [x.rule, x.key]), [['budget-low', 'a_2026-12'], ['budget-pace', '2026-12-14']]);
  assert.ok(!JSON.stringify(got).includes('150'));
  assert.deepEqual(D.plan({ money: { ...money, alerts: { low: 0, pace: false } }, today: '2026-12-17' }), []);
  assert.equal(D.plan({ bills, money: { alerts: {} }, today: '2026-12-17' }).length, 1);
});

test('daily brief by email: only when switched on, counts only, and a mail failure does not stop the plan', async () => {
  const c = testCtx(); seed(c); const sent = c._.mails;
  await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' }); assert.equal(sent.length, 0);
  c._.db.seed('users/u1/settings/notify', { tz: 'UTC', briefEmail: true }); c._.db.seed('users/u1/tasks/t1', { title: 'secret task', due: '2026-12-17' }); c._.db.seed('users/u1/tasks/t2', { title: 'done', due: '2026-12-17', done: true });
  await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' });
  assert.equal(sent.length, 1); assert.equal(sent[0].template, 'brief'); assert.equal(sent[0].counts.tasks, 1); assert.ok(!JSON.stringify(sent).includes('secret'));
  c.mail.send = async () => { throw new Error('down'); };
  assert.equal((await D.dailyPlan(c, { uid: 'u1', day: '2026-12-17' })).outcome, 'ok');
  const R = require('../adapters/resend'); const m = R.TEMPLATES.brief({ counts: { tasks: 1, bills: 2 } }); assert.match(m.text, /1 task is due and 2 bills are due soon/);
});

test('subscription notices for today become a push; other days, switched off and unknown kinds do not', () => {
  const { subAlerts } = require('../push/daily');
  const notices = [{ id: 'renew_a_2026-12-25', on: '2026-12-22', type: 'renew' }, { id: 'b', on: '2026-12-23', type: 'trial' }, { id: 'c', on: '2026-12-22', type: 'nope' }];
  const got = subAlerts({ notices, today: '2026-12-22' });
  require('node:assert').deepStrictEqual(got.map((x) => [x.key, x.at, x.title]), [['renew_a_2026-12-25', '10:00', 'A subscription renews soon']]);
  require('node:assert').strictEqual(subAlerts({ notices, alerts: { subs: false }, today: '2026-12-22' }).length, 0);
});
