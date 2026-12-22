// Identity engine (architecture 03 #4): sign-in, session, household, partner. Household changes go through callable
// functions (DATA-MODEL §3.2.1); this file never writes membership itself. Backends are injected:
//   auth {signUp, signIn, signOut, onChange, refresh}   functions {call(name, data)}   store (data/store, read-only system docs)
const PROFILE_FIELDS = ['displayName', 'color'];

// The sign-up age gate: the CEO's minimum age (DECISIONS 2026-12-17 "minimum age 18"); the server (functions/account/account.js) checks again.
export const MIN_AGE = 18;
export const CONSENTS = ['terms', 'privacy', 'notMedical', 'healthData'];
// whole years from a 'YYYY-MM-DD' date of birth to today; null for a date that is not real or is in the future (same rule as the server)
export function ageOn(birthDate, nowMs) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthDate || '')); if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3], t = Date.UTC(y, mo - 1, d), back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || t > nowMs) return null;
  const n = new Date(nowMs); let age = n.getUTCFullYear() - y; if (n.getUTCMonth() + 1 < mo || (n.getUTCMonth() + 1 === mo && n.getUTCDate() < d)) age -= 1;   // utc-ok: same day rule as the server
  return age >= 0 && age <= 120 ? age : null;
}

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

  return {
    ready, session,
    // Signed in is enough: a brand-new account has no users/{uid} document until the server has written it (and never, if that step failed). Its
    // name and colour are empty until then; nothing that asks who is signed in may get null for them (crash on sign-up, 2026-12-22).
    me: () => (user ? { uid: user.uid, displayName: profile?.displayName || '', color: profile?.color || '', householdId: hidNow() || '' } : null),
    hasProfile: () => !!profile,
    partner,
    household: () => (household ? { ...household, members: members.map((m) => ({ uid: m.uid, displayName: m.displayName, color: m.color })) } : null),
    async signIn({ email, password }) { return auth.signIn(email, password); },
    // Forgot password: Firebase sends its reset email. The answer is the same whether or not an account uses the address (no account lookup by
    // email); only a malformed address, no connection or too many tries are told apart.
    async resetPassword(email) {
      if (!auth.resetPassword) throw Object.assign(new Error('auth/unavailable: password reset is not available here'), { code: 'unavailable' });
      try { await auth.resetPassword(String(email || '').trim()); }
      catch (e) { const c = String((e && e.code) || ''); if (/invalid-email|network|unavailable|too-many-requests/.test(c)) throw e; }
      return { sent: true };
    },
    async reauth(password) { return auth.reauth(password); },      // the signed-in person types their password again (before a sensitive step)
    // Sign-up (LAUNCH-READINESS LG-5, LG-6, AC-1): the age and the four consents are checked BEFORE any account exists (under the
    // minimum age nothing is made or stored); then the account, the verification email, and completeSignup on the server, which checks the
    // age again and records the band and consents. If the server refuses the age, the seconds-old account is deleted at once.
    async signUp({ email, password, birthDate, accept } = {}) {
      if (!allowSignUp) throw Object.assign(new Error('auth/sign-up-closed: accounts are created by the owner'), { code: 'auth/sign-up-closed' });
      const age = ageOn(birthDate, now());
      if (age === null) throw Object.assign(new Error('account/birth-date: not a real date of birth'), { code: 'account/birth-date' });
      if (age < MIN_AGE) throw Object.assign(new Error('account/too-young: under the minimum age'), { code: 'account/too-young' });
      if (!CONSENTS.every((k) => accept && accept[k] === true)) throw Object.assign(new Error('account/consent: every box is needed'), { code: 'account/consent' });
      // the ticket lets the Identity Platform blocking function (functions/index.js beforeUserCreated) allow this address; without Identity
      // Platform the ticket is simply applied by the auth trigger. A ticket that cannot be had (offline, server not on yet) is not fatal here:
      // where the blocking function runs, Auth itself then refuses with a clear message
      try { await functions.call('signupTicket', { email, birthDate, accept: Object.fromEntries(CONSENTS.map((k) => [k, true])) }); }
      catch (e) { if (/tooYoung/.test(String((e && (e.details?.code || e.message || e.code)) || ''))) throw Object.assign(new Error('account/too-young: refused by the server'), { code: 'account/too-young' }); }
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
    // a sign-up whose server step could not run is finished at the next start (doors/door.js); the details wait in this tab's session only
    async finishSignup() {
      const p = await pending?.load(); if (!p || !user) return false;
      try { await functions.call('completeSignup', { birthDate: p.birthDate, accept: Object.fromEntries(CONSENTS.map((k) => [k, true])) }); pending.clear(); return true; }
      catch (e) { if (/tooYoung/.test(String((e && (e.details?.code || e.message || e.code)) || ''))) { pending.clear(); await auth.deleteCurrent?.().catch(() => {}); } return false; }
    },
    // an account made before sign-up asked for the date of birth has no ageBand yet (only the server writes it)
    needsAge: () => !!profile && !profile.ageBand,
    async confirmAge({ birthDate, accept } = {}) {
      const age = ageOn(birthDate, now());
      if (age === null) throw Object.assign(new Error('account/birth-date: not a real date of birth'), { code: 'account/birth-date' });
      if (!CONSENTS.every((k) => accept && accept[k] === true)) throw Object.assign(new Error('account/consent: every box is needed'), { code: 'account/consent' });
      return call('completeSignup', { birthDate, accept: Object.fromEntries(CONSENTS.map((k) => [k, true])) });    // the server decides the age rule
    },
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
