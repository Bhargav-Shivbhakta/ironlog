'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx'); const tl = require('../adapters/truelayer');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const ENV = { TL_CLIENT_ID: 'sandbox-sample-1', TL_CLIENT_SECRET: 'tl_secret_sample', TL_REDIRECT_URI: 'https://app.example/bank/return', ENC_KEY_1: Buffer.alloc(32, 5).toString('base64') };
const mk = (responses = [], flags) => testCtx({ secrets: ENV, responses, flags: flags || { adapters: { truelayer: { enabled: true, env: 'sandbox' } } } });
const tokens = { json: { access_token: 'eyJ.access.sample', expires_in: 3600, refresh_token: 'refresh-sample-secret', token_type: 'Bearer', scope: 'accounts transactions' } };
const accounts = { json: { results: [{ account_id: 'acc-1', account_type: 'TRANSACTION', display_name: 'Current', currency: 'GBP' }], status: 'Succeeded' } };
const txs = (list) => ({ json: { results: list, status: 'Succeeded' } });
const T = (id, o = {}) => ({ transaction_id: id, timestamp: '2026-12-10T08:00:00Z', description: 'TESCO STORES', amount: o.amount ?? -4.5, currency: 'GBP', transaction_type: o.type || 'DEBIT', merchant_name: 'Tesco', transaction_category: 'PURCHASE' });
const flow = async (ctx) => { const { url } = await tl.authLink(ctx, 'u1'); const state = new URL(url).searchParams.get('state'); ctx._.queue.unshift(tokens); await tl.exchange(ctx, 'u1', { code: 'auth-code-sample', state }); return ctx._.db.paths('bankItems/')[0].replace('bankItems/', ''); };

test('truelayer: off until flag + keys; auth link has client id, redirect, scopes incl. offline_access, state and PKCE challenge', async () => {
  assert.equal(await code(tl.authLink(mk([], {}), 'u1')), 'bank.off'); const ctx = mk(); const { url } = await tl.authLink(ctx, 'u1'); const u = new URL(url); assert.equal(u.origin, 'https://auth.truelayer-sandbox.com');
  assert.equal(u.searchParams.get('response_type'), 'code'); assert.equal(u.searchParams.get('client_id'), 'sandbox-sample-1'); assert.equal(u.searchParams.get('redirect_uri'), ENV.TL_REDIRECT_URI); assert.match(u.searchParams.get('scope'), /offline_access/); assert.equal(u.searchParams.get('code_challenge_method'), 'S256'); assert.ok(u.searchParams.get('state').length > 20);
  assert.ok(!url.includes('tl_secret_sample')); const prod = mk([], { adapters: { truelayer: { enabled: true, env: 'production' } } }); assert.equal(new URL((await tl.authLink(prod, 'u1')).url).origin, 'https://auth.truelayer.com');
});
test('truelayer: exchange needs the state we issued for this person, once, within 10 minutes; tokens stored encrypted', async () => {
  const ctx = mk(); const { url } = await tl.authLink(ctx, 'u1'); const state = new URL(url).searchParams.get('state');
  assert.equal(await code(tl.exchange(ctx, 'u2', { code: 'c', state })), 'input.invalid'); assert.equal(await code(tl.exchange(ctx, 'u1', { code: 'c', state: 'forged' })), 'input.invalid'); assert.equal(ctx._.calls.length, 0);
  ctx._.queue.push(tokens); const r = await tl.exchange(ctx, 'u1', { code: 'auth-code-sample', state }); assert.match(r.itemId, /^u1_tl_/);
  const c = ctx._.calls[0]; assert.equal(c.url, 'https://auth.truelayer-sandbox.com/connect/token'); assert.match(c.init.body, /grant_type=authorization_code/); assert.match(c.init.body, /code=auth-code-sample/); assert.match(c.init.body, /code_verifier=/);
  const raw = JSON.stringify(ctx._.db.paths('bankItems/').map((p) => ctx._.db.read(p))); assert.ok(!raw.includes('refresh-sample') && !raw.includes('eyJ.access'));
  assert.equal(await code(tl.exchange(ctx, 'u1', { code: 'c', state })), 'input.invalid', 'state is single use');
  const old = mk(); const s2 = new URL((await tl.authLink(old, 'u1')).url).searchParams.get('state'); old._.clock.t += 11 * 60000; assert.equal(await code(tl.exchange(old, 'u1', { code: 'c', state: s2 })), 'input.invalid');
});
test('truelayer: sync lists accounts then transactions, normalises debit/credit to signed minor units, feeds, remembers the date', async () => {
  const ctx = mk(); const key = await flow(ctx); ctx._.queue.push(accounts, txs([T('t1', { amount: -4.5 }), T('t2', { amount: 1200, type: 'CREDIT' }), T('t3', { amount: 3.2, type: 'DEBIT' })]));
  assert.deepEqual(await tl.sync(ctx, 'u1', key), { added: 3, modified: 0, removed: 0 }); const calls = ctx._.calls; assert.equal(calls[1].url, 'https://api.truelayer-sandbox.com/data/v1/accounts'); assert.match(calls[2].url, /\/accounts\/acc-1\/transactions\?from=2026-09-18&to=2026-12-17$/); assert.equal(calls[1].init.headers.authorization, 'Bearer eyJ.access.sample');
  assert.equal(ctx._.db.read('users/u1/bankFeed/tl_t1').amountMinor, -450); assert.equal(ctx._.db.read('users/u1/bankFeed/tl_t2').amountMinor, 120000); assert.equal(ctx._.db.read('users/u1/bankFeed/tl_t3').amountMinor, -320, 'sign follows transaction_type, not the amount sign'); assert.equal(ctx._.db.read(`bankItems/${key}`).lastTo, '2026-12-17');
});
test('truelayer: expired access token is refreshed first; a 401 triggers one refresh and retry; a failed refresh means re-login', async () => {
  const ctx = mk(); const key = await flow(ctx); ctx._.clock.t += 2 * 3600e3; ctx._.queue.push({ json: { access_token: 'new.access', expires_in: 3600, refresh_token: 'new-refresh' } }, accounts, txs([]));
  await tl.sync(ctx, 'u1', key); assert.match(ctx._.calls[1].init.body, /grant_type=refresh_token/); assert.equal(ctx._.calls[2].init.headers.authorization, 'Bearer new.access');
  const c2 = mk(); const k2 = await flow(c2); c2._.queue.push({ status: 401, json: { error: 'invalid_token' } }, { json: { access_token: 'again', expires_in: 3600 } }, accounts, txs([])); await tl.sync(c2, 'u1', k2); assert.equal(c2._.calls[3].init.headers.authorization, 'Bearer again');
  const c3 = mk(); const k3 = await flow(c3); c3._.clock.t += 2 * 3600e3; c3._.queue.push({ status: 400, json: { error: 'invalid_grant', error_description: 'Refresh token expired' } }); assert.equal(await code(tl.sync(c3, 'u1', k3)), 'bank.reauth'); assert.equal(c3._.db.read(`bankItems/${k3}`).status, 'reauth'); assert.equal(await code(tl.sync(c3, 'u1', k3)), 'bank.reauth');
});
test('truelayer: provider error table maps to plain codes', async () => {
  const E = [[{ status: 401, json: { error: 'invalid_client' } }, 'bank.badKey'], [{ status: 429, json: { error: 'provider_too_many_requests' } }, 'bank.rateLimited'], [{ status: 503, json: { error: 'temporarily_unavailable' } }, 'bank.down'], [{ status: 500, json: { error: 'provider_error' } }, 'bank.down'],
    [{ status: 403, json: { error: 'sca_exceeded' } }, 'bank.reauth'], [{ status: 400, json: { error: 'access_denied' } }, 'bank.reauth'], [{ status: 200, text: '<html>' }, 'bank.malformed'], [{ status: 200, json: { results: 'no' } }, 'bank.malformed'], [{ throw: 'AbortError' }, 'bank.down']];
  for (const [resp, want] of E) { const ctx = mk(); const key = await flow(ctx); ctx._.queue.push(resp, resp); assert.equal(await code(tl.sync(ctx, 'u1', key)), want, JSON.stringify(resp.json || resp.throw)); }
  const bad = mk(); const { url } = await tl.authLink(bad, 'u1'); bad._.queue.push({ status: 401, json: { error: 'invalid_client' } }); assert.equal(await code(tl.exchange(bad, 'u1', { code: 'c', state: new URL(url).searchParams.get('state') })), 'bank.badKey'); assert.ok(bad._.logs.some((l) => l[1] === 'adapter fault'));
});
test('truelayer: other accounts cannot sync or unlink someone else\'s link', async () => { const ctx = mk(); const key = await flow(ctx); assert.equal(await code(tl.sync(ctx, 'u2', key)), 'not.found'); assert.equal(await code(tl.unlink(ctx, 'u2', key)), 'not.found'); assert.deepEqual(await tl.unlink(ctx, 'u1', key), { removed: true }); });
