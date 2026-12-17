import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeOpenLink } from './open-link.js';
test('Plaid: success, exit with error = failed, plain exit = cancelled', async () => {
  const mk = (cb) => ({ Plaid: { create: (o) => ({ open: () => cb(o) }) } });
  assert.deepEqual(await makeOpenLink({ win: mk((o) => o.onSuccess('pub', { institution: { name: 'Bank' } })), loadScript: async () => {} })({ provider: 'plaid', token: 't' }), { publicToken: 'pub', institution: 'Bank' });
  assert.deepEqual(await makeOpenLink({ win: mk((o) => o.onExit({ code: 'x' })), loadScript: async () => {} })({ provider: 'plaid', token: 't' }), { failed: true });
  assert.deepEqual(await makeOpenLink({ win: mk((o) => o.onExit(null)), loadScript: async () => {} })({ provider: 'plaid', token: 't' }), { cancelled: true });
  assert.deepEqual(await makeOpenLink({ win: {}, loadScript: async () => {} })({ provider: 'plaid', token: 't' }), { failed: true }, 'no Plaid script = failed');
});
test('popup providers: code comes back by message; closing the popup = cancelled; blocked popup = failed', async () => {
  const L = {}; const win = { open: () => ({ closed: false }), addEventListener: (t, f) => { L[t] = f; }, removeEventListener: () => {} };
  const p = makeOpenLink({ win })({ provider: 'truelayer', authUrl: 'https://x' }); setTimeout(() => L.message({ data: { type: 'bank-return', code: 'c1', state: 's1' } }), 5);
  assert.deepEqual(await p, { code: 'c1', requisitionId: undefined, state: 's1', institution: undefined });
  assert.deepEqual(await makeOpenLink({ win: { open: () => null } })({ provider: 'gocardless', authUrl: 'https://x' }), { failed: true });
  let closed = false; const w2 = { open: () => ({ get closed() { return closed; } }), addEventListener() {}, removeEventListener() {} }; const q = makeOpenLink({ win: w2 })({ provider: 'gocardless', authUrl: 'u' }); closed = true;
  assert.deepEqual(await q, { cancelled: true });
});
