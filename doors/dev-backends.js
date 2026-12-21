// Browser stand-ins for sign-in, the household and purchases, so a door runs offline before Firebase is wired (the real adapters are
// core/identity/firebase-adapters.js). Same shapes as core/identity/fakes.js (which needs node:crypto and so is node-only).
// Made-up people only: Alex and Sam. PLACEHOLDER: replaced by Firebase Auth + the household functions.
export function devIdentityBackends({ me = { displayName: 'Alex', color: 'blue' }, partner = { displayName: 'Sam', color: 'green' } } = {}) {
  const user = { uid: 'dev-me', claims: {} }, hid = 'dev-home';
  const members = [{ uid: 'dev-me', ...me }, { uid: 'dev-partner', ...partner }];
  const auth = { onChange(cb) { queueMicrotask(() => cb(user)); return () => {}; }, async signIn() { return user; }, async signUp() { return user; }, async signOut() {}, async refresh() {} };
  const functions = { async call() { return {}; } };
  const store = { system: {
    getDoc: async (p) => (p.startsWith('households/') ? { name: 'Home' } : null),
    watchDoc(p, cb) { queueMicrotask(() => cb({ displayName: me.displayName, color: me.color, householdId: hid })); return () => {}; },
    watchMembers(h, cb) { queueMicrotask(() => cb(members)); return () => {}; },
    setProfile: async () => {},
  } };
  return { auth, functions, store };
}
// Purchases (entitlements arrive in B7): in development and in the built pages every released app is open (Budget and Pledge are built now). `?own=none` locks the apps in LOCKED_DEMO so the locked "Get" state can still be looked at.
export const LOCKED_DEMO = ['budget', 'pledge'];
export const devOwned = (app, win = typeof window !== 'undefined' ? window : null) => !(win && /[?&]own=none/.test(win.location.search) && LOCKED_DEMO.includes(app));
