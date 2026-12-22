'use strict';
// The Kroger flow on the real Firestore emulator and real HTTP, against a stub Kroger on this machine. No key, no network outside.
//   npm ci --ignore-scripts --prefix functions && npx firebase-tools emulators:exec --only firestore --project demo-homehub "node functions/grocery-kroger.emulator.js"
// Not loaded by index.js and not picked up by `node --test`.
const assert = require('node:assert/strict');
const nodeHttp = require('node:http');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { makeContext } = require('./lib/context');
const K = require('./grocery-kroger');

(async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'run me under the Firestore emulator');
  const seen = [];
  const stub = nodeHttp.createServer((req, res) => {
    let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => {
      const url = new URL(req.url, 'http://stub'); seen.push({ method: req.method, path: url.pathname, body, auth: req.headers.authorization });
      const send = (status, json) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(json ? JSON.stringify(json) : ''); };
      if (url.pathname === '/v1/connect/oauth2/token') return send(200, { access_token: 'stub-access', refresh_token: 'stub-refresh', expires_in: 1800 });
      if (url.pathname === '/v1/locations') return send(200, { data: [{ locationId: '01400943', name: 'Stub Store', address: { city: 'Testville' } }] });
      if (url.pathname === '/v1/products') return send(200, { data: [{ upc: '0001111041700', description: 'Stub Milk', items: [{ size: '1 gal', price: { regular: 3 } }] }] });
      if (url.pathname === '/v1/cart/add') return send(204);
      return send(404, {});
    });
  });
  await new Promise((r) => stub.listen(0, '127.0.0.1', r));
  initializeApp({ projectId: 'demo-homehub' });
  const db = getFirestore();
  const secrets = { KROGER_CLIENT_ID: 'stub-id', KROGER_CLIENT_SECRET: 'stub-secret', KROGER_REDIRECT_URI: 'https://fn.example.invalid/cb', ENC_KEY_1: Buffer.alloc(32, 3).toString('base64'), KROGER_BASE: `http://127.0.0.1:${stub.address().port}/v1` };
  const ctx = makeContext({ db, secrets, fieldDelete: FieldValue.delete(), flags: async () => ({ adapters: { kroger: { enabled: true } }, publicBaseUrl: 'https://hub.example.invalid' }), log: { info: () => {}, warn: () => {}, error: () => {} } });
  const req = (data = {}) => ({ auth: { uid: 'emu-person', token: { email_verified: true, iat: Math.floor(Date.now() / 1000) } }, app: { appId: 'web' }, data });
  await db.doc('userSecrets/emu-person').set({ other: 'kept' });

  const { url } = await K.connect(ctx, req());
  const state = new URL(url).searchParams.get('state');
  const two = await Promise.all([K.callback(ctx, { state, code: 'c' }), K.callback(ctx, { state, code: 'c' })]);
  assert.deepEqual(two.map((r) => r.status).sort(), [200, 400], 'the state works once, even twice at the same moment');
  assert.deepEqual(await K.status(ctx, req()), { available: true, connected: true });
  const rec = (await db.doc('userSecrets/emu-person').get()).data();
  assert.ok(rec.kroger && !JSON.stringify(rec).includes('stub-access'), 'sealed');
  assert.equal((await K.stores(ctx, req({ zip: '45202' }))).stores.length, 1);
  const m = await K.match(ctx, req({ locationId: '01400943', items: [{ name: 'Milk', qty: 2 }] }));
  assert.equal(m.matches[0].upc, '0001111041700');
  assert.deepEqual(await K.add(ctx, req({ items: [{ upc: m.matches[0].upc, quantity: 2 }] })), { added: 1 });
  const put = seen.find((x) => x.path === '/v1/cart/add'); assert.equal(put.method, 'PUT'); assert.equal(put.auth, 'Bearer stub-access');
  await K.disconnect(ctx, req());
  const after = (await db.doc('userSecrets/emu-person').get()).data();
  assert.equal(after.kroger, undefined); assert.equal(after.other, 'kept', 'disconnect removes only the Kroger sign-in');
  console.log('grocery-kroger emulator test: PASS (' + seen.length + ' calls to the stub)');
  stub.close(); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
