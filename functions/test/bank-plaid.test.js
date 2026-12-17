'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { testCtx } = require('./support/ctx');
const plaid = require('../adapters/plaid'); const { tx, page, perr } = require('./fixtures/plaid'); const { sha256 } = require('../lib/crypto');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const ENV = { PLAID_CLIENT_ID: 'cid_sample', PLAID_SECRET: 'secret_sample_do_not_log', ENC_KEY_1: Buffer.alloc(32, 3).toString('base64') };
const mk = (responses = [], o = {}) => testCtx({ secrets: { ...ENV, ...o.secrets }, responses, flags: o.flags === undefined ? { adapters: { plaid: { enabled: true, env: 'sandbox' } } } : o.flags });
const link = async (ctx) => { ctx._.queue.unshift({ json: { access_token: 'access-sandbox-abc123-secret', item_id: 'item_1', request_id: 'r' } }); return plaid.exchange(ctx, 'u1', 'public-sandbox-0123456789abcdef', 'Sample Bank'); };

test('plaid: off until flag and keys exist; link token request shape (sandbox host, client id in body, no PII)', async () => {
  assert.equal(await code(plaid.createLinkToken(mk([], { flags: {} }), 'u1')), 'bank.off'); assert.equal(await code(plaid.createLinkToken(mk([], { secrets: { PLAID_SECRET: '' } }), 'u1')), 'bank.off');
  const ctx = mk([{ json: { link_token: 'link-sandbox-xyz', expiration: '2026-12-17T16:00:00Z', request_id: 'r' } }], { secrets: { PLAID_WEBHOOK_URL: 'https://hooks.example/plaid' } }); const r = await plaid.createLinkToken(ctx, 'u1'); assert.deepEqual(r, { linkToken: 'link-sandbox-xyz', expiration: '2026-12-17T16:00:00Z' });
  const c = ctx._.calls[0]; const b = JSON.parse(c.init.body); assert.equal(c.url, 'https://sandbox.plaid.com/link/token/create'); assert.equal(b.client_id, 'cid_sample'); assert.deepEqual(b.products, ['transactions']); assert.equal(b.webhook, 'https://hooks.example/plaid');
  assert.ok(b.user.client_user_id && !b.user.client_user_id.includes('u1'), 'opaque user id'); assert.ok(!JSON.stringify(ctx._.logs).includes('secret_sample'));
  const prod = mk([{ json: { link_token: 'l' } }], { flags: { adapters: { plaid: { enabled: true, env: 'production' } } } }); await plaid.createLinkToken(prod, 'u1'); assert.match(prod._.calls[0].url, /^https:\/\/production\.plaid\.com/);
});
test('plaid: public token exchange stores the access token ENCRYPTED, bound to the uid; bad token shape refused without a call', async () => {
  const ctx = mk(); assert.equal(await code(plaid.exchange(ctx, 'u1', 'nonsense')), 'input.invalid'); assert.equal(ctx._.calls.length, 0);
  const r = await link(ctx); assert.equal(r.itemId, 'u1_item_1'); const raw = JSON.stringify(ctx._.db.read('bankItems/u1_item_1')); assert.ok(!raw.includes('access-sandbox'), 'plaintext never stored'); assert.ok(!JSON.stringify(ctx._.logs).includes('access-sandbox'));
  assert.equal(JSON.parse(ctx._.calls[0].init.body).public_token, 'public-sandbox-0123456789abcdef');
});
test('plaid: transactions sync pages through cursors, normalises (negative = money out, minor units), writes the feed, then advances the cursor', async () => {
  const ctx = mk(); await link(ctx);
  ctx._.queue.push({ json: page({ added: [tx('t1', { amount: 12.34 }), tx('t2', { amount: -2500, name: 'PAYROLL', merchant: null })], cursor: 'c1', more: true }) }, { json: page({ added: [tx('t3', { pending: true })], modified: [tx('t1', { amount: 13 })], removed: [{ transaction_id: 'old' }], cursor: 'c2' }) });
  const r = await plaid.sync(ctx, 'u1', 'u1_item_1'); assert.deepEqual(r, { added: 3, modified: 1, removed: 1 });
  assert.equal(ctx._.db.read('users/u1/bankFeed/plaid_t2').amountMinor, 250000, 'income is positive'); assert.equal(ctx._.db.read('users/u1/bankFeed/plaid_t1').amountMinor, -1300, 'modified version wins');
  assert.equal(ctx._.db.read('users/u1/bankFeed/plaid_t2').name, 'PAYROLL'); assert.equal(ctx._.db.read('users/u1/bankFeed/plaid_old').removed, true); assert.equal(ctx._.db.read('users/u1/bankFeed/plaid_t3').pending, true);
  assert.equal(ctx._.db.read('bankItems/u1_item_1').cursor, 'c2'); assert.equal(JSON.parse(ctx._.calls[2].init.body).cursor, 'c1'); assert.equal(JSON.parse(ctx._.calls[1].init.body).access_token, 'access-sandbox-abc123-secret');
});
test('plaid: mutation during pagination restarts from the first cursor; other people cannot sync someone else\'s item', async () => {
  const ctx = mk(); await link(ctx); ctx._.db.seed('bankItems/u1_item_1', { ...ctx._.db.read('bankItems/u1_item_1'), cursor: 'start' });
  ctx._.queue.push({ json: page({ added: [tx('a')], cursor: 'p1', more: true }) }, perr(400, 'TRANSACTIONS_ERROR', 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION'), { json: page({ added: [tx('a'), tx('b')], cursor: 'end' }) });
  const r = await plaid.sync(ctx, 'u1', 'u1_item_1'); assert.equal(r.added, 2); assert.equal(JSON.parse(ctx._.calls[3].init.body).cursor, 'start', 'restart from the first cursor of the update');
  assert.equal(await code(plaid.sync(ctx, 'u2', 'u1_item_1')), 'not.found');
});
test('plaid: every error case maps to a plain code (bad key, rate limit, re-login, not ready, down, malformed, timeout)', async () => {
  const cases = [[perr(400, 'INVALID_INPUT', 'INVALID_API_KEYS'), 'bank.badKey', true], [perr(401, 'INVALID_INPUT', 'INVALID_CLIENT_ID'), 'bank.badKey', true], [perr(429, 'RATE_LIMIT_EXCEEDED', 'TRANSACTIONS_LIMIT'), 'bank.rateLimited', false], [perr(400, 'ITEM_ERROR', 'ITEM_LOGIN_REQUIRED'), 'bank.reauth', false],
    [perr(400, 'ITEM_ERROR', 'PRODUCT_NOT_READY'), 'bank.notReady', false], [perr(500, 'API_ERROR', 'INTERNAL_SERVER_ERROR'), 'bank.down', false], [perr(400, 'INSTITUTION_ERROR', 'INSTITUTION_DOWN'), 'bank.down', false], [perr(400, 'INVALID_REQUEST', 'INVALID_FIELD'), 'bank.badRequest', false],
    [{ status: 200, text: 'not json' }, 'bank.malformed', false], [{ status: 502 }, 'bank.down', false], [{ throw: 'AbortError' }, 'bank.down', false], [{ status: 200, json: { added: [] } }, 'bank.malformed', false]];
  for (const [resp, want, ours] of cases) { const ctx = mk(); await link(ctx); ctx._.queue.push(resp, resp); assert.equal(await code(plaid.sync(ctx, 'u1', 'u1_item_1')), want, JSON.stringify(resp.json || resp.text || resp.throw)); assert.equal(ctx._.logs.some((l) => l[0] === 'E' && l[1] === 'adapter fault'), ours, want); }
  const ctx = mk(); await link(ctx); ctx._.queue.push(perr(400, 'ITEM_ERROR', 'ITEM_LOGIN_REQUIRED')); await code(plaid.sync(ctx, 'u1', 'u1_item_1')); assert.equal(ctx._.db.read('bankItems/u1_item_1').status, 'reauth'); assert.equal(await code(plaid.sync(ctx, 'u1', 'u1_item_1')), 'bank.reauth', 'no more calls until they re-link'); assert.equal(ctx._.calls.length, 2);
  const lt = mk([perr(400, 'ITEM_ERROR', 'ITEM_LOGIN_REQUIRED')]); lt._.db.seed('bankItems/u1_item_1', { uid: 'u1', provider: 'plaid', access: require('../lib/crypto').encrypt(lt.secret, '1', 'access-x', 'u1'), itemId: 'item_1' }); assert.equal(await code(plaid.createLinkToken(lt, 'u1', { update: 'u1_item_1' })), 'bank.reauth');
});
test('plaid: update mode link token uses the stored access token (re-login); unlink removes at Plaid and locally', async () => {
  const ctx = mk(); await link(ctx); ctx._.queue.push({ json: { link_token: 'link-update' } }); await plaid.createLinkToken(ctx, 'u1', { update: 'u1_item_1' }); const b = JSON.parse(ctx._.calls[1].init.body); assert.equal(b.access_token, 'access-sandbox-abc123-secret'); assert.equal(b.products, undefined);
  ctx._.queue.push({ json: { request_id: 'r' } }); assert.deepEqual(await plaid.unlink(ctx, 'u1', 'u1_item_1'), { removed: true }); assert.match(ctx._.calls[2].url, /\/item\/remove$/); assert.equal(ctx._.db.read('bankItems/u1_item_1'), undefined);
  assert.equal(await code(plaid.unlink(ctx, 'u1', 'u1_item_1')), 'not.found');
});
// ---- webhooks ----
const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }); const JWK = publicKey.export({ format: 'jwk' });
const jwt = (raw, o = {}) => { const h = Buffer.from(JSON.stringify({ alg: o.alg || 'ES256', kid: 'kid1', typ: 'JWT' })).toString('base64url'); const p = Buffer.from(JSON.stringify({ iat: o.iat, request_body_sha256: o.hash || sha256(raw) })).toString('base64url');
  return `${h}.${p}.${crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key: o.key || privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`; };
const hook = { webhook_type: 'TRANSACTIONS', webhook_code: 'SYNC_UPDATES_AVAILABLE', item_id: 'item_1', initial_update_complete: true, historical_update_complete: true, environment: 'sandbox' };
test('plaid webhook: valid JWT queues a sync; wrong key, tampered body, old iat, wrong alg, missing header are all refused', async () => {
  const ctx = mk([{ json: { key: JWK, request_id: 'r' } }]); await link(ctx); ctx._.db.seed('entitlements/u1', { effective: { h: Math.floor(ctx.now() / 1000) + 99999 } }); const raw = JSON.stringify(hook); const iat = Math.floor(ctx.now() / 1000);
  assert.equal((await plaid.handleWebhook(ctx, { header: jwt(raw, { iat }), rawBody: raw })).outcome, 'queued'); assert.equal(ctx._.enq[0].data.uid, 'u1'); assert.ok(ctx._.db.read('caches/plaidKey_kid1'), 'key cached: second webhook needs no key call');
  const callsBefore = ctx._.calls.length; await plaid.handleWebhook(ctx, { header: jwt(raw, { iat }), rawBody: raw }); assert.equal(ctx._.calls.length, callsBefore);
  const other = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
  for (const [hdr, body, want] of [[jwt(raw, { iat, key: other }), raw, 'billing.badSignature'], [jwt(raw, { iat }), raw.replace('true', 'false'), 'billing.badSignature'], [jwt(raw, { iat: iat - 600 }), raw, 'billing.stale'], [jwt(raw, { iat, alg: 'HS256' }), raw, 'billing.badSignature'], [undefined, raw, 'billing.badSignature'], ['a.b', raw, 'billing.badSignature']])
    assert.equal(await code(plaid.handleWebhook(ctx, { header: hdr, rawBody: body })), want);
});
test('plaid webhook: lapsed Home bundle pauses the link and does not sync; login-required marks reauth; unknown item ignored', async () => {
  const ctx = mk([{ json: { key: JWK } }]); await link(ctx); const iat = Math.floor(ctx.now() / 1000); const send = (ev) => { const raw = JSON.stringify(ev); return plaid.handleWebhook(ctx, { header: jwt(raw, { iat }), rawBody: raw }); };
  assert.equal((await send(hook)).outcome, 'paused'); assert.equal(ctx._.db.read('bankItems/u1_item_1').status, 'paused'); assert.equal(ctx._.enq.length, 0);
  assert.equal((await send({ webhook_type: 'ITEM', webhook_code: 'ERROR', item_id: 'item_1', error: { error_code: 'ITEM_LOGIN_REQUIRED' } })).outcome, 'reauth'); assert.equal(ctx._.db.read('bankItems/u1_item_1').status, 'reauth');
  assert.equal((await send({ ...hook, item_id: 'nope' })).outcome, 'unknown-item'); assert.equal((await send({ webhook_type: 'AUTH', webhook_code: 'X', item_id: 'item_1' })).outcome, 'ignored');
});
test('plaid: self test is a sandbox link-token call', async () => { assert.deepEqual(await plaid.selfTest(mk([{ json: { link_token: 'l' } }])), { ok: true }); assert.equal((await plaid.selfTest(mk([perr(400, 'INVALID_INPUT', 'INVALID_API_KEYS')]))).code, 'bank.badKey'); });
