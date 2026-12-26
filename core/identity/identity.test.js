import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIdentity } from './identity.js';
import { createFakeAuthService, createFakeFunctions } from './fakes.js';
import { createBus } from '../bus/bus.js';
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { SHAREABLE } from '../../data/kinds.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 6; i++) await tick(); };

function world() {
  const clock = { t: Date.UTC(2026, 11, 17, 12) };
  const server = createMemoryServer({ clock: () => clock.t });
  const authService = createFakeAuthService({ onUserCreated: (uid, email) => { server.commit([{ op: 'set', path: `users/${uid}`, data: { displayName: email.split('@')[0], color: '#6a5acd', householdId: '' } }]); } });
  const person = ({ allowSignUp = true } = {}) => {
    const auth = authService.client(); const bus = createBus({ now: () => clock.t });
    const backend = createMemoryBackend({ server }); const store = createStore({ backend, bus });
    const functions = createFakeFunctions({ server, authService, clock: () => clock.t, caller: () => auth.current()?.uid });
    const id = createIdentity({ auth, functions, store, bus, allowSignUp, now: () => clock.t });
    store.plug({ session: id.session, permit: () => false });
    const events = []; for (const t of ['session.changed', 'household.changed', 'profile.changed']) bus.on(t, (e) => events.push([t, e.data]));
    return { id, auth, bus, store, events, backend };
  };
  return { server, authService, clock, person };
}
const ADULT = { birthDate: '1990-03-04', accept: { terms: true, privacy: true, notMedical: true, healthData: true } };
const signedUp = async (w, email) => { const p = w.person(); await p.id.ready; await p.id.signUp({ email, password: 'sample-pass-1', ...ADULT }); await settle(); return p; };

test('sign-up creates the profile; session, store plug and me() agree; session.changed fires', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test');
  assert.equal(a.id.session().uid, 'uid1'); assert.equal(a.id.me().displayName, 'sam'); assert.equal(a.id.household(), null);
  await a.bus.idle(); assert.ok(a.events.some(([t, d]) => t === 'session.changed' && d.uid === 'uid1'));
  assert.ok(a.events.some(([t]) => t === 'profile.changed'));
  const ref = await a.store.create('cardio', { date: 'd' }); assert.equal(ref.path, 'users/uid1/cardio/' + ref.id);
});

test('sign-up can be closed (owner creates accounts); wrong password is refused', async () => {
  const w = world(); const p = w.person({ allowSignUp: false }); await p.id.ready;
  await assert.rejects(p.id.signUp({ email: 'x@example.test', password: 'sample-pass-1' }), /sign-up-closed/);
  const a = await signedUp(w, 'sam@example.test'); await a.id.signOut();
  await assert.rejects(a.id.signIn({ email: 'sam@example.test', password: 'nope-nope-1' }), /invalid-credential/);
  await a.id.signIn({ email: 'sam@example.test', password: 'sample-pass-1' }); await settle(); assert.equal(a.id.session().uid, 'uid1');
});

test('sign-out ends the session, stops data calls and tells everyone; late listeners get the current session once', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test');
  await a.id.signOut(); await settle(); await a.bus.idle();
  assert.equal(a.id.session(), null); assert.equal(a.id.me(), null);
  assert.equal(a.events.filter(([t]) => t === 'session.changed').at(-1)[1].uid, null);
  await assert.rejects(a.store.create('cardio', { date: 'd' }), /session/);
  const late = []; a.bus.on('session.changed', (e) => late.push([e.data.uid, e.source])); await a.bus.idle();
  assert.deepEqual(late, [[null, 'replay']]);
});

test('sign out everywhere ends the session on every device', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test');
  const other = w.person(); await other.id.ready; await other.id.signIn({ email: 'sam@example.test', password: 'sample-pass-1' }); await settle();
  assert.equal(other.id.session().uid, 'uid1');
  await a.id.signOut({ everywhere: true }); await settle();
  assert.equal(a.id.session(), null); assert.equal(other.id.session(), null);
});

test('household: create, invite, partner joins; both see each other; default shares written at view (R-9, 2026-12-18)', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test'); const b = await signedUp(w, 'alex@example.test');
  await a.id.createHousehold('Home'); await settle();
  assert.ok(a.id.household().hid); assert.equal(a.id.partner(), null); assert.equal(a.id.session().claims.hid, a.id.household().hid);
  const { code } = await a.id.invite(); assert.match(code, /^[A-Z0-9_-]{8}$/);
  assert.equal(w.server.list('invites')[0].data.usedBy, null); assert.ok(!JSON.stringify(w.server.list('invites')).includes(code), 'only a hash is stored');
  await b.id.join(code); await settle(); await a.bus.idle(); await b.bus.idle();
  assert.equal(b.id.partner().uid, 'uid1'); assert.equal(a.id.partner().uid, 'uid2'); assert.equal(b.id.household().members.length, 2);
  assert.equal(a.events.filter(([t]) => t === 'household.changed').at(-1)[1].partnerUid, 'uid2');
  const shares = w.server.list('users/uid2/shares'); assert.equal(shares.length, SHAREABLE.length); assert.ok(shares.every((s) => s.data.level === 'view' && s.data.owner === 'uid2'));
});

test('invite rules: single use, expiry, household full, 5 invites a day, lock after 5 wrong tries', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test'); const b = await signedUp(w, 'alex@example.test'); const c = await signedUp(w, 'kim@example.test');
  await a.id.createHousehold('Home'); const { code } = await a.id.invite(); await b.id.join(code); await settle();
  await assert.rejects(c.id.join(code), /not-found/, 'used code');
  await assert.rejects(a.id.invite(), /full/, 'two members at most');
  const w2 = world(); const x = await signedUp(w2, 'sam@example.test'); const y = await signedUp(w2, 'alex@example.test');
  await x.id.createHousehold('Home'); const inv = await x.id.invite(); w2.clock.t += 25 * 3600_000;
  await assert.rejects(y.id.join(inv.code), /not-found/, 'expired after 24 h');
  for (let i = 0; i < 4; i++) await assert.rejects(y.id.join('WRONGCODE'), /not-found/); // with the expired one, 5 failures
  await assert.rejects(y.id.join('WRONGCODE'), /too many tries/);
  w2.clock.t += 3601_000; await assert.rejects(y.id.join('WRONGCODE'), /not-found/, 'lock lasts one hour');
  const w3 = world(); const p = await signedUp(w3, 'sam@example.test'); await p.id.createHousehold('Home');
  for (let i = 0; i < 5; i++) await p.id.invite(); await assert.rejects(p.id.invite(), /5 invites/);
});

test('leave: partner loses access at once, claims refresh, the other side hears partner gone; last one out deletes the household', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test'); const b = await signedUp(w, 'alex@example.test');
  await a.id.createHousehold('Home'); await b.id.join((await a.id.invite()).code); await settle();
  await b.id.leave(); await settle(); await a.bus.idle(); await b.bus.idle();
  assert.equal(b.id.household(), null); assert.equal(b.id.partner(), null); assert.equal(b.id.session().claims.hid, undefined);
  assert.equal(a.id.partner(), null); assert.equal(a.events.filter(([t]) => t === 'household.changed').at(-1)[1].partnerUid, null);
  const hid = a.id.household().hid; await a.id.leave(); await settle();
  assert.equal(w.server.read(`households/${hid}`), undefined);
});

test('removePartner removes the other member', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test'); const b = await signedUp(w, 'alex@example.test');
  await a.id.createHousehold('Home'); await b.id.join((await a.id.invite()).code); await settle();
  await a.id.removePartner(); await settle();
  assert.equal(a.id.partner(), null); assert.equal(b.id.household(), null);
});

test('profile: only name and colour can be changed from the app', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test');
  await a.id.setProfile({ displayName: 'Sam R', color: '#222' }); await settle();
  assert.equal(a.id.me().displayName, 'Sam R');
  await assert.rejects(a.id.setProfile({ householdId: 'hh_x' }), /cannot change/);
});

test('the partner path works end to end with the real permit: view-only partner can read, not write', async () => {
  const { createPermit } = await import('../../data/sharing-levels.js');
  const w = world(); const a = await signedUp(w, 'sam@example.test'); const b = await signedUp(w, 'alex@example.test');
  await a.id.createHousehold('Home'); await b.id.join((await a.id.invite()).code); await settle();
  await a.store.create('cardio', { date: 'd', n: 1 }, { id: 'c1' }); await settle();
  // build a second store for b with a real permit fed by a's share docs
  const level = { v: 'view' };
  const store2 = createStore({ backend: createMemoryBackend({ server: w.server }), bus: createBus() });
  store2.plug({ session: b.id.session, permit: createPermit({ me: () => b.id.session().uid, partnerOf: () => b.id.partner()?.uid, levelOf: () => level.v }), historyEntry: (op) => ({ ...op }) });
  assert.equal((await store2.query('cardio', [], { owner: 'uid1', source: 'server' })).length, 1);
  await assert.rejects(store2.update({ kind: 'cardio', id: 'c1', owner: 'uid1' }, { n: 2 }), /no write access/);
  level.v = 'edit'; await store2.update({ kind: 'cardio', id: 'c1', owner: 'uid1' }, { n: 2 }); await settle();
  assert.equal(w.server.read('users/uid1/cardio/c1').n, 2); assert.equal(w.server.read('users/uid1/cardio/c1').updatedBy, 'uid2');
});

test('forgot password: a reset email for an account, the same answer for an unknown address, a malformed one is refused', async () => {
  const w = world(), a = await signedUp(w, 'alex@example.test'); await a.id.signOut(); await settle();
  assert.deepEqual(await a.id.resetPassword('alex@example.test'), { sent: true });
  assert.deepEqual(await a.id.resetPassword('nobody@example.test'), { sent: true }, 'an unknown address gets the same answer');
  assert.deepEqual(w.authService.resets, ['alex@example.test'], 'only the real account gets a link');
  await assert.rejects(a.id.resetPassword('not-an-email'), (e) => /invalid-email/.test(e.code));
});

// ---------------- launch: age, consents, verification, sign out everywhere (LAUNCH-READINESS LG-5, LG-6, AC-1, AC-7) ----------------
test('sign-up age gate: under 18 (and so under 13) or an impossible date makes no account at all; every consent box is needed', async () => {
  const w = world(); const p = w.person(); await p.id.ready;
  for (const [birthDate, code] of [['2015-01-01', 'account/too-young'], ['2009-06-01', 'account/too-young'], ['2008-12-18', 'account/too-young'], ['2001-02-30', 'account/birth-date'], ['2030-01-01', 'account/birth-date'], ['', 'account/birth-date']])
    await assert.rejects(p.id.signUp({ email: 'kid@example.test', password: 'sample-pass-1', birthDate, accept: ADULT.accept }), (e) => e.code === code, birthDate);
  for (const k of ['terms', 'privacy', 'notMedical', 'healthData'])
    await assert.rejects(p.id.signUp({ email: 'kid@example.test', password: 'sample-pass-1', birthDate: '1990-01-01', accept: { ...ADULT.accept, [k]: false } }), (e) => e.code === 'account/consent', k);
  assert.equal(w.authService.users.size, 0, 'no account was made'); assert.equal(p.id.session(), null);
  const r = await p.id.signUp({ email: 'adult@example.test', password: 'sample-pass-1', birthDate: '2008-12-17', accept: ADULT.accept });   // 18 today
  assert.ok(r.uid); await settle(); assert.equal(w.server.read(`users/${r.uid}`).ageBand, '18-29');
});
test('the server refusing the age deletes the seconds-old account; a server that cannot be reached leaves the step for the next start', async () => {
  const w = world(); const p = w.person(); await p.id.ready; const deleted = [];
  p.auth.deleteCurrent = async () => { deleted.push(p.auth.current().uid); };
  const realCall = p.id; void realCall;
  const tooYoung = createIdentity({ auth: p.auth, functions: { call: async (n) => { if (n === 'signupTicket') return { ok: true }; throw Object.assign(new Error('account.tooYoung'), { code: 'functions/failed-precondition', details: { code: 'account.tooYoung' } }); } }, store: p.store, bus: p.bus, allowSignUp: true, now: () => w.clock.t });
  await assert.rejects(tooYoung.signUp({ email: 'a@example.test', password: 'sample-pass-1', ...ADULT }), (e) => e.code === 'account/too-young'); assert.equal(deleted.length, 1);
  const saved = []; const pending = { save: (x) => saved.push(x), load: () => saved[saved.length - 1] || null, clear: () => { saved.length = 0; } };
  let up = false; const calls = [];
  const fns = { call: async (n, d) => { calls.push([n, d]); if (!up) throw Object.assign(new Error('unavailable'), { code: 'functions/unavailable' }); return { ageBand: '30-44' }; } };
  const auth2 = w.authService.client(); const later = createIdentity({ auth: auth2, functions: fns, store: p.store, bus: p.bus, allowSignUp: true, pending, now: () => w.clock.t }); await later.ready;
  const r = await later.signUp({ email: 'b@example.test', password: 'sample-pass-1', ...ADULT }); assert.equal(r.setupPending, true); assert.deepEqual(saved, [{ birthDate: '1990-03-04', accept: true }]);
  await settle(); assert.equal(await later.finishSignup(), false); up = true; assert.equal(await later.finishSignup(), true); assert.deepEqual(saved, []);
  assert.deepEqual(calls.at(-1), ['completeSignup', { birthDate: '1990-03-04', accept: { terms: true, privacy: true, notMedical: true, healthData: true } }]);
  assert.equal(await later.finishSignup(), false, 'nothing left to finish');
});
test('verification: unknown counts as verified (dev), a send goes to Auth, checkVerified reloads and remembers it', async () => {
  const w = world(); const p = w.person(); await p.id.ready; assert.equal(p.id.emailVerified(), true);
  await assert.rejects(p.id.sendVerification(), (e) => e.code === 'unavailable');
  let n = 0; p.auth.sendVerification = async () => { n++; }; p.auth.reloadUser = async () => true;
  await p.id.sendVerification(); assert.equal(n, 1);
  assert.equal(await p.id.checkVerified(), true); assert.equal(p.id.emailVerified(), true);
  const w2 = world(); const q = await signedUp(w2, 'v@example.test'); q.auth.reloadUser = async () => false; assert.equal(await q.id.checkVerified(), false);
});
test('sign out everywhere: the account is signed out on every device; AI consent goes to the server', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test'); const other = w.authService.client(); await other.signIn('sam@example.test', 'sample-pass-1');
  assert.ok(other.current()); await a.id.signOutEverywhere(); await settle(); assert.equal(a.id.session(), null); assert.equal(other.current(), null);
  const calls = []; const id = createIdentity({ auth: w.authService.client(), functions: { call: async (n, d) => { calls.push([n, d]); return {}; } }, store: a.store, bus: a.bus });
  await id.setAiConsent(true); await id.setAiConsent('yes'); assert.deepEqual(calls, [['setConsent', { ai: true }], ['setConsent', { ai: false }]]);
});

test('sign-up asks the server for a ticket first: a refused age makes no account; a blocked sign-up (no ticket) says so plainly', async () => {
  const w = world(); const p = w.person(); await p.id.ready; const calls = [];
  const young = createIdentity({ auth: p.auth, functions: { call: async (n, d) => { calls.push([n, d.email]); throw Object.assign(new Error('account.tooYoung'), { details: { code: 'account.tooYoung' } }); } }, store: p.store, bus: p.bus, allowSignUp: true, now: () => w.clock.t });
  await assert.rejects(young.signUp({ email: 'a@example.test', password: 'sample-pass-1', ...ADULT }), (e) => e.code === 'account/too-young');
  assert.deepEqual(calls, [['signupTicket', 'a@example.test']]); assert.equal(w.authService.users.size, 0, 'no account');
  const blockedAuth = { ...p.auth, signUp: async () => { throw Object.assign(new Error('Firebase: HTTP Cloud Function returned an error: {"error":{"status":"PERMISSION_DENIED","message":"account.ageRequired"}} (auth/internal-error).'), { code: 'auth/internal-error' }); } };
  const blocked = createIdentity({ auth: blockedAuth, functions: { call: async () => { throw Object.assign(new Error('unavailable'), { code: 'functions/unavailable' }); } }, store: p.store, bus: p.bus, allowSignUp: true, now: () => w.clock.t });
  await assert.rejects(blocked.signUp({ email: 'b@example.test', password: 'sample-pass-1', ...ADULT }), (e) => e.code === 'account/age-step');
});

test('sign-up closed on the server (coming soon, functions/account/gate.js): the ticket is refused, so no account is made, not even in Auth', async () => {
  const w = world(); const p = w.person(); await p.id.ready;
  for (const code of ['account.signupClosed', 'feature.off']) {
    let made = 0; const auth = { ...p.auth, signUp: async () => { made++; return { uid: 'n' }; } };
    const id = createIdentity({ auth, functions: { call: async () => { throw Object.assign(new Error(code), { details: { code } }); } }, store: p.store, bus: p.bus, allowSignUp: true, now: () => w.clock.t });
    await assert.rejects(id.signUp({ email: 'c@example.test', password: 'sample-pass-1', ...ADULT }), (e) => e.code === 'auth/sign-up-closed', code);
    assert.equal(made, 0, code);
  }
});

test('an account with no users/{uid} document is still signed in: me() answers with empty name and colour', async () => {
  const w = world(); const a = await signedUp(w, 'sam@example.test');
  w.server.commit([{ op: 'delete', path: 'users/uid1' }]); await settle();
  assert.equal(a.id.hasProfile(), false);
  assert.deepEqual(a.id.me(), { uid: 'uid1', displayName: '', color: '', householdId: '' });
});
test('accounts (docs/ACCOUNTS.md): sign-up needs 10 characters; change password and email need the current password; resend waits a minute', async () => {
  const w = world(); const p = w.person(); await p.id.ready;
  await assert.rejects(p.id.signUp({ email: 'short@example.test', password: 'nine-char', ...ADULT }), (e) => e.code === 'auth/weak-password');
  assert.equal(w.authService.users.has('short@example.test'), false, 'no account was made');
  p.auth.checkPassword = async (pw) => ({ ok: !pw.includes('password') });
  await assert.rejects(p.id.signUp({ email: 'pol@example.test', password: 'password-abcd', ...ADULT }), (e) => e.code === 'auth/password-does-not-meet-requirements');
  delete p.auth.checkPassword;
  await p.id.signUp({ email: 'ok@example.test', password: 'sample-pass-1', ...ADULT }); await settle(); assert.equal(p.id.email(), 'ok@example.test');
  await assert.rejects(p.id.changePassword('wrong-pass-1', 'another-pass-two'), (e) => e.code === 'auth/invalid-credential');
  await assert.rejects(p.id.changePassword('sample-pass-1', 'short'), (e) => e.code === 'auth/weak-password');
  await p.id.changePassword('sample-pass-1', 'another-pass-two'); await p.id.signOut(); await settle();
  await assert.rejects(p.id.signIn({ email: 'ok@example.test', password: 'sample-pass-1' })); await p.id.signIn({ email: 'ok@example.test', password: 'another-pass-two' }); await settle();
  await assert.rejects(p.id.changeEmail('ok@example.test', 'another-pass-two'), (e) => e.code === 'auth/same-email');
  await assert.rejects(p.id.changeEmail('not-an-email', 'another-pass-two'), (e) => e.code === 'auth/invalid-email');
  await assert.rejects(p.id.changeEmail('new@example.test', 'wrong-pass-1'), (e) => e.code === 'auth/invalid-credential');
  assert.deepEqual(await p.id.changeEmail('new@example.test', 'another-pass-two'), { sentTo: 'new@example.test' });
  assert.equal(w.authService.users.get('ok@example.test').pendingEmail, 'new@example.test'); assert.equal(p.id.email(), 'ok@example.test', 'changes only when the link is opened');
  let n = 0; p.auth.sendVerification = async () => { n++; };
  await p.id.sendVerification(); await assert.rejects(p.id.sendVerification(), (e) => e.code === 'auth/cooldown' && e.waitSec === 60);
  w.clock.t += 59_000; await assert.rejects(p.id.sendVerification(), (e) => e.code === 'auth/cooldown' && e.waitSec === 1);
  w.clock.t += 1_000; await p.id.sendVerification(); assert.equal(n, 2);
});
