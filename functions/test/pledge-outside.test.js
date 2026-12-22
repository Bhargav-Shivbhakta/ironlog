'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx');
const S = require('../pledge/stakes'), strava = require('../adapters/strava');

const charity = { id: 'c1', name: 'Example Charity', account: 'acct_1' };
const on = (extra = {}, key = 'sk_test_x') => ({ secrets: { STRIPE_SECRET_KEY: key }, flags: { adapters: { stripe: { enabled: true, charities: [charity], returnUrl: 'https://example.test/pledge', ...extra } } } });
const pledge = (o = {}) => ({ start: '2026-12-01', length: 10, misses: 1, days: [0, 1, 2, 3, 4, 5, 6], log: {}, ...o });
const stake = { uid: 'u', pledgeId: 'p', amount: 500, currency: 'gbp', account: 'acct_1', customer: 'cus_1', status: 'armed', armedAt: 0 };
const seed = (ctx, p) => { ctx._.db.seed('users/u/pledges/p', p); ctx._.db.seed('stakes/u_p', stake); ctx._.db.seed('stakeCustomers/u', { customer: 'cus_1', method: 'pm_1' }); };

test('verdict: rest days and pauses are never misses; a doubt goes to the person', () => {
  assert.equal(S.verdict(pledge(), '2026-12-22').state, 'failed');
  assert.equal(S.verdict(pledge(), '2026-12-12').state, 'failing');                                   // grace: ticks may still be syncing
  const log = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, 1]));
  assert.equal(S.verdict(pledge({ log }), '2026-12-22').state, 'release');
  assert.equal(S.verdict(pledge({ pauses: [{ from: '2026-12-01', to: '2026-12-31' }] }), '2026-12-22').state, 'open');
  assert.equal(S.verdict(null, '2026-12-22').state, 'release'); assert.equal(S.verdict(pledge({ mode: 'perweek' }), '2026-12-22').state, 'release');
});
test('no money moves unless every lock is open', async () => {
  for (const o of [{}, on({ enabled: false }), on({}, 'sk_live_x'), on({ liveApproved: false }, 'rk_live_x'), on({ charities: [] })]) {
    const ctx = testCtx(o); seed(ctx, pledge());
    assert.deepEqual(await S.status(ctx, 'u', { pledgeId: 'p' }), { ready: false }); await assert.rejects(S.arm(ctx, 'u', { pledgeId: 'p', amount: 500 }), { code: 'stake.off' });
    assert.equal((await S.sweep(ctx, [stake])).off, true); assert.equal(ctx._.calls.length, 0);
  }
});
test('a failed pledge is charged once, with a fixed idempotency key; a kept one is released', async () => {
  const ctx = testCtx({ ...on(), t: Date.UTC(2026, 11, 22), responses: [{ json: { id: 'pi_1', status: 'succeeded' } }] }); seed(ctx, pledge());
  assert.deepEqual(await S.sweep(ctx, [stake]), { charged: 1, released: 0 });
  assert.equal(ctx._.calls[0].init.headers['idempotency-key'], 'stake_u_p'); assert.match(ctx._.calls[0].init.body, /transfer_data%5Bdestination%5D=acct_1/);
  const after = (await ctx._.db.doc('stakes/u_p').get()).data(); assert.equal(after.status, 'charged');
  assert.deepEqual(await S.sweep(ctx, [after]), { charged: 0, released: 0 });
});
test('a stake cannot be dropped after a miss, except on its first day', async () => {
  const ctx = testCtx({ ...on(), t: Date.UTC(2026, 11, 5) }); seed(ctx, pledge());
  await assert.rejects(S.cancel(ctx, 'u', { pledgeId: 'p' }), { code: 'stake.badRequest' });
  ctx._.db.seed('stakes/u_p', { ...stake, armedAt: Date.UTC(2026, 11, 5) - 1000 }); assert.deepEqual(await S.cancel(ctx, 'u', { pledgeId: 'p' }), { ok: true });
});
test('Strava is off without keys, and gives only dates', async () => {
  await assert.rejects(strava.days(testCtx(), 'u', { from: '2026-12-01' }), { code: 'strava.off' });
  const secrets = { STRAVA_CLIENT_ID: '1', STRAVA_CLIENT_SECRET: 's', STRAVA_REDIRECT_URI: 'https://example.test/', ENC_KEY_1: Buffer.alloc(32, 1).toString('base64') };
  const ctx = testCtx({ secrets, flags: { adapters: { strava: { enabled: true } } }, responses: [{ json: { access_token: 'a', refresh_token: 'r', expires_at: 4102444800 } }, { json: [{ start_date_local: '2026-12-20T07:00:00Z', name: 'secret route' }] }] });
  const { url } = await strava.connect(ctx, 'u'); const state = new URL(url).searchParams.get('state');
  await assert.rejects(strava.exchange(ctx, 'other', { code: 'c', state }), { code: 'strava.badRequest' }); await strava.exchange(ctx, 'u', { code: 'c', state });
  assert.deepEqual(await strava.days(ctx, 'u', { from: '2026-12-01' }), { days: ['2026-12-20'] });
});
