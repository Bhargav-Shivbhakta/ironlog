// Adapters from the Firebase Auth and Functions SDKs to the interfaces identity.js uses (see fakes.js for the same
// interfaces in memory). The SDK modules are passed in (vendored build), so this file imports nothing.
// NOT YET RUN against the Auth emulator (download blocked in the build session); the stub test checks the translation only.
//   continueUrl: where the "Continue" button of the email links (verify, reset, change email) leads back to (the app's own page). Firebase
//   refuses an address that is not an authorised domain (docs/RELEASE-BROWSER.md step 13); then the email is sent without it, never not at all.
export function createFirebaseAuth({ sdk, auth, revokeEverywhere, continueUrl = null }) {   // revokeEverywhere: calls the server function that revokes refresh tokens (functions/account/account.js revokeSessions)
  const toUser = async (u, force = false) => (u ? { uid: u.uid, email: u.email || '', emailVerified: u.emailVerified === true, claims: (await u.getIdTokenResult(force)).claims || {} } : null);
  const no = (c) => Object.assign(new Error(c), { code: c });
  const settings = () => (continueUrl ? { url: continueUrl, handleCodeInApp: false } : undefined);
  // send with the continue link; an address Firebase does not accept (not an authorised domain yet) is dropped, the email still goes
  const withLink = async (send) => { const s = settings(); if (!s) return send(undefined); try { return await send(s); } catch (e) { if (/continue-uri|unauthorized-domain/.test(String(e && e.code))) return send(undefined); throw e; } };
  const me = () => { const u = auth.currentUser; if (!u || !u.email) throw no('auth/no-user'); return u; };
  // the signed-in person types their password again: a fresh sign-in on the SAME account (Firebase's re-authentication)
  const reauth = async (password) => { const u = me();
    if (sdk.reauthenticateWithCredential && sdk.EmailAuthProvider) await sdk.reauthenticateWithCredential(u, sdk.EmailAuthProvider.credential(u.email, password));
    else await sdk.signInWithEmailAndPassword(auth, u.email, password); };
  return {
    // the verification email goes out right after the account is made (LAUNCH-READINESS AC-1); a failed send does not undo the account
    async signUp(email, password) { const c = await sdk.createUserWithEmailAndPassword(auth, email, password); let sent = true; try { await withLink((s) => sdk.sendEmailVerification(c.user, s)); } catch { sent = false; } return { uid: c.user.uid, verificationSent: sent }; },
    async signIn(email, password) { const c = await sdk.signInWithEmailAndPassword(auth, email, password); return { uid: c.user.uid }; },
    // Firebase's reset email; its link opens our own page when the console's action URL is set (doors/auth-action.js)
    async resetPassword(email) { await withLink((s) => sdk.sendPasswordResetEmail(auth, email, s)); },
    async sendVerification() { if (!auth.currentUser) throw no('auth/no-user'); await withLink((s) => sdk.sendEmailVerification(auth.currentUser, s)); },
    // the project's password policy (Firebase console, docs/RELEASE-BROWSER.md step 13), when the SDK can read it: {ok, minLength?}. No policy
    // set or no answer: ok (our own 10-character minimum is checked first, core/identity/auth-errors.js)
    async checkPassword(password) { if (!sdk.validatePassword) return { ok: true }; try { const s = await sdk.validatePassword(auth, password); return { ok: s.isValid !== false, minLength: s.passwordPolicy?.customStrengthOptions?.minPasswordLength }; } catch { return { ok: true }; } },
    // after the person opened the link: read the account again and take a new ID token, so the server sees email_verified (onIdTokenChanged reports it)
    async reloadUser() { const u = auth.currentUser; if (!u) return false; await u.reload(); await u.getIdToken(true); return auth.currentUser.emailVerified === true; },
    async deleteCurrent() { if (auth.currentUser) await auth.currentUser.delete(); },    // only right after sign-up, when the server refused the age (the sign-in is seconds old)
    reauth,
    // change the password: the current one first (re-authentication), then the new one. Firebase ends the other devices' sessions on a
    // password change; this device gets a new token
    async changePassword(current, next) { await reauth(current); await sdk.updatePassword(me(), next); },
    // change the email: the password first, then Firebase emails a link to the NEW address; the address changes only when that link is
    // opened, and Firebase then tells the OLD address, with a link to undo it (the "Email address change" email)
    async changeEmail(newEmail, password) { await reauth(password); await withLink((s) => sdk.verifyBeforeUpdateEmail(me(), newEmail, s)); },
    // the email links' codes, for our own action page (doors/auth-action.js)
    async checkCode(code) { const i = await sdk.checkActionCode(auth, code); return { operation: i.operation, email: (i.data && i.data.email) || '', previousEmail: (i.data && i.data.previousEmail) || '' }; },
    async applyCode(code) { await sdk.applyActionCode(auth, code); },
    async resetEmailOf(code) { return sdk.verifyPasswordResetCode(auth, code); },
    async confirmReset(code, password) { await sdk.confirmPasswordReset(auth, code, password); },
    // everywhere: the server revokes every refresh token first; if it cannot, nothing is signed out and the caller says so (never a silent local-only sign-out)
    async signOut({ everywhere = false } = {}) { if (everywhere && auth.currentUser) { if (!revokeEverywhere) throw no('unavailable'); await revokeEverywhere(); } await sdk.signOut(auth); },
    onChange(cb) { return sdk.onIdTokenChanged(auth, async (u) => cb(await toUser(u))); },
    async refresh() { if (auth.currentUser) await auth.currentUser.getIdToken(true); },   // onIdTokenChanged then reports the new claims
    current: () => (auth.currentUser ? { uid: auth.currentUser.uid, email: auth.currentUser.email || '', emailVerified: auth.currentUser.emailVerified === true, claims: {} } : null),
  };
}
export function createFirebaseFunctions({ sdk, functions }) {
  return { async call(name, data) { return (await sdk.httpsCallable(functions, name)(data)).data; } };
}
