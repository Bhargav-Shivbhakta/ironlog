// Plain words for every sign-in, sign-up, reset and account error (docs/ACCOUNTS.md). One place, so every screen says the same thing.
//   authMessage(err, where)  where: 'signin' | 'signup' | 'reset' | 'reauth' | 'email' | 'password' | 'action' | 'verify'
//   passwordProblem(pw)      null, or the plain reason a new password is refused (MIN_PASSWORD; the server's own policy may add more)
// Never reveals whether an email has an account: on sign-in a wrong password, an unknown email and a switched-off account get the SAME
// words, and a reset answers the same for any address (core/identity/account.js swallows user-not-found). Sign-up cannot hide it
// fully (Firebase refuses a taken address), so its words also fit "you typed it wrong" and point to sign in or reset.
import { t } from '../i18n/i18n.js';
import { BRAND } from '../brand.js';

export const MIN_PASSWORD = 10;
const codeOf = (e) => String((e && (e.code || (e.details && e.details.code) || e.message)) || '').replace(/^functions\//, '');

export function passwordProblem(pw) {
  const s = String(pw || '');
  if (s.length < MIN_PASSWORD) return t('auth.pw_short', 'Use at least {n} characters for the password.', { n: MIN_PASSWORD });
  if (s.length > 4096) return t('auth.pw_long', 'That password is too long.');
  return null;
}

// the same words for a wrong password, an unknown email and a switched-off account (no account lookup by trial and error)
const NO_MATCH = () => t('auth.no_match', 'That email and password don’t match. Check them, or reset your password.');
const RULES = [
  // shared by every screen
  [/network-request-failed|network|unavailable|offline|timeout|deadline-exceeded/, () => t('auth.offline', 'No connection. Try again when you are online.')],
  [/too-many-requests|resource-exhausted|quota-exceeded/, () => t('auth.too_many', 'Too many tries. Wait a few minutes, then try again.')],
  [/auth\/cooldown/, () => t('auth.cooldown', 'Sent already. You can send it again in a minute.')],
  [/invalid-email|missing-email|input\.invalid.*email/, () => t('auth.bad_email', 'That email address is not complete.')],
  [/missing-password/, () => t('auth.missing_password', 'Enter your password.')],
  [/weak-password|password-does-not-meet-requirements/, () => t('auth.weak', 'Use a longer password: at least {n} characters, not a common one.', { n: MIN_PASSWORD })],
  [/user-token-expired|invalid-user-token|user-mismatch|auth\.revoked/, () => t('auth.signed_out', 'You were signed out. Sign in again to go on.')],
  [/requires-recent-login|auth\.recentLogin/, () => t('auth.recent', 'For your safety, type your password again first.')],
  [/expired-action-code/, () => t('auth.link_expired', 'This link has expired. Ask for a new one.')],
  [/invalid-action-code/, () => t('auth.link_used', 'This link has already been used or is not complete. Ask for a new one.')],
  [/sign-up-closed|operation-not-allowed|admin-restricted-operation|signupClosed/, () => t('auth.closed', 'New accounts are closed right now.')],
  [/app-check|appcheck|unauthorized-domain|invalid-api-key|app-not-authorized|internal-error|web-storage-unsupported/, () => t('auth.unavailable', 'Signing in is not available right now. Try again later.')],
];
const BY_PLACE = {
  signin: [[/invalid-credential|invalid-login-credentials|wrong-password|user-not-found|user-disabled|invalid-password/, NO_MATCH]],
  signup: [[/email-already-in-use|credential-already-in-use/, () => t('auth.taken', 'We could not create an account with that email. If you already have one, sign in or reset your password.')],
    [/too-young/, () => t('auth.too_young', '{name} is for adults (18 and over), so no account was made. If you are worried about food or your body, talk to a parent, carer or doctor.', { name: BRAND.name })],
    [/birth-date/, () => t('auth.bad_birth', 'That date of birth is not a real date.')],
    [/account\/consent/, () => t('auth.consent', 'Tick each box to create your account.')],
    [/age-step|ageRequired|BLOCKING_FUNCTION/, () => t('auth.age_step', 'The account could not be made yet. Check your date of birth and try again in a minute.')]],
  // the signed-in person typing their own password again: no enumeration question, so it may say the password is wrong
  reauth: [[/invalid-credential|invalid-login-credentials|wrong-password|invalid-password/, () => t('auth.wrong_pw', 'That password is not right.')]],
  email: [[/invalid-credential|invalid-login-credentials|wrong-password|invalid-password/, () => t('auth.wrong_pw', 'That password is not right.')],
    [/email-already-in-use|credential-already-in-use/, () => t('auth.email_no', 'That address cannot be used. Try another one.')],
    [/same-email/, () => t('auth.same_email', 'That is already your email.')]],
  password: [[/invalid-credential|invalid-login-credentials|wrong-password|invalid-password/, () => t('auth.wrong_current', 'Your current password is not right.')]],
};
const FALLBACK = {
  signin: () => t('auth.signin_failed', 'Signing in did not work. Try again.'),
  signup: () => t('auth.signup_failed', 'The account could not be made. Try again.'),
  reset: () => t('auth.reset_failed', 'Password reset is not available right now. Try again later.'),
  action: () => t('auth.action_failed', 'That did not work. Ask for a new link and try again.'),
  verify: () => t('auth.verify_failed', 'That did not work. Try again in a minute.'),
};
export function authMessage(err, where = 'signin') {
  const c = codeOf(err);
  for (const [re, say] of [...(BY_PLACE[where] || []), ...RULES]) if (re.test(c)) return say();
  return (FALLBACK[where] || (() => t('auth.failed', 'That did not work. Try again.')))();
}
