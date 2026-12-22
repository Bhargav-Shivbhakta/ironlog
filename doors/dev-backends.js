// Browser stand-ins for sign-in, the household and purchases, so a door runs offline before Firebase is wired (the real adapters are
// core/identity/firebase-adapters.js). Same shapes as core/identity/fakes.js (which needs node:crypto and so is node-only).
// Made-up people only: Alex and Sam. PLACEHOLDER: replaced by Firebase Auth + the household functions.
export function devIdentityBackends({ me = { displayName: 'Alex', color: 'blue' }, partner = { displayName: 'Sam', color: 'green' } } = {}) {
  const user = { uid: 'dev-me', claims: {} };
  let hid = 'dev-home', name = 'Home', code = '', profile = { ...me }, members = [{ uid: 'dev-me', ...me }, { uid: 'dev-partner', ...partner }];
  const watchers = { profile: new Set(), members: new Set() };
  const tell = () => { watchers.profile.forEach((cb) => cb({ ...profile, householdId: hid })); watchers.members.forEach((cb) => cb(members.map((m) => ({ ...m })))); };
  const no = (c) => { throw Object.assign(new Error(c), { code: c }); };
  const auth = { onChange(cb) { queueMicrotask(() => cb(user)); return () => {}; }, async signIn() { return user; }, async signUp() { return user; }, async reauth(password) { if (!password || password === 'wrong') no('auth/wrong-password'); }, async signOut() {}, async refresh() { tell(); } };
  // the household functions (functions/sharing/household.js), kept in memory: enough to try create, invite, join, leave and remove
  const functions = { async call(fn, data = {}) {
    if (fn === 'createHousehold') { if (hid) no('already-exists'); hid = 'dev-home'; name = data.name || 'Home'; members = [{ uid: 'dev-me', ...profile }]; return { householdId: hid }; }
    if (fn === 'createInvite') { if (!hid) no('failed-precondition'); if (members.length >= 2) no('resource-exhausted'); code = 'DEMO1234'; return { code }; }
    if (fn === 'joinHousehold') { if (hid) no('already-exists'); if (String(data.code || '').toUpperCase() !== 'DEMO1234') no('not-found'); hid = 'dev-home'; members = [{ uid: 'dev-me', ...profile }, { uid: 'dev-partner', ...partner }]; return { householdId: hid }; }
    if (fn === 'leaveHousehold') { if (!hid) no('failed-precondition'); hid = ''; members = []; return { left: true }; }
    if (fn === 'removeMember') { if (!members.some((m) => m.uid === data.uid)) no('not-found'); members = members.filter((m) => m.uid !== data.uid); return { removed: true }; }
    return {};
  } };
  const store = { system: {
    getDoc: async (p) => (p.startsWith('households/') ? { name } : null),
    watchDoc(p, cb) { watchers.profile.add(cb); queueMicrotask(() => cb({ ...profile, householdId: hid })); return () => watchers.profile.delete(cb); },
    watchMembers(h, cb) { watchers.members.add(cb); queueMicrotask(() => cb(members.map((m) => ({ ...m })))); return () => watchers.members.delete(cb); },
    setProfile: async (f) => { profile = { ...profile, ...f }; members = members.map((m) => (m.uid === 'dev-me' ? { ...m, ...f } : m)); tell(); },
  } };
  return { auth, functions, store };
}
// Purchases (entitlements arrive in B7): in development and in the built pages every released app is open (Budget and Pledge are built now). `?own=none` locks the apps in LOCKED_DEMO so the locked "Get" state can still be looked at.
export const LOCKED_DEMO = ['budget', 'pledge'];
export const devOwned = (app, win = typeof window !== 'undefined' ? window : null) => !(win && /[?&]own=none/.test(win.location.search) && LOCKED_DEMO.includes(app));
