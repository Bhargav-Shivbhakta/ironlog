'use strict';
// ops/landing.js: the landing page's counters (views and sign-ups per variant per day, sharded, nothing about the visitor) and its waitlist.
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx');
const L = require('../ops/landing');
const post = (b) => ({ method: 'POST', rawBody: typeof b === 'string' ? b : JSON.stringify(b) });
const reset = () => { for (const x of Object.values(L._bursts)) { x.b.minute = 0; x.b.n = 0; } };

test('landingEvent counts per variant and event, per day, across shards; the admin view sums them', async () => {
  reset(); const ctx = testCtx(); let i = 0; const rnd = () => (i++ % 10) / 10;
  for (let k = 0; k < 25; k++) assert.equal((await L.handleEvent(ctx, post({ variant: 'mix', event: 'view' }), { rnd })).status, 204);
  for (let k = 0; k < 3; k++) await L.handleEvent(ctx, post({ variant: 'mix', event: 'signup' }), { rnd });
  await L.handleEvent(ctx, post({ variant: 'c2', event: 'view' }), { rnd });
  const paths = ctx._.db.paths('siteStats/'); assert.equal(paths.length, 10); assert.ok(paths.every((p) => /^siteStats\/2026-12-17_\d$/.test(p)), paths.join());
  const docs = paths.map((p) => ctx._.db.read(p));
  assert.deepEqual(L.sumDays(docs), [{ day: '2026-12-17', variants: { mix: { view: 25, signup: 3 }, c2: { view: 1, signup: 0 } } }]);
  for (const d of docs) assert.deepEqual(Object.keys(d).sort(), ['day', 'shard', 'updatedAt', 'variants'], 'nothing else is stored');
  ctx._.clock.t += 86400000; await L.handleEvent(ctx, post({ variant: 'c3', event: 'view' }), { rnd: () => 0 });
  assert.deepEqual(L.sumDays(ctx._.db.paths('siteStats/').map((p) => ctx._.db.read(p))).map((d) => d.day), ['2026-12-17', '2026-12-18']);
});
test('landingEvent refuses anything but a known variant and event, as JSON, by POST, small', async () => {
  reset(); const ctx = testCtx();
  for (const [r, code] of [[{ method: 'GET', rawBody: '' }, 405], [post('not json'), 400], [post([1]), 400], [post({ variant: 'c9', event: 'view' }), 400], [post({ variant: 'mix', event: 'click' }), 400],
    [post({ variant: 'mix', event: 'view', email: 'a@b.test' }), 400], [post({ variant: 'mix', event: 'view', pad: 'x'.repeat(300) }), 413]]) assert.equal((await L.handleEvent(ctx, r)).status, code);
  assert.equal(ctx._.db.paths('siteStats/').length, 0);
});
test('landingEvent: a flood is cut per instance', async () => {
  reset(); const ctx = testCtx(); L._bursts.eventBurst.b.minute = Math.floor(ctx.now() / 60000); L._bursts.eventBurst.b.n = L.LIMITS.perInstanceMinute;
  assert.equal((await L.handleEvent(ctx, post({ variant: 'mix', event: 'view' }))).status, 429);
  ctx._.clock.t += 60000; assert.equal((await L.handleEvent(ctx, post({ variant: 'mix', event: 'view' }))).status, 204);
});
test('landingWaitlist keeps one document per address (case does not matter), never logs the email, refuses bad input', async () => {
  reset(); const ctx = testCtx();
  assert.deepEqual(await L.handleWaitlist(ctx, post({ email: 'Sam@Example.test', variant: 'mix' })), { status: 200, body: { status: 'joined' } });
  ctx._.clock.t += 5000; assert.deepEqual(await L.handleWaitlist(ctx, post({ email: 'sam@example.test', variant: 'c2' })), { status: 200, body: { status: 'already' } }, 'the second time says already');
  const paths = ctx._.db.paths('waitlist/'); assert.equal(paths.length, 1); assert.match(paths[0], /^waitlist\/[0-9a-f]{64}$/);
  const d = ctx._.db.read(paths[0]); assert.equal(d.variant, 'mix'); assert.equal(d.last - d.first, 5000); assert.equal(d.email, 'sam@example.test');
  assert.ok(!JSON.stringify(ctx._.logs).toLowerCase().includes('example.test'));
  for (const b of [{ email: 'nope' }, { email: 'a@b' }, { email: '<a>@b.test' }, { email: 'x'.repeat(250) + '@b.test' }, { email: 7 }, {}, { email: 'a\u0000b@c.test' }, { email: 'ab\u007f@c.test' }, { email: 'a\u202eb@c.test' }, { email: 'a\u2066b@c.test' }, { email: 'a\u0085b@c.test' }]) assert.equal((await L.handleWaitlist(ctx, post(b))).status, 400, JSON.stringify(b).slice(0, 40));
  assert.equal((await L.handleWaitlist(ctx, { method: 'PUT', rawBody: '{}' })).status, 405);
  assert.equal(ctx._.db.paths('waitlist/').length, 1);
});
test('landingWaitlist: per caller IP a limit an hour (hashed key, the IP never stored), join and leave together; a flood per instance', async () => {
  reset(); const ctx = testCtx(); const IP = '203.0.113.7', lim = ctx.plans.LIMITS.waitlistIp.limit;
  for (let i = 0; i < lim; i++) assert.equal((await L.handleWaitlist(ctx, { ...post({ email: `p${i}@example.test` }), ip: IP })).status, 200);
  const over = await L.handleWaitlist(ctx, { ...post({ email: 'late@example.test' }), ip: IP }); assert.equal(over.status, 429); assert.ok(over.body.retryAfterSec > 0);
  assert.equal((await L.handleLeave(ctx, { ...post({ email: 'p0@example.test' }), ip: IP })).status, 429, 'leave counts against the same limit');
  assert.equal((await L.handleWaitlist(ctx, { ...post({ email: 'other@example.test' }), ip: '198.51.100.2' })).status, 200, 'another IP is not held up');
  const keys = ctx._.db.paths('ipLimits/'); assert.equal(keys.length, 2); assert.ok(keys.every((k) => /^ipLimits\/[0-9a-f]{40}$/.test(k)));
  assert.ok(!JSON.stringify(keys.map((k) => ctx._.db.read(k))).includes('203.0.113'), 'the IP is not in the counter');
  ctx._.clock.t += 3600e3; assert.equal((await L.handleWaitlist(ctx, { ...post({ email: 'late@example.test' }), ip: IP })).status, 200, 'an hour later it works again');
  reset(); L._bursts.waitBurst.b.minute = Math.floor(ctx.now() / 60000); L._bursts.waitBurst.b.n = L.LIMITS.waitPerInstanceMinute;
  assert.equal((await L.handleWaitlist(ctx, post({ email: 'flood@example.test' }))).status, 429);
});
test('landingWaitlist: the hidden website box (bots) is answered like a success and nothing is kept', async () => {
  reset(); const ctx = testCtx();
  assert.deepEqual(await L.handleWaitlist(ctx, post({ email: 'bot@example.test', website: 'http://spam.test' })), { status: 200, body: { status: 'joined' } });
  assert.equal(ctx._.db.paths('waitlist/').length, 0);
  assert.equal((await L.handleWaitlist(ctx, post({ email: 'real@example.test', website: '' }))).status, 200); assert.equal(ctx._.db.paths('waitlist/').length, 1, 'an empty box is a person');
});
test('landingWaitlistLeave removes the address (any case); the same answer when it was not there; bad input refused', async () => {
  reset(); const ctx = testCtx();
  await L.handleWaitlist(ctx, post({ email: 'sam@example.test', variant: 'mix' })); await L.handleWaitlist(ctx, post({ email: 'kim@example.test' }));
  assert.deepEqual(await L.handleLeave(ctx, post({ email: 'SAM@example.test' })), { status: 200, body: { status: 'removed' } });
  assert.equal(ctx._.db.paths('waitlist/').length, 1, 'only that address');
  assert.deepEqual(await L.handleLeave(ctx, post({ email: 'never@example.test' })), { status: 200, body: { status: 'removed' } }, 'same answer: the page does not say who was on it');
  for (const b of [{ email: 'nope' }, {}, { email: 'a\u202eb@c.test' }]) assert.equal((await L.handleLeave(ctx, post(b))).status, 400);
  assert.equal((await L.handleLeave(ctx, { method: 'GET', rawBody: '' })).status, 405);
  assert.ok(!JSON.stringify(ctx._.logs).toLowerCase().includes('example.test'), 'no address in the log');
  assert.equal(ctx._.db.paths('waitlist/').length, 1);
});
