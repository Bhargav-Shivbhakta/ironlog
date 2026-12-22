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
  assert.deepEqual(seen, [{ uid: 'u1', emailVerified: false, claims: { hid: 'old' } }, null]); assert.deepEqual(calls, [['token', true]]);
});
test('functions adapter returns the callable result data', async () => {
  const f = createFirebaseFunctions({ sdk: { httpsCallable: (_, n) => async (d) => ({ data: { n, d } }) }, functions: {} });
  assert.deepEqual(await f.call('createInvite', { a: 1 }), { n: 'createInvite', d: { a: 1 } });
});
test('auth adapter: forgot password sends Firebase\'s reset email to the address', async () => {
  const sent = []; const a = createFirebaseAuth({ sdk: { sendPasswordResetEmail: async (auth, email) => sent.push([auth.tag, email]) }, auth: { tag: 'A', currentUser: null } });
  await a.resetPassword('alex@example.test'); assert.deepEqual(sent, [['A', 'alex@example.test']]);
});
test('auth adapter: sign-up sends the verification email; a failed send keeps the account; reloadUser takes a new token', async () => {
  const sent = []; const user = { uid: 'u1', emailVerified: false, reload: async () => { user.emailVerified = true; }, getIdToken: async (f) => sent.push(['token', f]) };
  const auth = { currentUser: null }; let fail = false;
  const sdk = { createUserWithEmailAndPassword: async () => { auth.currentUser = user; return { user }; }, sendEmailVerification: async (u) => { if (fail) throw new Error('x'); sent.push(['verify', u.uid]); } };
  const a = createFirebaseAuth({ sdk, auth });
  assert.deepEqual(await a.signUp('x@example.test', 'pw'), { uid: 'u1', verificationSent: true }); fail = true;
  assert.deepEqual(await a.signUp('x@example.test', 'pw'), { uid: 'u1', verificationSent: false });
  fail = false; await a.sendVerification(); assert.equal(await a.reloadUser(), true);
  assert.deepEqual(sent, [['verify', 'u1'], ['verify', 'u1'], ['token', true]]); assert.equal(a.current().emailVerified, true);
});
test('auth adapter: sign out everywhere revokes on the server first; without the server call it refuses instead of a quiet local sign-out', async () => {
  const order = []; const auth = { currentUser: { uid: 'u1' } }; const sdk = { signOut: async () => { order.push('local'); auth.currentUser = null; } };
  await assert.rejects(createFirebaseAuth({ sdk, auth }).signOut({ everywhere: true }), (e) => e.code === 'unavailable'); assert.deepEqual(order, []);
  const a = createFirebaseAuth({ sdk, auth, revokeEverywhere: async () => { order.push('server'); } }); await a.signOut({ everywhere: true }); assert.deepEqual(order, ['server', 'local']);
  auth.currentUser = { uid: 'u1' }; const b = createFirebaseAuth({ sdk, auth, revokeEverywhere: async () => { throw Object.assign(new Error('net'), { code: 'functions/unavailable' }); } });
  await assert.rejects(b.signOut({ everywhere: true })); assert.ok(auth.currentUser, 'still signed in: nothing pretended');
});
