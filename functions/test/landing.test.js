'use strict';
// ops/landing.js: the landing page's counters (views and sign-ups per variant per day, sharded, nothing about the visitor) and its waitlist.
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx');
const L = require('../ops/landing');
const VIA = { 'x-forwarded-host': 'wrenna.app', 'x-forwarded-for': '203.0.113.5, 35.191.0.1' };   // as through the Hosting rewrite
const OURS = { origin: 'https://wrenna.app', 'content-type': 'application/json', ...VIA };
const post = (b, headers = OURS) => ({ method: 'POST', rawBody: typeof b === 'string' ? b : JSON.stringify(b), headers });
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
  assert.deepEqual(await L.handleWaitlist(ctx, post({ email: 'Sam@Example.test', variant: 'mix' })), { status: 200, body: { status: 'ok' } });
  ctx._.clock.t += 5000; assert.deepEqual(await L.handleWaitlist(ctx, post({ email: 'sam@example.test', variant: 'c2' })), { status: 200, body: { status: 'ok' } }, 'the same answer the second time: nobody can test whether an address is listed');
  const paths = ctx._.db.paths('waitlist/'); assert.equal(paths.length, 1); assert.match(paths[0], /^waitlist\/[0-9a-f]{64}$/);
  const d = ctx._.db.read(paths[0]); assert.equal(d.variant, 'mix'); assert.equal(d.last - d.first, 5000); assert.equal(d.email, 'sam@example.test');
  assert.ok(!JSON.stringify(ctx._.logs).toLowerCase().includes('example.test'));
  for (const b of [{ email: 'nope' }, { email: 'a@b' }, { email: '<a>@b.test' }, { email: 'x'.repeat(250) + '@b.test' }, { email: 7 }, {}, { email: 'a\u0000b@c.test' }, { email: 'ab\u007f@c.test' }, { email: 'a\u202eb@c.test' }, { email: 'a\u2066b@c.test' }, { email: 'a\u0085b@c.test' }]) assert.equal((await L.handleWaitlist(ctx, post(b))).status, 400, JSON.stringify(b).slice(0, 40));
  assert.equal((await L.handleWaitlist(ctx, { method: 'PUT', rawBody: '{}', headers: OURS })).status, 405);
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
  assert.deepEqual(await L.handleWaitlist(ctx, post({ email: 'bot@example.test', website: 'http://spam.test' })), { status: 200, body: { status: 'ok' } });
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
test('waitlist join and leave: only from our page (Origin) and only as JSON; nothing is written otherwise', async () => {
  reset(); const ctx = testCtx(); const b = { email: 'sam@example.test' };
  for (const h of [{ ...VIA }, { 'content-type': 'application/json', ...VIA }, { origin: 'https://evil.test', 'content-type': 'application/json', ...VIA }, { origin: 'null', 'content-type': 'application/json', ...VIA }, { origin: 'https://wrenna.app.evil.test', 'content-type': 'application/json', ...VIA }]) {
    assert.equal((await L.handleWaitlist(ctx, post(b, h))).status, 403, JSON.stringify(h)); assert.equal((await L.handleLeave(ctx, post(b, h))).status, 403, JSON.stringify(h));
  }
  for (const ct of [undefined, 'text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x', 'application/jsonp']) {
    const h = { origin: 'https://wrenna.app', ...VIA, ...(ct ? { 'content-type': ct } : {}) };
    assert.equal((await L.handleWaitlist(ctx, post(b, h))).status, 415, String(ct)); assert.equal((await L.handleLeave(ctx, post(b, h))).status, 415, String(ct));
  }
  assert.equal(ctx._.db.paths('waitlist/').length, 0);
  assert.equal((await L.handleWaitlist(ctx, post(b, { Origin: 'https://wrenna.app', 'Content-Type': 'application/json; charset=utf-8', 'X-Forwarded-Host': 'wrenna.app', 'X-Forwarded-For': VIA['x-forwarded-for'] }))).status, 200, 'header case and a charset are fine');
  assert.deepEqual([...L.originsOf({ GCLOUD_PROJECT: 'demo-p' })].sort(), ['https://demo-p.firebaseapp.com', 'https://demo-p.web.app', 'https://wrenna.app', 'https://www.wrenna.app'], 'no list: the placeholder domain');
  const O = L.originsOf({ GCLOUD_PROJECT: 'demo-p', LANDING_ORIGINS: 'https://home.example.test, ' });
  assert.deepEqual([...O].sort(), ['https://demo-p.firebaseapp.com', 'https://demo-p.web.app', 'https://home.example.test'], 'LANDING_ORIGINS replaces wrenna.app; the project domains stay');
  const P = { origin: 'https://demo-p.web.app', 'content-type': 'application/json', 'x-forwarded-host': 'demo-p.web.app', 'x-forwarded-for': VIA['x-forwarded-for'] };
  assert.equal((await L.handleWaitlist(ctx, post({ email: 'kim@example.test' }, P))).status, 403, 'not in the default list here');
  assert.equal((await L.handleWaitlist(ctx, { ...post({ email: 'kim@example.test' }, P), origins: O })).status, 200);
  assert.equal((await L.handleWaitlist(ctx, { ...post({ email: 'kim@example.test' }), origins: O })).status, 403, 'wrenna.app is no longer ours once replaced');
});
test('forwardedIp: counted from the end, so an address the caller writes into X-Forwarded-For is never the one limited', () => {
  const { forwardedIp } = require('../lib/limit');
  const h = (v) => ({ 'x-forwarded-for': v });
  assert.equal(forwardedIp(h('203.0.113.9, 35.1.1.1'), 2), '203.0.113.9', 'Hosting: browser, then Hosting');
  assert.equal(forwardedIp(h('6.6.6.6, 203.0.113.9, 35.1.1.1'), 2), '203.0.113.9', 'a faked first entry is ignored');
  assert.equal(forwardedIp(h('6.6.6.6, 203.0.113.9'), 1), '203.0.113.9', 'direct: the last entry');
  assert.equal(forwardedIp(h('203.0.113.9'), 2), '203.0.113.9', 'a shorter list: its first entry');
  assert.equal(forwardedIp({}, 2), ''); assert.equal(forwardedIp(h(['1.1.1.1, 2.2.2.2', '3.3.3.3']), 1), '3.3.3.3');
});
test('waitlist: a call that skips our Hosting rewrite is refused (no or a foreign X-Forwarded-Host, too few forwarding hops)', async () => {
  reset(); const ctx = testCtx(); const b = { email: 'sam@example.test' }, base = { origin: 'https://wrenna.app', 'content-type': 'application/json' };
  for (const h of [{}, { 'x-forwarded-for': VIA['x-forwarded-for'] }, { 'x-forwarded-host': 'evil.test', 'x-forwarded-for': VIA['x-forwarded-for'] },
    { 'x-forwarded-host': 'us-central1-demo.cloudfunctions.net', 'x-forwarded-for': VIA['x-forwarded-for'] }, { 'x-forwarded-host': 'wrenna.app', 'x-forwarded-for': '203.0.113.5' }]) {
    assert.equal((await L.handleWaitlist(ctx, post(b, { ...base, ...h }))).status, 403, JSON.stringify(h)); assert.equal((await L.handleLeave(ctx, post(b, { ...base, ...h }))).status, 403, JSON.stringify(h));
  }
  assert.equal(ctx._.db.paths('waitlist/').length, 0);
  assert.equal(L.viaHosting({ 'x-forwarded-host': 'WRENNA.app', 'x-forwarded-for': 'a, b' }, new Set(['https://wrenna.app']), 2), true);
  assert.equal(L.viaHosting({ 'x-forwarded-host': 'wrenna.app', 'x-forwarded-for': 'a, b' }, new Set(['https://wrenna.app']), 3), false, 'hops is a minimum');
});
test('waitlist: joins and leaves have separate caps a day (config/flags.waitlistDayCap default 10,000, waitlistLeaveDayCap default 2,000): a join flood never blocks leaving (review M1)', async () => {
  reset(); L._alerted.join = 0; L._alerted.leave = 0; const ctx = testCtx({ flags: { waitlistDayCap: 3, waitlistLeaveDayCap: 2 } });
  for (let i = 0; i < 3; i++) assert.equal((await L.handleWaitlist(ctx, { ...post({ email: `p${i}@example.test` }), ip: `198.51.100.${i}` })).status, 200);
  const over = await L.handleWaitlist(ctx, { ...post({ email: 'late@example.test' }), ip: '198.51.100.7' }); assert.equal(over.status, 429); assert.ok(over.body.retryAfterSec > 0);
  assert.equal(ctx._.db.read('waitlist/' + require('../lib/crypto').sha256('late@example.test')), undefined, 'nothing written over the cap');
  assert.ok(ctx._.logs.some((l) => l[0] === 'W' && /day cap/.test(l[1])), 'the cap warns in the logs');
  // the join cap is full, and leaving still works: its own counter
  assert.equal((await L.handleLeave(ctx, { ...post({ email: 'p0@example.test' }), ip: '198.51.100.9' })).status, 200, 'leave works while the join cap is full');
  assert.equal(ctx._.db.read('waitlist/' + require('../lib/crypto').sha256('p0@example.test')), undefined, 'and the address is gone');
  assert.equal((await L.handleLeave(ctx, { ...post({ email: 'p1@example.test' }), ip: '198.51.100.10' })).status, 200);
  assert.equal((await L.handleLeave(ctx, { ...post({ email: 'p2@example.test' }), ip: '198.51.100.11' })).status, 429, 'the leave cap is its own');
  ctx._.clock.t += 86400e3; assert.equal((await L.handleWaitlist(ctx, { ...post({ email: 'late@example.test' }), ip: '198.51.100.7' })).status, 200, 'a day later it works again');
  assert.equal(L.LIMITS.waitDayCap, 10000, 'the join default'); assert.equal(L.LIMITS.leaveDayCap, 2000, 'the leave default');
});
test('waitlist: reaching a cap raises the owner alert (ops alert waitlist.cap), once per instance per 10 minutes, not on every refused request', async () => {
  reset(); L._alerted.join = 0; L._alerted.leave = 0; const ctx = testCtx({ flags: { waitlistDayCap: 1, waitlistLeaveDayCap: 1 } });
  assert.equal((await L.handleWaitlist(ctx, { ...post({ email: 'a@example.test' }), ip: '198.51.100.1' })).status, 200);
  assert.equal(ctx._.db.read('ops/alerts/items/waitlist.cap'), undefined, 'no alert under the cap');
  for (let i = 0; i < 5; i++) assert.equal((await L.handleWaitlist(ctx, { ...post({ email: `f${i}@example.test` }), ip: `198.51.100.${20 + i}` })).status, 429);
  const al = ctx._.db.read('ops/alerts/items/waitlist.cap'); assert.equal(al.open, true); assert.equal(al.count, 1, 'one alert for the whole flood');
  assert.ok(ctx._.logs.some((l) => l[0] === 'E' && /ops alert/.test(l[1])), 'the ERROR line Cloud Logging pages on');
  assert.ok(!JSON.stringify(ctx._.logs).includes('example.test'), 'no address in any log or alert');
  ctx._.clock.t += 10 * 60000; await L.handleWaitlist(ctx, { ...post({ email: 'g@example.test' }), ip: '198.51.100.40' });
  assert.equal(ctx._.db.read('ops/alerts/items/waitlist.cap').count, 2, 'raised again after 10 minutes');
  assert.equal((await L.handleLeave(ctx, { ...post({ email: 'a@example.test' }), ip: '198.51.100.2' })).status, 200);
  assert.equal((await L.handleLeave(ctx, { ...post({ email: 'b@example.test' }), ip: '198.51.100.3' })).status, 429);
  assert.equal(ctx._.db.read('ops/alerts/items/waitlist.cap').count, 3, 'the leave cap alerts too');
  assert.ok(require('../adapters/resend').OPS_TITLES['waitlist.cap'], 'the alert email has a title');
});
