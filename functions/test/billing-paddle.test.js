'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { testCtx } = require('./support/ctx');
const paddle = require('../billing/paddle');
const E = require('../billing/entitlements');
const fx = require('./fixtures/paddle');

const SECRET = 'pdl_ntfset_test_secret';
const base = (o = {}) => testCtx({ secrets: { PADDLE_WEBHOOK_SECRET: SECRET, PADDLE_PRICE_MAP: JSON.stringify({ pri_body: 'body', pri_all: 'everything', pri_day: 'day' }), ...o.secrets }, responses: o.responses });
const sign = (ctx, raw, ts = Math.floor(ctx.now() / 1000), secret = SECRET) => `ts=${ts};h1=${crypto.createHmac('sha256', secret).update(`${ts}:${raw}`).digest('hex')}`;
const send = (ctx, ev, sig) => { const raw = JSON.stringify(ev); return paddle.handleWebhook(ctx, { signature: sig === undefined ? sign(ctx, raw) : sig, rawBody: raw }); };
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const link = (ctx, uid = 'u1') => ctx._.db.seed('billingLinks/billingId_bid_sample', { uid, kind: 'billingId' });
const secs = (s) => Math.floor(Date.parse(s) / 1000);

test('paddle: valid signed subscription.created grants Body until period end, writes copy + claim + link', async () => {
  const ctx = base(); link(ctx);
  const r = await send(ctx, fx.sub()); assert.equal(r.outcome, 'applied');
  const ent = ctx._.db.read('entitlements/u1'); assert.equal(ent.effective.b, secs('2027-01-17T12:00:00Z')); assert.equal(ent.effective.d, 0);
  assert.equal(ctx._.db.read('users/u1/account/entitlement').plan, 'b');
  assert.equal(ctx._.claims.u1.ent.b, Math.floor(ctx.now() / 1000) + 7 * 86400, 'claim capped at 7 days ahead');
  assert.equal(ctx._.db.read('billingLinks/paddle_sub_01h00000000000000000001').uid, 'u1');
});
test('paddle: bad signature -> billing.badSignature and nothing written; tampered body; wrong secret', async () => {
  const ctx = base(); link(ctx); const ev = fx.sub();
  assert.equal(await code(send(ctx, ev, 'ts=1;h1=00')), 'billing.stale');
  assert.equal(await code(send(ctx, ev, `ts=${Math.floor(ctx.now() / 1000)};h1=deadbeef`)), 'billing.badSignature');
  assert.equal(await code(send(ctx, ev, sign(ctx, JSON.stringify(ev), undefined, 'other'))), 'billing.badSignature');
  const raw = JSON.stringify(ev); const sig = sign(ctx, raw);
  assert.equal(await code(paddle.handleWebhook(ctx, { signature: sig, rawBody: raw.replace('active', 'actiVe') })), 'billing.badSignature');
  assert.equal(await code(send(ctx, ev, '')), 'billing.badSignature'); assert.equal(await code(send(ctx, ev, null)), 'billing.badSignature');
  assert.equal(ctx._.db.read('entitlements/u1'), undefined); assert.equal(ctx._.db.paths('billingEvents').length, 0);
});
test('paddle: old timestamp refused (replay); two h1 values (secret rotation) accepted', async () => {
  const ctx = base(); link(ctx); const raw = JSON.stringify(fx.sub()); const now = Math.floor(ctx.now() / 1000);
  assert.equal(await code(paddle.handleWebhook(ctx, { signature: sign(ctx, raw, now - 60), rawBody: raw })), 'billing.stale');
  const good = sign(ctx, raw).split(';h1=')[1]; const sig = `ts=${now};h1=${'0'.repeat(64)};h1=${good}`;
  assert.equal((await paddle.handleWebhook(ctx, { signature: sig, rawBody: raw })).outcome, 'applied');
});
test('paddle: no secret configured -> billing.off (503), never grants', async () => {
  const ctx = testCtx(); assert.equal(await code(paddle.handleWebhook(ctx, { signature: 'ts=1;h1=a', rawBody: '{}' })), 'billing.off');
});
test('paddle: the same event twice changes nothing the second time', async () => {
  const ctx = base(); link(ctx); await send(ctx, fx.sub()); const v1 = ctx._.db.read('entitlements/u1').v;
  const again = await send(ctx, fx.sub()); assert.equal(again.duplicate, true); assert.equal(ctx._.db.read('entitlements/u1').v, v1);
});
test('paddle: a failed write lets the provider retry (event not marked done)', async () => {
  const ctx = base(); link(ctx); ctx._.db.failNextWrites = 0;
  const orig = ctx.auth.setClaims; let fails = 1; ctx.auth.setClaims = async (...a) => { if (fails-- > 0) throw new Error('down'); return orig(...a); };
  await assert.rejects(send(ctx, fx.sub())); const r = await send(ctx, fx.sub()); assert.equal(r.outcome, 'applied'); assert.ok(ctx._.claims.u1);
});
test('paddle: out of order. A late "renewed" cannot undo a newer refund', async () => {
  const ctx = base(); link(ctx); await send(ctx, fx.sub());
  await send(ctx, fx.adjustment({ at: '2026-12-18T09:00:00Z' })); assert.equal(ctx._.db.read('entitlements/u1').effective.b, 0);
  const late = await send(ctx, fx.sub({ event_id: 'evt_late', type: 'subscription.updated', at: '2026-12-17T20:00:00Z' })); assert.equal(late.outcome, 'stale');
  assert.equal(ctx._.db.read('entitlements/u1').effective.b, 0);
});
test('paddle: refund and chargeback end the bundle at once; partial or pending adjustments do not', async () => {
  const ctx = base(); link(ctx); await send(ctx, fx.sub());
  assert.equal((await send(ctx, fx.adjustment({ event_id: 'a1', type: 'partial', at: '2026-12-18T09:00:00Z' }))).outcome, 'ignored');
  assert.equal((await send(ctx, fx.adjustment({ event_id: 'a2', status: 'pending_approval', at: '2026-12-18T09:00:00Z' }))).outcome, 'ignored');
  assert.ok(ctx._.db.read('entitlements/u1').effective.b > 0);
  assert.equal((await send(ctx, fx.adjustment({ event_id: 'a3', action: 'chargeback', at: '2026-12-18T10:00:00Z' }))).outcome, 'refunded');
  assert.equal(ctx._.db.read('entitlements/u1').effective.b, 0); assert.equal(ctx._.claims.u1.ent.b, 0);
});
test('paddle: payment failed -> past_due keeps access for 7 days of grace, then ends; recovery restores', async () => {
  const ctx = base(); link(ctx); await send(ctx, fx.sub({ ends: '2026-12-17T11:00:00Z' }));
  await send(ctx, fx.sub({ event_id: 'pd', type: 'subscription.past_due', status: 'past_due', at: '2026-12-17T12:00:00Z', ends: '2026-12-17T11:00:00Z' }));
  const ent = ctx._.db.read('entitlements/u1'); assert.equal(ent.subs.paddle_sub_01h00000000000000000001.status, 'past_due');
  assert.equal(ent.effective.b, Math.floor((Date.parse('2026-12-17T12:00:00Z') + 7 * 86400e3) / 1000)); assert.equal(ctx._.db.read('users/u1/account/entitlement').status, 'past_due');
  await send(ctx, fx.sub({ event_id: 'ok', type: 'subscription.updated', at: '2026-12-19T00:00:00Z', ends: '2027-01-19T00:00:00Z' })); assert.equal(ctx._.db.read('entitlements/u1').effective.b, secs('2027-01-19T00:00:00Z'));
  // grace over: the sweep removes the claim
  await send(ctx, fx.sub({ event_id: 'pd2', type: 'subscription.past_due', status: 'past_due', at: '2026-12-20T00:00:00Z', ends: '2026-12-20T00:00:00Z' }));
  ctx._.clock.t += 11 * 86400e3; await E.sweep(ctx); assert.ok(ctx._.db.read('entitlements/u1').effective.b * 1000 < ctx.now()); assert.equal(ctx._.claims.u1.ent.b, 0, 'claim removed after grace');
});
test('paddle: scheduled cancel keeps access to period end (status canceled); canceled status ends it', async () => {
  const ctx = base(); link(ctx); await send(ctx, fx.sub({ cancelAt: '2027-01-17T12:00:00Z' }));
  assert.equal(ctx._.db.read('entitlements/u1').subs.paddle_sub_01h00000000000000000001.status, 'canceled'); assert.ok(ctx._.db.read('entitlements/u1').effective.b > 0);
  await send(ctx, fx.sub({ event_id: 'c', type: 'subscription.canceled', status: 'canceled', at: '2027-01-17T12:00:01Z' })); assert.equal(ctx._.db.read('entitlements/u1').effective.b, 0);
});
test('paddle: Everything grants all three bundles; unknown price and unlinked events change nothing', async () => {
  const ctx = base(); link(ctx); await send(ctx, fx.sub({ price: 'pri_all' })); const e = ctx._.db.read('entitlements/u1').effective; assert.ok(e.b && e.d && e.h);
  const c2 = base(); link(c2, 'u2'); assert.equal((await send(c2, fx.sub({ price: 'pri_unknown' }))).outcome, 'unknown-price'); assert.equal(c2._.db.read('entitlements/u2'), undefined);
  const c3 = base(); assert.equal((await send(c3, fx.sub())).outcome, 'unlinked'); assert.equal(c3._.db.paths('entitlements').length, 0);
});
test('paddle: with an API key the subscription is re-read; Paddle API wins over the webhook body; API down -> error so Paddle retries', async () => {
  const live = { data: { id: 'sub_01h00000000000000000001', status: 'canceled', customer_id: 'ctm_1' } };
  const ctx = base({ secrets: { PADDLE_API_KEY: 'pdl_test_key' }, responses: [{ status: 200, json: live }] }); link(ctx);
  await send(ctx, fx.sub()); assert.equal(ctx._.db.read('entitlements/u1').effective.b, 0, 'body said active, API said canceled');
  assert.match(ctx._.calls[0].url, /sandbox-api\.paddle\.com\/subscriptions\/sub_/); assert.equal(ctx._.calls[0].init.headers.authorization, 'Bearer pdl_test_key');
  const c2 = base({ secrets: { PADDLE_API_KEY: 'k' }, responses: [{ status: 503 }, { status: 503 }] }); link(c2);
  assert.equal(await code(send(c2, fx.sub())), 'billing.providerDown'); assert.equal(c2._.db.read('entitlements/u1'), undefined);
  c2._.queue.push({ status: 200, json: { data: { ...fx.sub().data } } }); assert.equal((await send(c2, fx.sub())).outcome, 'applied', 'retry works');
});
test('paddle: Everything covers the household partner; payer lapse ends the partner at the same time', async () => {
  const ctx = base(); link(ctx); ctx._.db.seed('users/u1', { householdId: 'h1' }); ctx._.db.seed('households/h1/members/u1', {}); ctx._.db.seed('households/h1/members/u2', {});
  await send(ctx, fx.sub({ price: 'pri_all' })); const p = ctx._.db.read('entitlements/u2'); assert.ok(p.effective.b > 0 && p.grants.household.grantedBy === 'u1');
  assert.ok(ctx._.db.read('households/h1').ent.h > 0); assert.ok(ctx._.claims.u2.ent.d > 0);
  await send(ctx, fx.adjustment({ at: '2026-12-18T09:00:00Z' })); assert.equal(ctx._.db.read('entitlements/u2').effective.b, 0); assert.equal(ctx._.db.read('households/h1').ent.b, 0);
  const c2 = base(); link(c2, 'u3'); c2._.db.seed('users/u3', { householdId: 'h2' }); c2._.db.seed('households/h2/members/u3', {}); c2._.db.seed('households/h2/members/u4', {});
  await send(c2, fx.sub({ price: 'pri_body' })); assert.equal(c2._.db.read('entitlements/u4'), undefined, 'a Body plan does not cover the partner');
});
test('trial: once per account, 14 days, all bundles; second call refused', async () => {
  const ctx = base(); const r = await E.startTrial(ctx, 'u9'); assert.equal(r.trialEnd, ctx.now() + 14 * 86400e3);
  assert.equal(ctx._.db.read('users/u9/account/entitlement').status, 'trialing'); assert.equal(await code(E.startTrial(ctx, 'u9')), 'billing.alreadyUsed');
  ctx._.clock.t += 15 * 86400e3; await E.sweep(ctx); assert.equal(ctx._.claims.u9.ent.b, 0, 'trial claim removed at the end');
});
test('two accounts: a purchase seen on a second account is not moved silently', async () => {
  const ctx = base(); const a = await E.linkOnce(ctx, 'apple', 'otx1', 'uA'); assert.equal(a.created, true);
  const b = await E.linkOnce(ctx, 'apple', 'otx1', 'uB'); assert.equal(b.conflict, true); assert.equal(b.uid, 'uA');
});
test('portal and billing ids: random per account, stable; portal needs a customer', async () => {
  const ctx = base({ secrets: { PADDLE_API_KEY: 'k' }, responses: [{ json: { data: fx.sub().data } }, { json: { data: { urls: { general: { overview: 'https://portal.example/x' } } } } }] });
  const a = await paddle.newBillingId(ctx, 'u1'); const b = await paddle.newBillingId(ctx, 'u1'); assert.equal(a.billingId, b.billingId); assert.ok(!a.billingId.includes('u1'));
  assert.equal(await code(paddle.portalLink(ctx, 'u1')), 'not.found');
  link(ctx); await send(ctx, fx.sub()); assert.equal((await paddle.portalLink(ctx, 'u1')).url, 'https://portal.example/x');
});
