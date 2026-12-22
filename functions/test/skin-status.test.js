'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { status } = require('../skin/status');
const ctx = (flags, key = 'k') => ({ auth: { revokedAfter: async () => 0 }, flags: async () => flags, secret: () => key, now: () => 0 });
const req = { app: { appId: 'a' }, auth: { uid: 'u1', token: {} } };
test('skinStatus: booleans only, everything off without flags', async () => {
  const r = await status(ctx(null, ''), req);
  assert.deepEqual(r, { aiKeyPresent: false, skinAi: false, skinUv: false, skinShare: false, killSwitch: { ai: false }, adapters: { openmeteo: { enabled: false }, openbeautyfacts: { enabled: false } } });
});
test('skinStatus: flags on, kill switch and degrade respected, no key value returned', async () => {
  const on = { skinAi: true, skinUv: true, skinShare: true, adapters: { openmeteo: { enabled: true, secretThing: 'x' } } };
  const r = await status(ctx(on, 'sk-made-up'), req);
  assert.equal(r.skinAi, true); assert.equal(r.skinShare, true); assert.equal(r.adapters.openmeteo.enabled, true); assert.ok(!JSON.stringify(r).includes('sk-made-up') && !JSON.stringify(r).includes('secretThing'));
  const off = await status(ctx({ ...on, killSwitch: { ai: true, skinShare: true }, degradeStep: 3 }), req);
  assert.equal(off.killSwitch.ai, true); assert.equal(off.skinShare, false); assert.equal(off.skinAi, false);
});
test('skinStatus: signed out is refused', async () => { await assert.rejects(status(ctx({}), {})); });
