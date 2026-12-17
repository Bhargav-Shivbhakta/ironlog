'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { testCtx } = require('./support/ctx');
const { make, hasOpenssl } = require('./support/applechain');
const apple = require('../billing/apple');
const E = require('../billing/entitlements');
const skip = !hasOpenssl() && 'openssl not available';
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const NOW = Math.floor(Date.now() / 1000) * 1000 + 120000; /* +2 min: openssl stamps notBefore at generation time */ const TOKEN = '8f1c6b52-0000-4000-8000-000000000001';

let chain; const secrets = (o = {}) => ({ APPLE_ROOT_SHA256: chain.rootFp, APPLE_BUNDLE_ID: 'app.example.hub', APPLE_PRODUCT_MAP: JSON.stringify({ 'hub.body.monthly': 'body', 'hub.all.monthly': 'everything' }), ...o });
const mk = (o) => { const ctx = testCtx({ t: NOW, secrets: secrets(o) }); ctx._.db.seed(`billingLinks/appleAcct_${TOKEN}`, { uid: 'u1' }); return ctx; };
const txn = (o = {}) => ({ transactionId: '2000001', originalTransactionId: '1000001', bundleId: 'app.example.hub', productId: 'hub.body.monthly', appAccountToken: TOKEN, purchaseDate: NOW, expiresDate: NOW + 30 * 86400e3, type: 'Auto-Renewable Subscription', environment: 'Production', signedDate: NOW, ...o });
const note = (type, o = {}) => chain.sign({ notificationType: type, subtype: o.subtype, notificationUUID: o.uuid || `uuid-${type}-${o.subtype || ''}`, version: '2.0', signedDate: o.at || NOW,
  data: { bundleId: o.bundleId || 'app.example.hub', environment: o.env || 'Production', signedTransactionInfo: chain.sign(txn(o.tx)), signedRenewalInfo: o.renewal ? chain.sign(o.renewal) : undefined } });

test('apple: set-up (build a test certificate chain)', { skip }, () => { chain = make(); assert.equal(chain.x5c.length, 3); });
test('apple: SUBSCRIBED grants Body to the uid behind appAccountToken; link by originalTransactionId stored', { skip }, async () => {
  const ctx = mk(); const r = await apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED', { subtype: 'INITIAL_BUY' }) }); assert.equal(r.outcome, 'applied');
  assert.equal(ctx._.db.read('entitlements/u1').effective.b, Math.floor((NOW + 30 * 86400e3) / 1000)); assert.equal(ctx._.db.read('billingLinks/apple_1000001').uid, 'u1');
});
test('apple: tampered payload, wrong alg, wrong chain, missing marker OIDs, foreign root are all refused and write nothing', { skip }, async () => {
  const ctx = mk(); const good = note('SUBSCRIBED'); const [h, p, s] = good.split('.');
  const forged = JSON.parse(Buffer.from(p, 'base64url')); forged.notificationType = 'DID_RENEW'; const tampered = `${h}.${Buffer.from(JSON.stringify(forged)).toString('base64url')}.${s}`;
  assert.equal(await code(apple.handleNotification(ctx, { signedPayload: tampered })), 'billing.badSignature');
  assert.equal(await code(apple.handleNotification(ctx, { signedPayload: chain.sign({ a: 1 }, { alg: 'none' }) })), 'billing.badSignature');
  const other = make(); assert.equal(await code(apple.handleNotification(ctx, { signedPayload: other.sign({ notificationType: 'SUBSCRIBED', notificationUUID: 'x', data: {} }) })), 'billing.badSignature', 'chain not rooted in the pinned root');
  const noOid = make({ omitLeafOid: true }); const c2 = testCtx({ t: NOW, secrets: secrets({ APPLE_ROOT_SHA256: noOid.rootFp }) });
  assert.equal(await code(apple.handleNotification(c2, { signedPayload: noOid.sign({ notificationType: 'SUBSCRIBED', notificationUUID: 'x', data: {} }) })), 'billing.badSignature');
  const noInter = make({ omitInterOid: true }); const c3 = testCtx({ t: NOW, secrets: secrets({ APPLE_ROOT_SHA256: noInter.rootFp }) });
  assert.equal(await code(apple.handleNotification(c3, { signedPayload: noInter.sign({ notificationType: 'SUBSCRIBED', notificationUUID: 'x', data: {} }) })), 'billing.badSignature');
  assert.equal(await code(apple.handleNotification(ctx, { signedPayload: 'a.b' })), 'billing.badSignature'); assert.equal(await code(apple.handleNotification(ctx, { signedPayload: undefined })), 'billing.badSignature');
  assert.equal(ctx._.db.paths('entitlements').length, 0);
});
test('apple: expired certificates are refused (clock moved 20 years)', { skip }, async () => {
  const ctx = mk(); ctx._.clock.t += 20 * 365 * 86400e3; assert.equal(await code(apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED') })), 'billing.badSignature');
});
test('apple: wrong bundle id and sandbox-in-production are refused; sandbox allowed when APPLE_ENV=sandbox', { skip }, async () => {
  const ctx = mk(); assert.equal(await code(apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED', { bundleId: 'evil.app' }) })), 'billing.badSignature');
  assert.equal(await code(apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED', { env: 'Sandbox' }) })), 'billing.badSignature');
  const sb = mk({ APPLE_ENV: 'sandbox' }); assert.equal((await apple.handleNotification(sb, { signedPayload: note('SUBSCRIBED', { env: 'Sandbox' }) })).outcome, 'applied');
  const off = testCtx({ t: NOW, secrets: { APPLE_ROOT_SHA256: chain.rootFp } }); assert.equal(await code(apple.handleNotification(off, { signedPayload: note('SUBSCRIBED') })), 'billing.off');
});
test('apple: REFUND ends at once; REVOKE too; repeat uuid ignored; older event cannot undo', { skip }, async () => {
  const ctx = mk(); await apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED', { at: NOW }) });
  const r = await apple.handleNotification(ctx, { signedPayload: note('REFUND', { at: NOW + 1000 }) }); assert.equal(r.outcome, 'applied'); assert.equal(ctx._.db.read('entitlements/u1').effective.b, 0); assert.equal(ctx._.claims.u1.ent.b, 0);
  assert.equal((await apple.handleNotification(ctx, { signedPayload: note('REFUND', { at: NOW + 1000 }) })).duplicate, true);
  const late = await apple.handleNotification(ctx, { signedPayload: note('DID_RENEW', { at: NOW + 500, uuid: 'late' }) }); assert.equal(late.outcome, 'stale'); assert.equal(ctx._.db.read('entitlements/u1').effective.b, 0);
  const c2 = mk(); await apple.handleNotification(c2, { signedPayload: note('SUBSCRIBED') }); await apple.handleNotification(c2, { signedPayload: note('REVOKE', { at: NOW + 5 }) }); assert.equal(c2._.db.read('entitlements/u1').effective.b, 0);
});
test('apple: billing retry with grace, grace expired, auto-renew off, expired', { skip }, async () => {
  const ctx = mk(); await apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED') });
  await apple.handleNotification(ctx, { signedPayload: note('DID_FAIL_TO_RENEW', { subtype: 'GRACE_PERIOD', at: NOW + 1, renewal: { gracePeriodExpiresDate: NOW + 16 * 86400e3 } }) });
  assert.equal(ctx._.db.read('entitlements/u1').subs.apple_1000001.status, 'past_due'); assert.equal(ctx._.db.read('users/u1/account/entitlement').status, 'past_due');
  assert.ok(ctx._.db.read('entitlements/u1').effective.b >= Math.floor((NOW + 16 * 86400e3) / 1000));
  await apple.handleNotification(ctx, { signedPayload: note('GRACE_PERIOD_EXPIRED', { at: NOW + 2 }) }); assert.equal(ctx._.db.read('entitlements/u1').subs.apple_1000001.status, 'on_hold');
  await apple.handleNotification(ctx, { signedPayload: note('DID_CHANGE_RENEWAL_STATUS', { subtype: 'AUTO_RENEW_DISABLED', at: NOW + 3 }) }); assert.equal(ctx._.db.read('entitlements/u1').subs.apple_1000001.status, 'canceled'); assert.ok(ctx._.db.read('entitlements/u1').effective.b > Math.floor(NOW / 1000));
  await apple.handleNotification(ctx, { signedPayload: note('EXPIRED', { subtype: 'VOLUNTARY', at: NOW + 4 }) }); assert.equal(ctx._.db.read('entitlements/u1').subs.apple_1000001.status, 'expired');
});
test('apple: unknown product, unknown account, TEST and consumption notifications change nothing', { skip }, async () => {
  const ctx = mk(); assert.equal((await apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED', { tx: { productId: 'x.unknown' } }) })).outcome, 'unknown-product');
  assert.equal((await apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED', { tx: { appAccountToken: 'ffffffff-0000-4000-8000-000000000000', originalTransactionId: '9' }, uuid: 'n2' }) })).outcome, 'unlinked');
  assert.equal((await apple.handleNotification(ctx, { signedPayload: note('CONSUMPTION_REQUEST', { uuid: 'n3' }) })).outcome, 'ignored');
  assert.equal((await apple.handleNotification(ctx, { signedPayload: chain.sign({ notificationType: 'TEST', notificationUUID: 'n4' }) })).outcome, 'ignored'); assert.equal(ctx._.db.paths('entitlements').length, 0);
});
test('apple: same originalTransactionId arriving for a second account is not moved', { skip }, async () => {
  const ctx = mk(); await apple.handleNotification(ctx, { signedPayload: note('SUBSCRIBED') });
  ctx._.db.seed('billingLinks/appleAcct_8f1c6b52-0000-4000-8000-0000000000bb', { uid: 'u2' });
  const r = await apple.handleNotification(ctx, { signedPayload: note('DID_RENEW', { tx: { appAccountToken: '8f1c6b52-0000-4000-8000-0000000000bb' }, uuid: 'n9' }) }); assert.equal(r.outcome, 'conflict'); assert.equal(ctx._.db.read('entitlements/u2'), undefined);
});
test('apple: refreshEntitlement verifies the signed transaction; foreign account refused; Server API re-check decides status', { skip }, async () => {
  const ctx = mk(); const r = await apple.refreshEntitlement(ctx, 'u1', { signedTransaction: chain.sign(txn()) }); assert.equal(r.outcome, 'applied');
  assert.equal(await code(apple.refreshEntitlement(ctx, 'u2', { signedTransaction: chain.sign(txn()) })), 'billing.alreadyUsed');
  assert.equal(await code(apple.refreshEntitlement(ctx, 'u1', { signedTransaction: chain.sign(txn(), { alg: 'ES384' }) })), 'billing.badSignature');
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const key = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const resp = { data: [{ lastTransactions: [{ originalTransactionId: '1000001', status: 2, signedTransactionInfo: chain.sign(txn({ expiresDate: NOW - 1000 })) }] }] };
  const c2 = testCtx({ t: NOW, secrets: secrets({ APPLE_PRIVATE_KEY: key, APPLE_KEY_ID: 'K1', APPLE_ISSUER_ID: 'I1' }), responses: [{ json: resp }] }); c2._.db.seed(`billingLinks/appleAcct_${TOKEN}`, { uid: 'u1' });
  await apple.refreshEntitlement(c2, 'u1', { signedTransaction: chain.sign(txn()) }); assert.equal(c2._.db.read('entitlements/u1').subs.apple_1000001.status, 'expired');
  assert.match(c2._.calls[0].url, /api\.storekit\.itunes\.apple\.com\/inApps\/v1\/subscriptions\/1000001/); assert.match(c2._.calls[0].init.headers.authorization, /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
  const c3 = testCtx({ t: NOW, secrets: secrets({ APPLE_PRIVATE_KEY: key, APPLE_KEY_ID: 'K1', APPLE_ISSUER_ID: 'I1' }), responses: [{ status: 503 }, { status: 503 }] }); c3._.db.seed(`billingLinks/appleAcct_${TOKEN}`, { uid: 'u1' });
  assert.equal(await code(apple.refreshEntitlement(c3, 'u1', { signedTransaction: chain.sign(txn()) })), 'billing.providerDown');
});
