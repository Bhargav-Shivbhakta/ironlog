// Sign out (and Sign out everywhere) against the REAL adapter order (core/identity/firebase-adapters.js + identity.js with a stand-in for
// Firebase Auth 10.14: signOut sets the user to null and notifies listeners BEFORE its promise resolves, as /tmp/vfy/race2.mjs showed).
// The door's session.changed handler (doors/door.js; its condition is checked against the source below) must not take this tab's own
// sign-out for one from elsewhere, and every clear (kept screen, peeks, Firestore cache, look) is awaited before any reload.
// A session that ends elsewhere goes through endedElsewhere: the same clears, awaited, then the reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createFirebaseAuth } from '../core/identity/firebase-adapters.js';
import { createIdentity } from '../core/identity/identity.js';
import { accountAct } from './account.js';
import { signOut, endedElsewhere } from './session.js';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
function world({ revokeFails = false } = {}) {
  const log = []; const listeners = new Set();
  const auth = { currentUser: { uid: 'u1', email: 'a@example.test', emailVerified: true, getIdTokenResult: async () => ({ claims: {} }) } };
  const sdk = { onIdTokenChanged: (_, cb) => { listeners.add(cb); queueMicrotask(() => cb(auth.currentUser)); return () => listeners.delete(cb); },
    signOut: async () => { await Promise.resolve(); auth.currentUser = null; for (const cb of listeners) Promise.resolve().then(() => cb(null)); await Promise.resolve(); log.push('sdk.signOut resolved'); } };
  const fa = createFirebaseAuth({ sdk, auth, revokeEverywhere: async () => { if (revokeFails) throw Object.assign(new Error('x'), { code: 'functions/unavailable' }); log.push('server revoke'); } });
  const handlers = []; const bus = { emit: (n, e) => handlers.forEach((h) => h(n, { data: e })), on: () => () => {} };
  const identity = createIdentity({ auth: fa, functions: { call: async () => ({}) }, store: { system: { watchDoc: (p, cb) => { queueMicrotask(() => cb({ displayName: 'A' })); return () => {}; } } }, bus });
  // device copies: a kept screen and a peek in kv, the look (with a photo) in localStorage, the Firestore cache
  const kvData = new Map([['snap.today', 1], ['sch.peek.v1', 1]]);
  const kv = { keys: async (p) => [...kvData.keys()].filter((k) => !p || k.startsWith(p)), del: async (k) => { await tick(5); kvData.delete(k); log.push('kv del ' + k); }, get: async (k) => kvData.get(k), set: async (k, v) => kvData.set(k, v) };
  const lsData = new Map([['hub.photo', 'data:image/jpeg;base64,AAAA'], ['hub.look', 'precision'], ['hub.wallpaper', 'w1'], ['hub.owner', 'u1']]);
  const ls = { getItem: (k) => lsData.get(k) ?? null, setItem: (k, v) => lsData.set(k, v), removeItem: (k) => lsData.delete(k), key: (i) => [...lsData.keys()][i] ?? null, get length() { return lsData.size; } };
  const clearCache = async () => { await tick(15); log.push('firestore cache cleared'); };
  const win = { document: { getElementById: () => ({ removeAttribute() {} }) }, location: { reload: () => log.push('RELOAD ' + (lsData.has('hub.photo') ? 'with photo' : 'clean') + ' ' + (log.includes('firestore cache cleared') ? 'cache cleared' : 'CACHE NOT CLEARED')) } };
  const setOwner = (uid) => (uid ? lsData.set('hub.owner', uid) : lsData.delete('hub.owner'));
  const door = { win, writer: { stop: () => log.push('writer stop') }, kv, ls, setOwner, clearCache };
  // doors/door.js session.changed: a sign-out this tab did not mark goes through endedElsewhere
  handlers.push((n, env) => { if (n !== 'session.changed') return; const uid = env && env.data && env.data.uid; if (!uid && !win.__hubSigningOut) { log.push('ended elsewhere'); endedElsewhere(door); } });
  const doorSignOut = (o) => signOut({ ...door, identity, force: !!(o && o.force === true), everywhere: !!(o && o.everywhere === true), showSignIn: async () => { log.push('sign-in screen'); } });
  return { log, identity, door, doorSignOut, lsData, kvData, win, listeners };
}

test('the door\'s handler in doors/door.js is the one simulated here', () => {
  const src = fs.readFileSync(new URL('./door.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!uid && bk\.mode === 'firebase' && !win\.__hubSigningOut\) import\('\.\/session\.js'\)\.then\(\(m\) => m\.endedElsewhere\(\{ win, writer, kv, ls, setOwner, clearCache: bk\.clearCache \}\)\)/);
  assert.match(src, /signOut\(\{ win, writer, identity, kv, ls, setOwner, clearCache: bk\.clearCache, force: [^,]+, everywhere: !!\(o && o\.everywhere === true\) \}\)/);
});
test('Sign out everywhere from the Account sheet: never taken for a sign-out from elsewhere; revoke, then every clear, then the reload', async () => {
  const w = world(); await w.identity.ready; await tick(10);
  const r = await accountAct('acc.everywhere.yes', { identity: w.identity, signOut: w.doorSignOut }); await tick(30);
  assert.deepEqual(r, { signedOut: true });
  assert.ok(!w.log.includes('ended elsewhere'), 'this tab\'s own sign-out: ' + JSON.stringify(w.log));
  assert.equal(w.log.filter((x) => x.startsWith('RELOAD')).length, 1);
  assert.equal(w.log.at(-1), 'RELOAD clean cache cleared', JSON.stringify(w.log));
  assert.ok(w.log.indexOf('server revoke') < w.log.indexOf('sdk.signOut resolved'));
  for (const k of ['kv del snap.today', 'kv del sch.peek.v1', 'firestore cache cleared', 'sign-in screen']) assert.ok(w.log.indexOf(k) > -1 && w.log.indexOf(k) < w.log.indexOf('RELOAD clean cache cleared'), k);
  assert.deepEqual([...w.lsData.keys()], [], 'look, photo and owner gone'); assert.equal(w.kvData.size, 0);
});
test('a plain sign-out in this tab: the same order, no reload before the clears', async () => {
  const w = world(); await w.identity.ready; await tick(10);
  await w.doorSignOut({ force: true }); await tick(30);
  assert.ok(!w.log.includes('ended elsewhere')); assert.equal(w.log.at(-1), 'RELOAD clean cache cleared', JSON.stringify(w.log));
});
test('revoke fails: nothing is signed out, nothing cleared, the tab stays as it was (and is not marked)', async () => {
  const w = world({ revokeFails: true }); await w.identity.ready; await tick(10);
  await assert.rejects(accountAct('acc.everywhere.yes', { identity: w.identity, signOut: w.doorSignOut }), /still signed in/); await tick(30);
  assert.deepEqual(w.log, []); assert.equal(w.win.__hubSigningOut, false); assert.ok(w.lsData.has('hub.photo'));
});
test('a session that ends elsewhere (another tab, a change of email, another device): every clear awaited, then the reload', async () => {
  const w = world(); await w.identity.ready; await tick(10);
  for (const cb of w.listeners) cb(null);                // Firebase reports the user gone without this tab asking
  await tick(60);
  assert.equal(w.log[0], 'ended elsewhere'); assert.equal(w.log.at(-1), 'RELOAD clean cache cleared', JSON.stringify(w.log));
  assert.deepEqual([...w.lsData.keys()], []);
});
test('another tab signs out while the revoke is in flight and the revoke then fails: this tab still clears and reloads, no error', async () => {
  const w = world(); await w.identity.ready; await tick(10);
  // the revoke: another tab's sign-out lands first (Firebase reports the user gone), then the server call fails
  const fa = w.identity; const real = fa.signOutEverywhere; fa.signOutEverywhere = async () => { for (const cb of w.listeners) cb(null); await tick(5); throw Object.assign(new Error('x'), { code: 'functions/unavailable' }); };
  const r = await accountAct('acc.everywhere.yes', { identity: w.identity, signOut: w.doorSignOut }); await tick(40); fa.signOutEverywhere = real;
  assert.deepEqual(r, { signedOut: true });
  assert.equal(w.log.filter((x) => x.startsWith('RELOAD')).length, 1, JSON.stringify(w.log)); assert.equal(w.log.at(-1), 'RELOAD clean cache cleared');
  assert.deepEqual([...w.lsData.keys()], []);
});
