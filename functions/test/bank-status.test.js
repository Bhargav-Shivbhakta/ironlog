'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx');
const { status } = require('../adapters/bank-status');

test('bankStatus: off without flag or keys; on: own connections only, no tokens', async () => {
  const off = testCtx({ flags: {} }); assert.deepEqual(await status(testCtx({ flags: { bankLinking: true } }), 'u1'), { enabled: false, providers: [], regions: [], connections: [] }); assert.equal((await status(off, 'u1')).offReason, 'twoStepNotReady');
  const ctx = testCtx({ secrets: { PLAID_CLIENT_ID: 'a', PLAID_SECRET: 'b', ENC_KEY_1: 'c' }, flags: { bankLinking: true, adapters: { plaid: { enabled: true } } } });
  ctx._.db.seed('bankItems/u1_x', { uid: 'u1', provider: 'plaid', access: 'sealed', cursor: 'k', status: 'reauth', institution: 'Sample Bank' }); ctx._.db.seed('bankItems/u2_y', { uid: 'u2', provider: 'plaid' });
  const r = await status(ctx, 'u1'); assert.deepEqual(r.providers, ['plaid']); assert.deepEqual(r.connections, [{ id: 'u1_x', provider: 'plaid', institution: 'Sample Bank', syncedAt: null, error: 'login-required' }]);
  assert.ok(!JSON.stringify(r).includes('sealed'));
});

test('launch: bank linking stays off until config/flags.bankLinking (two-step sign-in), even with keys; the person is told why; existing links still listed', async () => {
  const ctx = testCtx({ secrets: { PLAID_CLIENT_ID: 'a', PLAID_SECRET: 'b', ENC_KEY_1: 'c' }, flags: { adapters: { plaid: { enabled: true } } } });
  ctx._.db.seed('bankItems/u1_x', { uid: 'u1', provider: 'plaid', institution: 'Sample Bank' });
  const r = await status(ctx, 'u1'); assert.equal(r.enabled, false); assert.equal(r.offReason, 'twoStepNotReady'); assert.match(r.message, /two-step sign-in/); assert.equal(r.connections.length, 1);
});
