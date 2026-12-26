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
  assert.deepEqual(seen, [{ uid: 'u1', email: '', emailVerified: false, claims: { hid: 'old' } }, null]); assert.deepEqual(calls, [['token', true]]);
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
test('auth adapter: email links carry the continue address; a domain Firebase refuses is dropped and the email still goes', async () => {
  const sent = []; let refuse = false; const user = { uid: 'u1', email: 'a@example.test' }; const auth = { currentUser: user };
  const sdk = { sendPasswordResetEmail: async (_, email, s) => { if (refuse && s) throw Object.assign(new Error('x'), { code: 'auth/unauthorized-continue-uri' }); sent.push(['reset', email, s && s.url]); },
    sendEmailVerification: async (u, s) => sent.push(['verify', u.uid, s && s.url]) };
  const a = createFirebaseAuth({ sdk, auth, continueUrl: 'https://app.example.test/app/' });
  await a.resetPassword('a@example.test'); await a.sendVerification(); refuse = true; await a.resetPassword('a@example.test');
  assert.deepEqual(sent, [['reset', 'a@example.test', 'https://app.example.test/app/'], ['verify', 'u1', 'https://app.example.test/app/'], ['reset', 'a@example.test', undefined]]);
  sdk.sendPasswordResetEmail = async () => { throw Object.assign(new Error('x'), { code: 'auth/network-request-failed' }); };
  await assert.rejects(a.resetPassword('a@example.test'), (e) => e.code === 'auth/network-request-failed');
});
test('auth adapter: change password and change email re-authenticate first with the SAME account; a wrong password changes nothing', async () => {
  const log = []; const user = { uid: 'u1', email: 'a@example.test' }; const auth = { currentUser: user };
  const sdk = { EmailAuthProvider: { credential: (email, pw) => ({ email, pw }) },
    reauthenticateWithCredential: async (u, cred) => { log.push(['reauth', u.uid, cred.email]); if (cred.pw !== 'right-pass-ok') throw Object.assign(new Error('x'), { code: 'auth/wrong-password' }); },
    updatePassword: async (u, pw) => log.push(['password', u.uid, pw]), verifyBeforeUpdateEmail: async (u, to, s) => log.push(['email', u.uid, to, s && s.url]) };
  const a = createFirebaseAuth({ sdk, auth, continueUrl: 'https://app.example.test/app/' });
  await a.changePassword('right-pass-ok', 'brand-new-pass'); await a.changeEmail('b@example.test', 'right-pass-ok');
  await assert.rejects(a.changePassword('wrong', 'brand-new-pass'), (e) => e.code === 'auth/wrong-password');
  await assert.rejects(a.changeEmail('c@example.test', 'wrong'), (e) => e.code === 'auth/wrong-password');
  assert.deepEqual(log, [['reauth', 'u1', 'a@example.test'], ['password', 'u1', 'brand-new-pass'], ['reauth', 'u1', 'a@example.test'], ['email', 'u1', 'b@example.test', 'https://app.example.test/app/'], ['reauth', 'u1', 'a@example.test'], ['reauth', 'u1', 'a@example.test']]);
  auth.currentUser = null; await assert.rejects(a.changePassword('right-pass-ok', 'x'), (e) => e.code === 'auth/no-user');
});
test('auth adapter: the action page codes and the password policy', async () => {
  const sdk = { checkActionCode: async (_, c) => ({ operation: c === 'r' ? 'RECOVER_EMAIL' : 'VERIFY_EMAIL', data: { email: 'a@example.test', previousEmail: c === 'r' ? 'b@example.test' : null } }),
    applyActionCode: async (_, c) => { if (c === 'old') throw Object.assign(new Error('x'), { code: 'auth/expired-action-code' }); }, verifyPasswordResetCode: async () => 'a@example.test',
    confirmPasswordReset: async (_, c, pw) => { if (pw.length < 10) throw Object.assign(new Error('x'), { code: 'auth/weak-password' }); },
    validatePassword: async (_, pw) => ({ isValid: pw.length >= 12, passwordPolicy: { customStrengthOptions: { minPasswordLength: 12 } } }) };
  const a = createFirebaseAuth({ sdk, auth: { currentUser: null } });
  assert.deepEqual(await a.checkCode('r'), { operation: 'RECOVER_EMAIL', email: 'a@example.test', previousEmail: 'b@example.test' });
  await a.applyCode('new'); await assert.rejects(a.applyCode('old'), (e) => e.code === 'auth/expired-action-code');
  assert.equal(await a.resetEmailOf('c'), 'a@example.test'); await a.confirmReset('c', 'long-enough-1'); await assert.rejects(a.confirmReset('c', 'short'));
  assert.deepEqual(await a.checkPassword('eleven-char'), { ok: false, minLength: 12 }); assert.equal((await a.checkPassword('twelve-chars')).ok, true);
  assert.deepEqual(await createFirebaseAuth({ sdk: {}, auth: {} }).checkPassword('x'), { ok: true });
});
