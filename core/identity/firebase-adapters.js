// Adapters from the Firebase Auth and Functions SDKs to the interfaces identity.js uses (see fakes.js for the same
// interfaces in memory). The SDK modules are passed in (vendored build), so this file imports nothing.
// NOT YET RUN against the Auth emulator (download blocked in the build session); the stub test checks the translation only.
export function createFirebaseAuth({ sdk, auth, revokeEverywhere }) {   // revokeEverywhere: calls the server function that revokes refresh tokens (functions/account/account.js revokeSessions)
  const toUser = async (u, force = false) => (u ? { uid: u.uid, emailVerified: u.emailVerified === true, claims: (await u.getIdTokenResult(force)).claims || {} } : null);
  const no = (c) => Object.assign(new Error(c), { code: c });
  return {
    // the verification email goes out right after the account is made (LAUNCH-READINESS AC-1); a failed send does not undo the account
    async signUp(email, password) { const c = await sdk.createUserWithEmailAndPassword(auth, email, password); let sent = true; try { await sdk.sendEmailVerification(c.user); } catch { sent = false; } return { uid: c.user.uid, verificationSent: sent }; },
    async signIn(email, password) { const c = await sdk.signInWithEmailAndPassword(auth, email, password); return { uid: c.user.uid }; },
    async resetPassword(email) { await sdk.sendPasswordResetEmail(auth, email); },        // Firebase's own reset email (the link opens Firebase's page)
    async sendVerification() { if (!auth.currentUser) throw no('auth/no-user'); await sdk.sendEmailVerification(auth.currentUser); },
    // after the person opened the link: read the account again and take a new ID token, so the server sees email_verified (onIdTokenChanged reports it)
    async reloadUser() { const u = auth.currentUser; if (!u) return false; await u.reload(); await u.getIdToken(true); return auth.currentUser.emailVerified === true; },
    async deleteCurrent() { if (auth.currentUser) await auth.currentUser.delete(); },    // only right after sign-up, when the server refused the age (the sign-in is seconds old)
    async reauth(password) { const u = auth.currentUser; if (!u || !u.email) throw no('auth/no-user'); await sdk.signInWithEmailAndPassword(auth, u.email, password); },
    // everywhere: the server revokes every refresh token first; if it cannot, nothing is signed out and the caller says so (never a silent local-only sign-out)
    async signOut({ everywhere = false } = {}) { if (everywhere && auth.currentUser) { if (!revokeEverywhere) throw no('unavailable'); await revokeEverywhere(); } await sdk.signOut(auth); },
    onChange(cb) { return sdk.onIdTokenChanged(auth, async (u) => cb(await toUser(u))); },
    async refresh() { if (auth.currentUser) await auth.currentUser.getIdToken(true); },   // onIdTokenChanged then reports the new claims
    current: () => (auth.currentUser ? { uid: auth.currentUser.uid, emailVerified: auth.currentUser.emailVerified === true, claims: {} } : null),
  };
}
export function createFirebaseFunctions({ sdk, functions }) {
  return { async call(name, data) { return (await sdk.httpsCallable(functions, name)(data)).data; } };
}
