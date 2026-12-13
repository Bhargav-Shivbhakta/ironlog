// Emulator tests for the DRAFT rules in tools/data/firestore.rules (docs/DATA-MODEL.md §3.4, K-1).
// Setup (once, outside the repo is fine):  npm i -D @firebase/rules-unit-testing firebase firebase-tools
// Run from the repo root:
//   npx firebase emulators:exec --only firestore --project demo-hub "node --test tools/data/rules.test.js"
// "demo-" projects never touch a real Firebase project. A, B = the two members; X = a stranger.
'use strict';
const { test, before, after, beforeEach } = require('node:test');
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app');
require('firebase/compat/firestore');

const TS = () => firebase.firestore.FieldValue.serverTimestamp();
const H = 'households/h1';
let env;
const as = uid => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const stamp = (uid, extra) => Object.assign({ createdBy: uid, createdAt: TS(), updatedBy: uid, updatedAt: TS() }, extra);
const upd = (uid, extra) => Object.assign({ updatedBy: uid, updatedAt: TS() }, extra);

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-hub',
    firestore: { rules: fs.readFileSync(path.join(__dirname, 'firestore.rules'), 'utf8') },
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore(), t = new Date();
    const old = { createdBy: 'A', createdAt: t, updatedBy: 'A', updatedAt: t };
    await db.doc(H).set({ name: 'Home' });
    await db.doc(H + '/members/A').set({ uid: 'A' });
    await db.doc(H + '/members/B').set({ uid: 'B' });
    await db.doc(H + '/people/p3').set({ name: 'Third person' });
    await db.doc(H + '/chores/c1').set(Object.assign({ owner: null, name: 'Bins' }, old));
    await db.doc(H + '/recipes/r1').set(Object.assign({ owner: 'A', name: 'Oats' }, old));
    await db.doc(H + '/foods/legacy').set({ name: 'no owner field' });            // a record without `owner`
    await db.doc('users/A/workouts/w1').set(Object.assign({ owner: 'A', date: '2027-01-01' }, old));
    await db.doc('users/A/private/aiKey').set(Object.assign({ owner: 'A', key: 'k' }, old));
    await db.doc('users/A/apps/hub/data/theme').set({ json: '{}' });              // old-model data
  });
});

// ---------- household: membership ----------
test('member reads shared records and the household', async () => {
  await assertSucceeds(as('B').doc(H + '/chores/c1').get());
  await assertSucceeds(as('B').doc(H + '/recipes/r1').get());              // A's recipe, visible to B
  await assertSucceeds(as('B').collection(H + '/chores').get());
  await assertSucceeds(as('A').doc(H).get());
});
test('non-member and signed-out are denied', async () => {
  for (const db of [as('X'), as(null)]) {
    await assertFails(db.doc(H + '/chores/c1').get());
    await assertFails(db.collection(H + '/chores').get());
    await assertFails(db.doc(H + '/chores/c2').set(stamp('X', { owner: null })));
    await assertFails(db.doc(H).get());
  }
});
test('nobody changes membership from the app', async () => {
  await assertFails(as('A').doc(H + '/members/X').set({ uid: 'X' }));
  await assertFails(as('X').doc(H + '/members/X').set({ uid: 'X' }));
  await assertFails(as('A').doc(H + '/members/B').delete());
  await assertFails(as('A').doc(H).update({ name: 'x' }));
  await assertFails(as('A').doc(H + '/people/p4').set({ name: 'x' }));
});
test('a kind not on the shared list is denied', async () => {
  await assertFails(as('A').doc(H + '/workouts/w9').set(stamp('A', { owner: 'A' })));
  await assertFails(as('A').doc(H + '/anything/x').get());
});

// ---------- household: owner field ----------
test('owner must be present, and be null, me or a person without a login', async () => {
  await assertSucceeds(as('A').doc(H + '/chores/c2').set(stamp('A', { owner: null })));
  await assertSucceeds(as('A').doc(H + '/chores/c3').set(stamp('A', { owner: 'A' })));
  await assertSucceeds(as('A').doc(H + '/chores/c4').set(stamp('A', { owner: 'p3' })));
  await assertFails(as('A').doc(H + '/chores/c5').set(stamp('A', { name: 'no owner' })));
  await assertFails(as('A').doc(H + '/chores/c6').set(stamp('A', { owner: 'B' })));   // the other member
  await assertFails(as('A').doc(H + '/chores/c7').set(stamp('A', { owner: 'nobody' })));
});
test('only the owner edits an owned record; both edit shared ones', async () => {
  await assertSucceeds(as('B').doc(H + '/chores/c1').update(upd('B', { name: 'Bins out' })));
  await assertFails(as('B').doc(H + '/recipes/r1').update(upd('B', { name: 'x' })));
  await assertSucceeds(as('A').doc(H + '/recipes/r1').update(upd('A', { name: 'Oats 2' })));
  await assertFails(as('B').doc(H + '/recipes/r1').delete());
});
test('owner cannot be changed, and a record without owner is not writable (no rule error leaks access)', async () => {
  await assertFails(as('A').doc(H + '/recipes/r1').update(upd('A', { owner: null })));
  await assertFails(as('A').doc(H + '/chores/c1').update(upd('A', { owner: 'A' })));
  await assertSucceeds(as('A').doc(H + '/foods/legacy').get());
  await assertFails(as('A').doc(H + '/foods/legacy').update(upd('A', { name: 'x', owner: null })));
  await assertFails(as('A').doc(H + '/foods/legacy').delete());
});

// ---------- stamps (D-4) ----------
test('create needs createdBy/updatedBy = me and server times', async () => {
  const ref = as('A').doc(H + '/chores/s1');
  await assertFails(ref.set({ owner: null }));                                                  // no stamps
  await assertFails(ref.set(stamp('B', { owner: null })));                                      // pretends to be B
  await assertFails(ref.set(Object.assign(stamp('A', { owner: null }), { createdAt: new Date(0) })));  // client time
  await assertFails(ref.set(Object.assign(stamp('A', { owner: null }), { updatedAt: new Date() })));
  await assertSucceeds(ref.set(stamp('A', { owner: null })));
});
test('update keeps createdBy/createdAt and stamps the editor', async () => {
  const ref = as('B').doc(H + '/chores/c1');
  await assertFails(ref.update({ name: 'x' }));                                        // no stamp
  await assertFails(ref.update(upd('A', { name: 'x' })));                              // B claims to be A
  await assertFails(ref.update(upd('B', { createdBy: 'B' })));                         // rewrites history
  await assertFails(ref.update(upd('B', { createdAt: TS() })));
  await assertSucceeds(ref.update(upd('B', { name: 'x' })));
});
test('documents with too many fields are denied', async () => {
  const big = stamp('A', { owner: null }); for (let i = 0; i < 60; i++) big['f' + i] = i;
  await assertFails(as('A').doc(H + '/chores/big').set(big));
});

// ---------- private space ----------
test('private per-person data is denied to the partner by default', async () => {
  await assertSucceeds(as('A').doc('users/A/workouts/w1').get());
  await assertFails(as('B').doc('users/A/workouts/w1').get());
  await assertFails(as('B').collection('users/A/workouts').get());
  await assertFails(as('B').doc('users/A/workouts/w2').set(stamp('B', { owner: 'A' })));
  await assertFails(as('B').doc('users/A').get());
  await assertFails(as('B').doc('users/A/private/aiKey').get());
});
test('private writes: owner = me, stamped, known kinds only', async () => {
  await assertSucceeds(as('A').doc('users/A/workouts/w2').set(stamp('A', { owner: 'A' })));
  await assertFails(as('A').doc('users/A/workouts/w3').set(stamp('A', { owner: null })));
  await assertFails(as('A').doc('users/A/workouts/w4').set({ owner: 'A' }));
  await assertFails(as('A').doc('users/A/unknownKind/x').set(stamp('A', { owner: 'A' })));
  await assertSucceeds(as('A').doc('users/A/pushSubscriptions/s1').set(stamp('A', { owner: 'A', door: 'diet' })));
  await assertFails(as('B').doc('users/A/pushSubscriptions/s1').get());
});
test('the owner can share a kind read-only with the partner', async () => {
  await assertSucceeds(as('A').doc('users/A/shares/workouts').set(stamp('A', { owner: 'A', readers: ['B'] })));
  await assertSucceeds(as('B').doc('users/A/workouts/w1').get());
  await assertSucceeds(as('B').collection('users/A/workouts').get());
  await assertFails(as('X').doc('users/A/workouts/w1').get());                         // not a reader
  await assertFails(as('B').doc('users/A/workouts/w1').update(upd('B', { date: 'x' }))); // still read-only
  await assertFails(as('B').doc('users/A/shares/workouts').set(stamp('B', { owner: 'A', readers: ['B'] })));
});
test('never-shareable kinds stay closed even with a share doc', async () => {
  await assertSucceeds(as('A').doc('users/A/shares/private').set(stamp('A', { owner: 'A', readers: ['B'] })));
  await assertFails(as('B').doc('users/A/private/aiKey').get());
});

// ---------- old-model data (read-only fallback) ----------
test('old-model paths are readable by their owner but not writable', async () => {
  await assertSucceeds(as('A').doc('users/A/apps/hub/data/theme').get());
  await assertFails(as('A').doc('users/A/apps/hub/data/theme').set({ json: '{"x":1}' }));
  await assertFails(as('A').doc('users/A/profiles/bhargav').set({ x: 1 }));
  await assertFails(as('B').doc('users/A/apps/hub/data/theme').get());
});
