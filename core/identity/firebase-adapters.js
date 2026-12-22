// Adapters from the Firebase Auth and Functions SDKs to the interfaces identity.js uses (see fakes.js for the same
// interfaces in memory). The SDK modules are passed in (vendored build), so this file imports nothing.
// NOT YET RUN against the Auth emulator (download blocked in the build session); the stub test checks the translation only.
export function createFirebaseAuth({ sdk, auth, revokeEverywhere }) {   // revokeEverywhere: calls the server function that revokes refresh tokens (architecture 08)
  const toUser = async (u, force = false) => (u ? { uid: u.uid, claims: (await u.getIdTokenResult(force)).claims || {} } : null);
  return {
    async signUp(email, password) { const c = await sdk.createUserWithEmailAndPassword(auth, email, password); return { uid: c.user.uid }; },
    async signIn(email, password) { const c = await sdk.signInWithEmailAndPassword(auth, email, password); return { uid: c.user.uid }; },
    async resetPassword(email) { await sdk.sendPasswordResetEmail(auth, email); },        // Firebase's own reset email (the link opens Firebase's page)
    async reauth(password) { const u = auth.currentUser; if (!u || !u.email) throw Object.assign(new Error('auth/no-user'), { code: 'auth/no-user' }); await sdk.signInWithEmailAndPassword(auth, u.email, password); },
    async signOut({ everywhere = false } = {}) { if (everywhere && auth.currentUser) await revokeEverywhere?.(); await sdk.signOut(auth); },
    onChange(cb) { return sdk.onIdTokenChanged(auth, async (u) => cb(await toUser(u))); },
    async refresh() { if (auth.currentUser) await auth.currentUser.getIdToken(true); },   // onIdTokenChanged then reports the new claims
    current: () => (auth.currentUser ? { uid: auth.currentUser.uid, claims: {} } : null),
  };
}
export function createFirebaseFunctions({ sdk, functions }) {
  return { async call(name, data) { return (await sdk.httpsCallable(functions, name)(data)).data; } };
}
