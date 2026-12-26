// Account flows of the identity engine (identity.js loads this on first use): sign-up with its age gate, password reset, the age step.
import { CONSENTS } from './identity.js';
import { passwordProblem } from './auth-errors.js';

// The sign-up age gate: the CEO's minimum age (DECISIONS 2026-12-17 "minimum age 18"); the server (functions/account/account.js) checks again.
export const MIN_AGE = 18;
// whole years from a 'YYYY-MM-DD' date of birth to today; null for a date that is not real or is in the future (same rule as the server)
export function ageOn(birthDate, nowMs) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthDate || '')); if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3], t = Date.UTC(y, mo - 1, d), back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || t > nowMs) return null;
  const n = new Date(nowMs); let age = n.getUTCFullYear() - y; if (n.getUTCMonth() + 1 < mo || (n.getUTCMonth() + 1 === mo && n.getUTCDate() < d)) age -= 1;   // utc-ok: same day rule as the server
  return age >= 0 && age <= 120 ? age : null;
}

export function accountFlows({ auth, functions, allowSignUp, pending, now, call }) {
  return {
    // Forgot password: Firebase sends its reset email. The answer is the same whether or not an account uses the address (no account lookup by
    // email); only a malformed address, no connection or too many tries are told apart.
    async resetPassword(email) {
      if (!auth.resetPassword) throw Object.assign(new Error('auth/unavailable: password reset is not available here'), { code: 'unavailable' });
      try { await auth.resetPassword(String(email || '').trim()); }
      catch (e) { const c = String((e && e.code) || ''); if (/invalid-email|network|unavailable|too-many-requests/.test(c)) throw e; }
      return { sent: true };
    },
    // Sign-up (LAUNCH-READINESS LG-5, LG-6, AC-1): the age and the four consents are checked BEFORE any account exists (under the
    // minimum age nothing is made or stored); then the account, the verification email, and completeSignup on the server, which checks the
    // age again and records the band and consents. If the server refuses the age, the seconds-old account is deleted at once.
    async signUp({ email, password, birthDate, accept } = {}) {
      if (!allowSignUp) throw Object.assign(new Error('auth/sign-up-closed: accounts are created by the owner'), { code: 'auth/sign-up-closed' });
      const age = ageOn(birthDate, now());
      if (age === null) throw Object.assign(new Error('account/birth-date: not a real date of birth'), { code: 'account/birth-date' });
      if (age < MIN_AGE) throw Object.assign(new Error('account/too-young: under the minimum age'), { code: 'account/too-young' });
      if (!CONSENTS.every((k) => accept && accept[k] === true)) throw Object.assign(new Error('account/consent: every box is needed'), { code: 'account/consent' });
      // the password rule (at least MIN_PASSWORD characters), then the project's own policy where Firebase has one (RELEASE-BROWSER step 13)
      const weak = passwordProblem(password); if (weak) throw Object.assign(new Error('auth/weak-password: ' + weak), { code: 'auth/weak-password' });
      if (auth.checkPassword && !(await auth.checkPassword(password)).ok) throw Object.assign(new Error('auth/password-does-not-meet-requirements'), { code: 'auth/password-does-not-meet-requirements' });
      // the ticket lets the Identity Platform blocking function (functions/index.js beforeUserCreated) allow this address; without Identity
      // Platform the ticket is simply applied by the auth trigger. A ticket that cannot be had (offline, server not on yet) is not fatal here:
      // where the blocking function runs, Auth itself then refuses with a clear message
      try { await functions.call('signupTicket', { email, birthDate, accept: Object.fromEntries(CONSENTS.map((k) => [k, true])) }); }
      catch (e) {
        const why = String((e && (e.details?.code || e.message || e.code)) || '');
        if (/tooYoung/.test(why)) throw Object.assign(new Error('account/too-young: refused by the server'), { code: 'account/too-young' });
        // sign-up is not open (functions/account/gate.js) or stopped: no account is made, not even in Auth
        if (/signupClosed|feature\.off/.test(why)) throw Object.assign(new Error('auth/sign-up-closed: sign-up is not open'), { code: 'auth/sign-up-closed' });
      }
      let made;
      try { made = await auth.signUp(email, password); }
      catch (e) { if (/ageRequired|BLOCKING_FUNCTION/.test(String((e && (e.message || e.code)) || ''))) throw Object.assign(new Error('account/age-step: the server needs the age step first'), { code: 'account/age-step' }); throw e; }
      try { await functions.call('completeSignup', { birthDate, accept: Object.fromEntries(CONSENTS.map((k) => [k, true])) }); }
      catch (e) {
        if (/tooYoung/.test(String((e && (e.details?.code || e.message || e.code)) || ''))) { await auth.deleteCurrent?.().catch(() => {}); throw Object.assign(new Error('account/too-young: refused by the server'), { code: 'account/too-young' }); }
        pending?.save({ birthDate, accept: true });       // no connection or the server is not switched on yet: tried again at the next start (finishSignup)
        return { ...made, setupPending: true };
      }
      return made;
    },
    // a sign-up whose server step could not run: the details that waited in this tab's session are sent again
    async finishSignup(p) {
      try { await functions.call('completeSignup', { birthDate: p.birthDate, accept: Object.fromEntries(CONSENTS.map((k) => [k, true])) }); pending.clear(); return true; }
      catch (e) { if (/tooYoung/.test(String((e && (e.details?.code || e.message || e.code)) || ''))) { pending.clear(); await auth.deleteCurrent?.().catch(() => {}); } return false; }
    },
    async confirmAge({ birthDate, accept } = {}) {
      const age = ageOn(birthDate, now());
      if (age === null) throw Object.assign(new Error('account/birth-date: not a real date of birth'), { code: 'account/birth-date' });
      if (!CONSENTS.every((k) => accept && accept[k] === true)) throw Object.assign(new Error('account/consent: every box is needed'), { code: 'account/consent' });
      return call('completeSignup', { birthDate, accept: Object.fromEntries(CONSENTS.map((k) => [k, true])) });    // the server decides the age rule
    },
  };
}
