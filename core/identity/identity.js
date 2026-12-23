// Identity engine (architecture 03 #4): sign-in, session, household, partner. Household changes go through callable
// functions (DATA-MODEL §3.2.1); this file never writes membership itself. Backends are injected:
//   auth {signUp, signIn, signOut, onChange, refresh}   functions {call(name, data)}   store (data/store, read-only system docs)
const PROFILE_FIELDS = ['displayName', 'color'];

// The consents a new account gives. Sign-up, the age step and password reset are in account.js, loaded when one of them is first used.
export const CONSENTS = ['terms', 'privacy', 'notMedical', 'healthData'];

export function createIdentity({ auth, functions, store, bus, allowSignUp = false, pending = null, now = () => Date.now() }) {
  let user = null, profile = null, household = null, members = [], hid = null;
  let offProfile = null, offMembers = null, lastPartner;
  const PROFILE_WAIT = 4000;
  let readyResolve; const ready = new Promise((r) => { readyResolve = r; });

  // the profile is the current truth; the token's claim is only a hint until the profile has loaded (it can be stale)
  const hidNow = () => (profile ? profile.householdId || null : user?.claims?.hid || null);
  const session = () => (user ? { uid: user.uid, claims: user.claims || {}, hid: hidNow() } : null);
  const partner = () => { const m = members.find((x) => x.uid !== user?.uid); return m ? { uid: m.uid, displayName: m.displayName, color: m.color } : null; };

  function announceHousehold() {
    const p = partner()?.uid ?? null; const key = `${hid}|${p}`;
    if (key === lastPartner) return; lastPartner = key;
    bus.emit('household.changed', { hid: hid ?? null, partnerUid: p });
  }
  let gen = 0;   // each load supersedes the one before it, so a slow load can never leave a stale watcher behind
  async function loadHousehold(next) {
    next = next || null;
    if (next === hid && (offMembers || !next)) return;
    const mine = ++gen;
    offMembers?.(); offMembers = null; hid = next; members = []; household = null;
    if (!hid) { announceHousehold(); return; }
    const doc = await store.system.getDoc(`households/${hid}`).catch(() => null);
    if (mine !== gen) return;
    household = { hid, name: doc?.name ?? '', createdBy: doc?.createdBy || '' };
    offMembers = store.system.watchMembers(hid, (list) => { if (mine === gen) { members = list; announceHousehold(); } });
  }
  function onProfile(doc) {
    const had = profile; profile = doc;
    if (JSON.stringify(had) !== JSON.stringify(doc)) bus.emit('profile.changed', { uid: user.uid });
    return loadHousehold(hidNow());
  }
  async function onUser(u) {
    const sameUser = u && user && u.uid === user.uid;
    if (sameUser) { user = u; await loadHousehold(hidNow()); return; }      // token refreshed (claims changed)
    offProfile?.(); offMembers?.(); offProfile = offMembers = null;
    user = u; profile = null; household = null; members = []; hid = null; lastPartner = undefined;
    bus.emit('session.changed', { uid: u ? u.uid : null });
    if (u) {
      // Wait for the first profile answer before `ready` (review notes-launch 2026-12-22: a reload showed sign-in because `me()` was still
      // null). A device with no connection and no cached profile still gets past this after PROFILE_WAIT ms.
      let first; const firstProfile = new Promise((r) => { first = r; });
      offProfile = store.system.watchDoc(`users/${u.uid}`, (doc) => { onProfile(doc); first(); });
      await Promise.race([firstProfile, new Promise((r) => setTimeout(r, PROFILE_WAIT))]);
    } else announceHousehold();
  }
  auth.onChange((u) => { onUser(u).then(readyResolve, readyResolve); });

  const call = async (name, data) => { const r = await functions.call(name, data); await auth.refresh(); return r; };

  let account = null;
  const flows = () => (account || (account = import('./account.js').then((m) => m.accountFlows({ auth, functions, allowSignUp, pending, now, call }), (e) => { account = null; throw e; })));

  return {
    ready, session,
    // Signed in is enough: a brand-new account has no users/{uid} document until the server has written it (and never, if that step failed). Its
    // name and colour are empty until then; nothing that asks who is signed in may get null for them (crash on sign-up, 2026-12-22).
    me: () => (user ? { uid: user.uid, displayName: profile?.displayName || '', color: profile?.color || '', householdId: hidNow() || '' } : null),
    hasProfile: () => !!profile,
    partner,
    household: () => (household ? { ...household, members: members.map((m) => ({ uid: m.uid, displayName: m.displayName, color: m.color })) } : null),
    async signIn({ email, password }) { return auth.signIn(email, password); },
    async resetPassword(email) { return (await flows()).resetPassword(email); },
    async signUp(form) { return (await flows()).signUp(form); },
    async reauth(password) { return auth.reauth(password); },      // the signed-in person types their password again (before a sensitive step)
    // a sign-up whose server step could not run is finished at the next start (doors/door.js); most starts have nothing waiting
    async finishSignup() { const p = await pending?.load(); return p && user ? (await flows()).finishSignup(p) : false; },
    // an account made before sign-up asked for the date of birth has no ageBand yet (only the server writes it)
    needsAge: () => !!profile && !profile.ageBand,
    async confirmAge(form) { return (await flows()).confirmAge(form); },
    emailVerified: () => (user ? user.emailVerified !== false : true),       // unknown (dev backends) counts as verified
    async sendVerification() { if (!auth.sendVerification) throw Object.assign(new Error('unavailable'), { code: 'unavailable' }); return auth.sendVerification(); },
    async checkVerified() { if (!auth.reloadUser) return true; const ok = await auth.reloadUser(); if (ok && user) user = { ...user, emailVerified: true }; return ok; },
    async signOut({ everywhere = false } = {}) { return auth.signOut({ everywhere }); },
    signOutEverywhere() { return auth.signOut({ everywhere: true }); },
    setAiConsent: (on) => functions.call('setConsent', { ai: on === true }),
    createHousehold: (name) => call('createHousehold', { name }),
    invite: () => call('createInvite', {}),
    join: (code) => call('joinHousehold', { code }),
    leave: () => call('leaveHousehold', {}),
    requestDeletion: () => call('requestDeletion', {}),
    cancelDeletion: () => call('cancelDeletion', {}),
    removePartner() { const p = partner(); if (!p) throw new Error('no partner to remove'); return call('removeMember', { uid: p.uid }); },
    async setProfile(fields) {
      for (const k of Object.keys(fields)) if (!PROFILE_FIELDS.includes(k)) throw Object.assign(new Error(`cannot change ${k}`), { code: 'permission-denied' });
      return store.system.setProfile(fields);
    },
  };
}
