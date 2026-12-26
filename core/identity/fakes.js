// Node-only test doubles for sign-in and the household functions (the real ones are Firebase Auth and the callable
// Cloud Functions of DATA-MODEL §3.2.1, run in the emulator once it can be downloaded). Same interfaces as the real adapters:
//   auth:      signUp(email, pw) / signIn(email, pw) / signOut({everywhere}) / onChange(cb) / refresh() / current()
//   functions: call(name, data) -> result, throws {code}
import { createHash, randomBytes } from 'node:crypto';
import { defaultShares } from '../../data/sharing-levels.js';

const fail = (code, msg) => Object.assign(new Error(`${code}: ${msg}`), { code });

export function createFakeAuthService({ onUserCreated = () => {} } = {}) {
  const users = new Map();   // email -> {uid, password, claims}
  const byUid = new Map(); const clients = new Set(); let n = 0;
  const svc = {
    users, byUid, resets: [],         // resets: the emails a reset link went to (only accounts that exist get one)
    setClaims(uid, claims) { byUid.get(uid).claims = { ...claims }; },
    revokeAll(uid) { for (const c of clients) if (c._uid === uid) c._set(null); },
    client() {
      const c = { _uid: null,
        _cbs: new Set(),
        _set(uid) { c._uid = uid; for (const cb of [...c._cbs]) cb(uid ? { uid, email: byUid.get(uid).email, claims: { ...byUid.get(uid).claims } } : null); },
        current: () => (c._uid ? { uid: c._uid, email: byUid.get(c._uid).email, claims: { ...byUid.get(c._uid).claims } } : null),
        onChange(cb) { c._cbs.add(cb); queueMicrotask(() => cb(c.current())); return () => c._cbs.delete(cb); },
        async signUp(email, password) {
          if (users.has(email)) throw fail('auth/email-already-in-use', email);
          if (String(password).length < 10) throw fail('auth/weak-password', 'at least 10 characters');
          const uid = `uid${++n}`; const u = { uid, email, password, claims: {} }; users.set(email, u); byUid.set(uid, u);
          await onUserCreated(uid, email); c._set(uid); return { uid };
        },
        async signIn(email, password) {
          const u = users.get(email); if (!u || u.password !== password) throw fail('auth/invalid-credential', 'wrong email or password');
          c._set(u.uid); return { uid: u.uid };
        },
        async resetPassword(email) { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email))) throw fail('auth/invalid-email', email); if (users.has(email)) svc.resets.push(email); else throw fail('auth/user-not-found', email); },
        // the signed-in person's own steps: password again first; a new email waits in `pendingEmail` until its link is "opened"
        async reauth(password) { const u = c._uid && byUid.get(c._uid); if (!u) throw fail('auth/no-user', 'auth/no-user'); if (u.password !== password) throw fail('auth/invalid-credential', 'auth/invalid-credential'); },
        async changePassword(current, next) { await c.reauth(current); byUid.get(c._uid).password = next; },
        async changeEmail(next, password) { await c.reauth(password); byUid.get(c._uid).pendingEmail = next; },
        async signOut({ everywhere = false } = {}) { const uid = c._uid; if (everywhere && uid) svc.revokeAll(uid); else c._set(null); },
        async refresh() { c._set(c._uid); },
      };
      clients.add(c); return c;
    },
  };
  return svc;
}

// The callable functions, written against the in-memory server as the admin SDK would (no rules apply).
export function createFakeFunctions({ server, authService, clock = Date.now, caller }) {
  const sha = (s) => createHash('sha256').update(s).digest('hex');
  const user = (uid) => server.read(`users/${uid}`);
  const memberDocs = (hid) => server.list(`households/${hid}/members`);
  const limit = (uid) => server.read(`limits/${uid}`) || { invites: {}, fails: [], lockedUntil: 0 };
  const saveLimit = (uid, l) => server.docs.set(`limits/${uid}`, l);
  const day = () => new Date(clock()).getUTCDate() + ':' + new Date(clock()).getUTCMonth();
  const needs = (uid) => { if (!uid) throw fail('unauthenticated', 'sign in first'); return uid; };
  const writeShares = (uid) => defaultShares(uid).map((s) => ({ op: 'set', path: `users/${uid}/shares/${s.kind}`, data: { owner: uid, level: s.level } }));
  const setUser = (uid, patch) => server.commit([{ op: 'set', path: `users/${uid}`, data: patch, merge: true }]);

  const fns = {
    createHousehold({ name = 'Home' } = {}, uid) {
      if (user(uid)?.householdId) throw fail('failed-precondition', 'already in a household');
      const hid = `hh_${randomBytes(6).toString('hex')}`;
      server.commit([{ op: 'set', path: `households/${hid}`, data: { name, createdAt: clock() } },
        { op: 'set', path: `households/${hid}/members/${uid}`, data: { uid, displayName: user(uid).displayName, color: user(uid).color, joinedAt: clock() } },
        { op: 'set', path: `users/${uid}`, data: { householdId: hid }, merge: true }, ...writeShares(uid)]);
      authService.setClaims(uid, { hid }); return { hid };
    },
    createInvite(_, uid) {
      const hid = user(uid)?.householdId; if (!hid) throw fail('failed-precondition', 'no household');
      if (memberDocs(hid).length >= 2) throw fail('failed-precondition', 'household is full');
      const l = limit(uid); const d = day();
      if ((l.invites[d] || 0) >= 5) throw fail('resource-exhausted', 'at most 5 invites a day');
      l.invites = { [d]: (l.invites[d] || 0) + 1 }; saveLimit(uid, l);
      for (const inv of server.list('invites')) if (inv.data.createdBy === uid && !inv.data.usedBy) server.commit([{ op: 'delete', path: `invites/${inv.id}` }]);
      const code = randomBytes(6).toString('base64url').slice(0, 8).toUpperCase(); const expiresAt = clock() + 24 * 3600_000;
      server.commit([{ op: 'set', path: `invites/${sha(code)}`, data: { hid, createdBy: uid, expiresAt, usedBy: null } }]);
      return { code, expiresAt };
    },
    joinHousehold({ code }, uid) {
      if (user(uid)?.householdId) throw fail('failed-precondition', 'already in a household');
      const l = limit(uid); const now = clock();
      if (l.lockedUntil > now) throw fail('resource-exhausted', 'too many tries, try again later');
      const inv = server.read(`invites/${sha(String(code).toUpperCase())}`);
      const bad = !inv || inv.usedBy || inv.expiresAt < now;
      if (bad) {
        l.fails = [...l.fails.filter((t) => t > now - 3600_000), now];
        if (l.fails.length >= 5) { l.lockedUntil = now + 3600_000; l.fails = []; }
        saveLimit(uid, l); throw fail('not-found', 'that code does not work');
      }
      if (memberDocs(inv.hid).length >= 2) throw fail('failed-precondition', 'household is full');
      server.commit([{ op: 'update', path: `invites/${sha(String(code).toUpperCase())}`, data: { usedBy: uid } },
        { op: 'set', path: `households/${inv.hid}/members/${uid}`, data: { uid, displayName: user(uid).displayName, color: user(uid).color, joinedAt: now } },
        { op: 'set', path: `users/${uid}`, data: { householdId: inv.hid }, merge: true }, ...writeShares(uid)]);
      authService.setClaims(uid, { hid: inv.hid }); return { hid: inv.hid };
    },
    // functions/account/account.js in memory: the age band, once; under 18 refused (the client checks first)
    completeSignup({ birthDate } = {}, uid) {
      const y = Number(String(birthDate || '').slice(0, 4)); if (!y) throw fail('invalid-argument', 'date of birth');
      const age = new Date(clock()).getUTCFullYear() - y; if (age < 18) throw Object.assign(fail('failed-precondition', 'account.tooYoung'), { details: { code: 'account.tooYoung' } });
      if (!user(uid)?.ageBand) setUser(uid, { ageBand: age < 30 ? '18-29' : age < 45 ? '30-44' : age < 60 ? '45-59' : '60+', birthYear: y });
      return { ageBand: user(uid).ageBand };
    },
    revokeSessions(_, uid) { authService.revokeAll(uid); return { revokedAt: clock() }; },
    leaveHousehold(_, uid) { return remove(uid, uid); },
    removeMember({ uid: target }, uid) {
      const hid = user(uid)?.householdId; if (!hid || !server.read(`households/${hid}/members/${target}`) || target === uid) throw fail('permission-denied', 'not your partner');
      return remove(uid, target);
    },
  };
  function remove(by, target) {
    const hid = user(target)?.householdId; if (!hid) throw fail('failed-precondition', 'no household');
    const ops = [{ op: 'delete', path: `households/${hid}/members/${target}` }, { op: 'set', path: `users/${target}`, data: { householdId: '' }, merge: true }];
    if (memberDocs(hid).length <= 1) ops.push({ op: 'delete', path: `households/${hid}` });   // last one out: the household goes
    server.commit(ops); authService.setClaims(target, {}); authService.byUid.get(target); return { ok: true };
  }
  return { call: async (name, data) => { if (!fns[name]) throw fail('not-found', name); return fns[name](data, needs(caller())); } };
}
