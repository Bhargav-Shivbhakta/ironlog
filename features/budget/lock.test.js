// Lock with Face ID (lock.js), with the phone's check stubbed: on asks once, opens for the visit, off needs the same check, a failed check keeps it locked.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
let pass = true; const asked = [];
globalThis.localStorage = store(); globalThis.sessionStorage = store();
globalThis.PublicKeyCredential = { isUserVerifyingPlatformAuthenticatorAvailable: async () => true };
Object.defineProperty(globalThis, 'navigator', { value: { credentials: {
  create: async (o) => { asked.push('create:' + o.publicKey.authenticatorSelection.userVerification); return { rawId: new Uint8Array([1, 2, 3]).buffer }; },
  get: async (o) => { asked.push('get:' + o.publicKey.allowCredentials.length); if (!pass) throw new Error('NotAllowedError'); return {}; } } }, configurable: true });
const L = await import('./lock.js');

test('on, locked next visit, opened by the check, off only after the check', async () => {
  assert.equal(L.isOn(), false); assert.equal(await L.supported(), true);
  assert.deepEqual(await L.enable(), { ok: true }); assert.equal(L.isOn(), true); assert.equal(L.isLocked(), false, 'open right after switching on');
  assert.deepEqual(asked, ['create:required']);
  L.lockNow(); assert.equal(L.isLocked(), true);
  pass = false; assert.equal((await L.unlock()).ok, false); assert.equal(L.isLocked(), true, 'a failed check keeps it locked');
  assert.equal((await L.disable()).ok, false); assert.equal(L.isOn(), true, 'nobody else can switch it off');
  pass = true; assert.equal((await L.unlock()).ok, true); assert.equal(L.isLocked(), false);
  assert.equal((await L.disable()).ok, true); assert.equal(L.isOn(), false); assert.equal(L.lockId(), null);
});
