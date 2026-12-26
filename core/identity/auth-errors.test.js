// docs/ACCOUNTS.md: plain words for every auth error, and none of them says whether an email has an account.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authMessage, passwordProblem, MIN_PASSWORD } from './auth-errors.js';

const e = (code) => Object.assign(new Error(code), { code });
// every code the Firebase Auth SDK (10.14) can give these screens, plus the server's and our own
const CODES = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found', 'auth/user-disabled', 'auth/invalid-password',
  'auth/too-many-requests', 'auth/network-request-failed', 'auth/invalid-email', 'auth/missing-email', 'auth/missing-password', 'auth/email-already-in-use', 'auth/credential-already-in-use',
  'auth/weak-password', 'auth/password-does-not-meet-requirements', 'auth/operation-not-allowed', 'auth/admin-restricted-operation', 'auth/requires-recent-login',
  'auth/user-token-expired', 'auth/invalid-user-token', 'auth/user-mismatch', 'auth/expired-action-code', 'auth/invalid-action-code', 'auth/quota-exceeded', 'auth/internal-error',
  'auth/unauthorized-domain', 'auth/invalid-api-key', 'auth/app-not-authorized', 'auth/firebase-app-check-token-is-invalid', 'auth/web-storage-unsupported', 'auth/timeout',
  'auth/sign-up-closed', 'account/too-young', 'account/birth-date', 'account/consent', 'account/age-step', 'auth/cooldown', 'functions/unavailable', 'functions/resource-exhausted', 'auth.revoked', 'auth.recentLogin', 'something/new'];
const PLACES = ['signin', 'signup', 'reset', 'reauth', 'email', 'password', 'action', 'verify'];

test('every code on every screen gets a plain sentence: no code, no "Firebase", no "error", ends with a full stop', () => {
  for (const w of PLACES) for (const c of CODES) {
    const m = authMessage(e(c), w);
    assert.ok(m && m.length < 170, `${w} ${c}: ${m}`); assert.match(m, /[.!]$/, `${w} ${c}`);
    assert.doesNotMatch(m, /auth\/|firebase|error|\bcode\b|undefined|\{/i, `${w} ${c}: ${m}`);
  }
});
test('sign-in: a wrong password, an unknown email and a switched-off account read the same (no account enumeration)', () => {
  const same = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found', 'auth/user-disabled'].map((c) => authMessage(e(c), 'signin'));
  assert.equal(new Set(same).size, 1); assert.doesNotMatch(same[0], /no account|not found|exists|disabled|switched off/i);
  // and nothing on the sign-in screen ever says an account exists or not
  for (const c of CODES) assert.doesNotMatch(authMessage(e(c), 'signin'), /no account|not registered|already has an account|disabled/i, c);
});
test('reset: no message for an unknown address exists (the flow answers the same); the words that do show reveal nothing', () => {
  for (const c of CODES) assert.doesNotMatch(authMessage(e(c), 'reset'), /no account|not found|exists|already (has|uses|registered)|is registered/i, c);
});
test('sign-up with a taken address points to sign in or reset, without saying "already has an account"', () => {
  const m = authMessage(e('auth/email-already-in-use'), 'signup');
  assert.match(m, /sign in or reset/); assert.doesNotMatch(m, /already has an account|exists/i);
});
test('the signed-in person retyping a password is told it is wrong; too many tries, offline and expired links are told apart', () => {
  assert.equal(authMessage(e('auth/wrong-password'), 'reauth'), 'That password is not right.');
  assert.match(authMessage(e('auth/too-many-requests'), 'signin'), /Too many tries/);
  assert.match(authMessage(e('auth/network-request-failed'), 'signin'), /No connection/);
  assert.match(authMessage(e('auth/expired-action-code'), 'action'), /expired/);
  assert.match(authMessage(e('auth/invalid-action-code'), 'action'), /already been used/);
  assert.match(authMessage({ details: { code: 'account.tooYoung' } , code: 'account/too-young' }, 'signup'), /18 and over/);
  assert.match(authMessage(null, 'signin'), /did not work/);
});
test('password rule: at least 10 characters', () => {
  assert.equal(MIN_PASSWORD, 10);
  assert.match(passwordProblem('short-pw1'), /at least 10/); assert.equal(passwordProblem('ten-chars!'), null); assert.match(passwordProblem(''), /at least 10/);
  assert.match(passwordProblem('x'.repeat(5000)), /too long/);
});
