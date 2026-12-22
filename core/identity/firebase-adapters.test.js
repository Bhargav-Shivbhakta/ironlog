import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFirebaseAuth, createFirebaseFunctions } from './firebase-adapters.js';

test('auth adapter: sign-in, claims on token change, refresh forces a new token (stub SDK)', async () => {
  const calls = []; const user = { uid: 'u1', getIdTokenResult: async (f) => ({ claims: { hid: f ? 'new' : 'old' } }), getIdToken: async (f) => calls.push(['token', f]) };
  const auth = { currentUser: null }; let listener;
  const sdk = { signInWithEmailAndPassword: async () => { auth.currentUser = user; return { user }; }, createUserWithEmailAndPassword: async () => ({ user }), signOut: async () => { auth.currentUser = null; }, onIdTokenChanged: (_, cb) => { listener = cb; return () => {}; } };
  const a = createFirebaseAuth({ sdk, auth }); const seen = []; a.onChange((u) => seen.push(u));
  assert.deepEqual(await a.signIn('x@example.test', 'pw'), { uid: 'u1' });
  await listener(user); await a.refresh(); await a.signOut(); await listener(null);
  assert.deepEqual(seen, [{ uid: 'u1', claims: { hid: 'old' } }, null]); assert.deepEqual(calls, [['token', true]]);
});
test('functions adapter returns the callable result data', async () => {
  const f = createFirebaseFunctions({ sdk: { httpsCallable: (_, n) => async (d) => ({ data: { n, d } }) }, functions: {} });
  assert.deepEqual(await f.call('createInvite', { a: 1 }), { n: 'createInvite', d: { a: 1 } });
});
test('auth adapter: forgot password sends Firebase\'s reset email to the address', async () => {
  const sent = []; const a = createFirebaseAuth({ sdk: { sendPasswordResetEmail: async (auth, email) => sent.push([auth.tag, email]) }, auth: { tag: 'A', currentUser: null } });
  await a.resetPassword('alex@example.test'); assert.deepEqual(sent, [['A', 'alex@example.test']]);
});
