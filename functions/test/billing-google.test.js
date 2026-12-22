'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx');
const google = require('../billing/google');
const { sha256 } = require('../lib/crypto');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const PKG = 'app.example.hub'; const TOKEN = 'tok_sample_AAA'; const ACCT = 'obf-acct-1';
const secrets = { GOOGLE_PACKAGE_NAME: PKG, GOOGLE_PRODUCT_MAP: JSON.stringify({ 'hub_body': 'body', 'hub_all': 'everything' }), GOOGLE_PUSH_AUDIENCE: 'aud', GOOGLE_PUSH_SA: 'push@x.iam.test' };
const oidc = { verify: async (h, o) => (h === 'Bearer good' && o.audience === 'aud' && o.email === 'push@x.iam.test' ? { sub: 'x' } : null) };
const purchase = (o = {}) => ({ kind: 'androidpublisher#subscriptionPurchaseV2', subscriptionState: o.state || 'SUBSCRIPTION_STATE_ACTIVE', acknowledgementState: o.ack || 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED', startTime: '2026-12-17T10:00:00Z',
  lineItems: [{ productId: o.productId || 'hub_body', expiryTime: o.expiry || '2027-01-17T10:00:00Z', autoRenewingPlan: { autoRenewEnabled: o.auto !== false } }], externalAccountIdentifiers: o.noAcct ? {} : { obfuscatedExternalAccountId: ACCT }, linkedPurchaseToken: o.linked });
const push = (n, id = 'm1') => ({ message: { messageId: id, data: Buffer.from(JSON.stringify({ version: '1.0', packageName: PKG, eventTimeMillis: String(Date.UTC(2026, 11, 17, 12)), ...n })).toString('base64') } });
const sub = (type, token = TOKEN) => ({ subscriptionNotification: { version: '1.0', notificationType: type, purchaseToken: token } });
const mk = (responses = []) => { const ctx = testCtx({ secrets, responses, oidc, googleToken: async () => 'ya29.test' }); ctx._.db.seed(`billingLinks/googleAcct_${ACCT}`, { uid: 'u1' }); return ctx; };
const h = (ctx, n, id, auth = 'Bearer good') => google.handlePush(ctx, { authorization: auth, body: push(n, id) });

test('google: push without the right identity is rejected and nothing is fetched or written', async () => {
  const ctx = mk(); assert.equal(await code(h(ctx, sub(4), 'm1', 'Bearer wrong')), 'billing.badSignature'); assert.equal(await code(h(ctx, sub(4), 'm1', null)), 'billing.badSignature');
  assert.equal(ctx._.calls.length, 0); assert.equal(ctx._.db.paths('entitlements').length, 0);
  const off = testCtx({ oidc }); assert.equal(await code(google.handlePush(off, { authorization: 'Bearer good', body: push(sub(4)) })), 'billing.off');
});
test('google: SUBSCRIPTION_PURCHASED fetches the purchase, grants Body, acknowledges once', async () => {
  const ctx = mk([{ json: purchase({ ack: 'ACKNOWLEDGEMENT_STATE_PENDING' }) }, { json: {} }]); const r = await h(ctx, sub(4)); assert.equal(r.outcome, 'applied');
  assert.match(ctx._.calls[0].url, /purchases\/subscriptionsv2\/tokens\/tok_sample_AAA$/); assert.equal(ctx._.calls[0].init.headers.authorization, 'Bearer ya29.test');
  assert.match(ctx._.calls[1].url, /purchases\/subscriptions\/hub_body\/tokens\/tok_sample_AAA:acknowledge$/); assert.equal(ctx._.calls[1].init.method, 'POST');
  assert.equal(ctx._.db.read('entitlements/u1').effective.b, Math.floor(Date.parse('2027-01-17T10:00:00Z') / 1000));
  assert.equal((await h(ctx, sub(4))).duplicate, true); assert.equal(ctx._.calls.length, 2, 'repeat delivery does not fetch or acknowledge again');
});
test('google: purchase not found by the API -> no grant; API down or bad credentials -> error so Pub/Sub retries', async () => {
  const ctx = mk([{ status: 404, json: { error: { code: 404 } } }]); assert.equal((await h(ctx, sub(4))).outcome, 'not-found'); assert.equal(ctx._.db.paths('entitlements').length, 0);
  const c2 = mk([{ status: 403 }, { status: 403 }]); assert.equal(await code(h(c2, sub(4))), 'billing.providerDown');
  const c3 = mk([{ status: 503 }, { status: 503 }]); assert.equal(await code(h(c3, sub(2), 'm9')), 'billing.providerDown');
  c3._.queue.push({ json: purchase() }); assert.equal((await h(c3, sub(2), 'm9')).outcome, 'applied', 'the retry works');
});
test('google: states map to status: grace, hold, cancelled-but-paid, expired; pending changes nothing', async () => {
  const cases = [['SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'past_due'], ['SUBSCRIPTION_STATE_ON_HOLD', 'on_hold'], ['SUBSCRIPTION_STATE_CANCELED', 'canceled'], ['SUBSCRIPTION_STATE_EXPIRED', 'expired']];
  for (const [state, want] of cases) { const ctx = mk([{ json: purchase({ state }) }]); await h(ctx, sub(3), `m-${state}`); assert.equal(ctx._.db.read('entitlements/u1').subs[`google_${sha256(TOKEN)}`].status, want, state); }
  const p = mk([{ json: purchase({ state: 'SUBSCRIPTION_STATE_PENDING' }) }]); assert.equal((await h(p, sub(4))).outcome, 'ignored-state');
  const a = mk([{ json: purchase({ auto: false }) }]); await h(a, sub(3)); assert.equal(a._.db.read('entitlements/u1').subs[`google_${sha256(TOKEN)}`].status, 'canceled');
});
test('google: voided purchase (refund) ends the bundle; test notification and wrong package are handled', async () => {
  const ctx = mk([{ json: purchase() }]); await h(ctx, sub(4)); const r = await h(ctx, { voidedPurchaseNotification: { purchaseToken: TOKEN, orderId: 'GPA.1', productType: 1, refundType: 1 } }, 'm2');
  assert.equal(r.outcome, 'refunded'); assert.equal(ctx._.db.read('entitlements/u1').effective.b, 0); assert.equal(ctx._.claims.u1.ent.b, 0);
  assert.equal((await h(ctx, { testNotification: { version: '1.0' } }, 'm3')).outcome, 'test');
  const body = push(sub(4), 'm4'); const bad = JSON.parse(Buffer.from(body.message.data, 'base64')); bad.packageName = 'evil.pkg'; body.message.data = Buffer.from(JSON.stringify(bad)).toString('base64');
  assert.equal(await code(google.handlePush(ctx, { authorization: 'Bearer good', body })), 'billing.badSignature');
});
test('google: unknown account/product do not grant; an upgrade (linkedPurchaseToken) stays with the same person', async () => {
  const ctx = mk([{ json: purchase({ noAcct: true }) }]); assert.equal((await h(ctx, sub(4))).outcome, 'unlinked');
  const c2 = mk([{ json: purchase({ productId: 'other' }) }]); assert.equal((await h(c2, sub(4))).outcome, 'unknown-product');
  const c3 = mk([{ json: purchase() }, { json: purchase({ noAcct: true, linked: TOKEN, productId: 'hub_all' }) }]); await h(c3, sub(4)); await h(c3, sub(4, 'tok_new'), 'm7');
  assert.equal(c3._.db.read('billingLinks/google_' + sha256('tok_new')).uid, 'u1'); assert.ok(c3._.db.read('entitlements/u1').effective.h > 0);
});
test('google: refreshEntitlement from the app verifies against the API and the account link', async () => {
  const ctx = mk([{ json: purchase() }]); assert.equal((await google.refreshEntitlement(ctx, 'u1', { purchaseToken: TOKEN })).outcome, 'applied');
  const c2 = mk([{ json: purchase() }]); assert.equal(await code(google.refreshEntitlement(c2, 'u2', { purchaseToken: TOKEN })), 'billing.alreadyUsed');
  assert.equal(await code(google.refreshEntitlement(mk(), 'u1', { purchaseToken: 'x'.repeat(2000) })), 'input.invalid');
});
