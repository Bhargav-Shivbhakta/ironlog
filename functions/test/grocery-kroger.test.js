'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, req, grant, YEAR } = require('./support/ctx');
const K = require('../grocery-kroger');

const secrets = { KROGER_CLIENT_ID: 'cid', KROGER_CLIENT_SECRET: 'MARK-SECRET', KROGER_REDIRECT_URI: 'https://fn.example.invalid/cb', ENC_KEY_1: Buffer.alloc(32, 7).toString('base64') };
const on = { adapters: { kroger: { enabled: true } }, publicBaseUrl: 'https://hub.example.invalid' };
const mk = (o = {}) => { const c = testCtx({ secrets, flags: on, ...o }); for (const u of ['u1', 'u2']) grant(c._.db, u, { b: 0, d: 0, h: YEAR }); return c; };   // Home plan (the cart is part of Grocery)
const code = async (p) => { try { await p; return 'ok'; } catch (e) { return e.code; } };
const tok = (o = {}) => ({ json: { access_token: 'MARK-ACCESS', refresh_token: 'MARK-REFRESH', expires_in: 1800, ...o } });
async function connected(c, uid = 'u1') {
  const { url } = await K.connect(c, req(uid)); const state = new URL(url).searchParams.get('state');
  c._.queue.push(tok()); const r = await K.callback(c, { state, code: 'abc' }); assert.equal(r.status, 200); return { url, state };
}

test('off until the flag and the secrets are there; App Check and sign-in first', async () => {
  assert.deepEqual(await K.status(mk({ flags: {} }), req('u1')), { available: false, connected: false });
  assert.equal(await code(K.connect(mk({ flags: {} }), req('u1'))), 'kroger.off');
  assert.equal(await code(K.connect(mk({ secrets: {} }), req('u1'))), 'kroger.off');
  assert.equal(await code(K.connect(mk(), req('u1', {}, { noApp: true }))), 'appcheck.required');
  assert.equal(await code(K.connect(mk(), { app: { appId: 'x' }, data: {} })), 'auth.required');
});

test('connect: PKCE, one-use state, tokens sealed, nothing secret in the answer or the log', async () => {
  const c = mk(); const { url, state } = await connected(c);
  const u = new URL(url); assert.equal(u.pathname, '/v1/connect/oauth2/authorize'); assert.equal(u.searchParams.get('scope'), 'cart.basic:write'); assert.equal(u.searchParams.get('code_challenge_method'), 'S256'); assert.ok(!url.includes('MARK-SECRET'));
  const call = c._.calls[0]; assert.match(call.init.headers.authorization, /^Basic /); assert.match(call.init.body, /grant_type=authorization_code/); assert.match(call.init.body, /code_verifier=/);
  assert.equal((await K.callback(c, { state, code: 'abc' })).status, 400, 'the state works once');
  const rec = (await c.db.doc('userSecrets/u1').get()).data(); assert.ok(rec.kroger && !JSON.stringify(rec).includes('MARK-ACCESS') && !JSON.stringify(rec).includes('MARK-REFRESH'));
  assert.ok(!JSON.stringify(c._.logs).includes('MARK-'));
  assert.deepEqual(await K.status(c, req('u1')), { available: true, connected: true, entitled: true });
  await K.disconnect(c, req('u1')); assert.deepEqual(await K.status(c, req('u1')), { available: true, connected: false, entitled: true });
});

test('an old or unknown state connects nothing', async () => {
  const c = mk(); const { url } = await K.connect(c, req('u1')); c._.clock.t += 11 * 60 * 1000;
  assert.equal((await K.callback(c, { state: new URL(url).searchParams.get('state'), code: 'a' })).status, 400);
  assert.equal((await K.callback(c, { state: 'nope', code: 'a' })).status, 400);
  assert.equal(c._.calls.length, 0);
});

test('stores, match and add: best match per name, only the ticked codes, refresh when the token is old', async () => {
  const c = mk(); await connected(c);
  c._.queue.push(tok(), { json: { data: [{ locationId: '01400943', name: 'Sample Store', address: { addressLine1: '1 Test St', city: 'Testville', state: 'OH' } }] } });
  assert.deepEqual((await K.stores(c, req('u1', { zip: '45202' }))).stores, [{ id: '01400943', name: 'Sample Store', address: '1 Test St, Testville, OH' }]);
  assert.equal(await code(K.stores(c, req('u1', { zip: '4' }))), 'input.invalid');
  c._.queue.push(tok(), { json: { data: [{ upc: '0001111041700', description: 'Whole Milk', items: [{ size: '1 gal', price: { regular: 3.5, promo: 0 } }] }] } }, { json: { data: [] } });
  const m = await K.match(c, req('u1', { locationId: '01400943', items: [{ name: 'Milk', qty: 2 }, { name: 'Dragon fruit', qty: 1 }, { name: 'ab' }] }));
  assert.deepEqual(m.matches, [{ name: 'Milk', qty: 2, upc: '0001111041700', product: 'Whole Milk', size: '1 gal', price: 3.5 }]); assert.deepEqual(m.missed, ['Dragon fruit', 'ab']);
  c._.clock.t += 3600 * 1000; c._.queue.push(tok(), { status: 204 });
  assert.deepEqual(await K.add(c, req('u1', { items: [{ upc: '0001111041700', quantity: 2 }] }, { iat: c._.clock.t })), { added: 1 });
  const put = c._.calls.at(-1); assert.equal(put.init.method, 'PUT'); assert.match(put.url, /\/v1\/cart\/add$/); assert.deepEqual(JSON.parse(put.init.body), { items: [{ upc: '0001111041700', quantity: 2, modality: 'PICKUP' }] });
  assert.match(c._.calls.at(-2).init.body, /grant_type=refresh_token/);
  assert.equal(await code(K.add(c, req('u1', { items: [{ upc: 'x' }] }, { iat: c._.clock.t }))), 'input.invalid');
});

test('a refused refresh or a 401 forgets the sign-in; Kroger down says so', async () => {
  const c = mk(); await connected(c); c._.clock.t += 3600 * 1000;
  c._.queue.push({ status: 400, json: { error: 'invalid_grant' } });
  assert.equal(await code(K.add(c, req('u1', { items: [{ upc: '0001111041700' }] }, { iat: c._.clock.t }))), 'kroger.reauth');
  assert.equal((await K.status(c, req('u1', {}, { iat: c._.clock.t }))).connected, false);
  await connected(c); c._.queue.push({ status: 401, json: {} });
  assert.equal(await code(K.add(c, req('u1', { items: [{ upc: '0001111041700' }] }, { iat: c._.clock.t }))), 'kroger.reauth');
  await connected(c); c._.queue.push({ status: 503 });
  assert.equal(await code(K.add(c, req('u1', { items: [{ upc: '0001111041700' }] }, { iat: c._.clock.t }))), 'kroger.down');
  assert.equal(await code(K.add(c, req('u2', { items: [{ upc: '0001111041700' }] }, { iat: c._.clock.t }))), 'kroger.reauth', 'another person has no sign-in');
});

test('offers: only real promotions on the names asked about; no saved store says so', async () => {
  const c = mk();
  assert.deepEqual(await K.offers(c, req('u1', { productNames: ['Milk'] })), { offers: [], needStore: true });
  c._.queue.push(tok(), { json: { data: [{ items: [{ price: { regular: 4, promo: 3 } }] }] } }, { json: { data: [{ items: [{ price: { regular: 2, promo: 0 } }] }] } });
  assert.deepEqual(await K.offers(c, req('u1', { locationId: '01400943', productNames: ['Milk', 'Eggs', 'x'] })), { offers: [{ store: 'Kroger', productName: 'Milk', price: 3, was: 4 }] });
});
test('grocery status: booleans only, off without keys', async () => {
  const S = require('../grocery-status');
  assert.deepEqual(await S.status(mk(), req('u1')), { ai: false, receipts: false, photo: false, offers: true });
  assert.deepEqual(await S.status(testCtx({ secrets: { ANTHROPIC_API_KEY: 'k' } }), req('u1')), { ai: true, receipts: true, photo: true, offers: false });
});

test('the cart needs the Home plan; status and disconnect stay open to a lapsed or free account (ENTITLEMENTS 5.2)', async () => {
  const c = testCtx({ secrets, flags: on });                     // nobody has a plan here
  for (const f of ['connect', 'stores', 'match', 'add', 'offers']) assert.equal(await code(K[f](c, req('u9', { zip: '45202', locationId: 'L1', items: [{ name: 'milk' }], productNames: ['milk'] }))), 'entitlement.required', f);
  const st = await K.status(c, req('u9')); assert.equal(st.available, true); assert.equal(st.entitled, false);
  assert.deepEqual(await K.disconnect(c, req('u9', {}, { verified: false })), { ok: true });
  grant(c._.db, 'u9', { b: 0, d: YEAR, h: 0 }); assert.equal(await code(K.connect(c, req('u9'))), 'entitlement.required', 'Day is not Home');
  grant(c._.db, 'u9', { b: 0, d: 0, h: YEAR }); assert.equal((await K.status(c, req('u9'))).entitled, true);
  assert.match((await K.connect(c, req('u9'))).url, /oauth2\/authorize/);
});
