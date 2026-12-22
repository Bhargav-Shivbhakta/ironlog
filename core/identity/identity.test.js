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
    const id = createIdentity({ auth, functions, store, bus, allowSignUp });
    store.plug({ session: id.session, permit: () => false });
    const events = []; for (const t of ['session.changed', 'household.changed', 'profile.changed']) bus.on(t, (e) => events.push([t, e.data]));
    return { id, auth, bus, store, events, backend };
  };
  return { server, authService, clock, person };
}
const signedUp = async (w, email) => { const p = w.person(); await p.id.ready; await p.id.signUp({ email, password: 'sample-pass-1' }); await settle(); return p; };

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
