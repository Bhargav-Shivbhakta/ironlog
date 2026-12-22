// Identity engine (architecture 03 #4): sign-in, session, household, partner. Household changes go through callable
// functions (DATA-MODEL §3.2.1); this file never writes membership itself. Backends are injected:
//   auth {signUp, signIn, signOut, onChange, refresh}   functions {call(name, data)}   store (data/store, read-only system docs)
const PROFILE_FIELDS = ['displayName', 'color'];

export function createIdentity({ auth, functions, store, bus, allowSignUp = false }) {
  let user = null, profile = null, household = null, members = [], hid = null;
  let offProfile = null, offMembers = null, lastPartner;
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
    household = { hid, name: doc?.name ?? '' };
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
    if (u) offProfile = store.system.watchDoc(`users/${u.uid}`, (doc) => onProfile(doc));
    else announceHousehold();
  }
  auth.onChange((u) => { onUser(u).then(readyResolve, readyResolve); });

  const call = async (name, data) => { const r = await functions.call(name, data); await auth.refresh(); return r; };

  return {
    ready, session,
    me: () => (profile && user ? { uid: user.uid, displayName: profile.displayName, color: profile.color, householdId: profile.householdId || '' } : null),
    partner,
    household: () => (household ? { ...household, members: members.map((m) => ({ uid: m.uid, displayName: m.displayName, color: m.color })) } : null),
    async signIn({ email, password }) { return auth.signIn(email, password); },
    async reauth(password) { return auth.reauth(password); },      // the signed-in person types their password again (before a sensitive step)
    async signUp({ email, password }) {
      if (!allowSignUp) throw Object.assign(new Error('auth/sign-up-closed: accounts are created by the owner'), { code: 'auth/sign-up-closed' });
      return auth.signUp(email, password);
    },
    async signOut({ everywhere = false } = {}) { return auth.signOut({ everywhere }); },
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
