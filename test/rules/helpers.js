// Shared setup for the rules tests: the emulator environment, stamp helpers and the base seed.
// Each test file calls useRules('<own project id>') so files never share emulator data.
'use strict';
const { before, after, beforeEach } = require('node:test');
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app');
require('firebase/compat/firestore');

const TS = () => firebase.firestore.FieldValue.serverTimestamp();
const H = 'households/h1';
let env, seq = 0;
// Paid plans (firestore.rules paidWriteOk, review M5): every test person carries all three bundles in the `ent` claim unless a test passes its own
// claims (entitlements.test.js covers free and lapsed). A: entitlements/A and households/h1.ent are seeded with all three, so partner, grantee and household writes pass.
const FAR = Math.floor(Date.now() / 1000) + 30 * 86400;
const PAID = { ent: { b: FAR, d: FAR, h: FAR } };
const as = (uid, claims) => (uid ? env.authenticatedContext(uid, claims || PAID) : env.unauthenticatedContext()).firestore();
const stamp = (uid, extra) => Object.assign({ createdBy: uid, createdAt: TS(), updatedBy: uid, updatedAt: TS() }, extra);
const upd = (uid, extra) => Object.assign({ updatedBy: uid, updatedAt: TS() }, extra);

// A partner write as the app makes it: the record + its `changes` entry, in one batch.
function partnerWrite(writer, owner, kind, id, op, data, opts) {
  opts = opts || {};
  const db = as(writer), cid = opts.cid || ('ch' + (++seq));
  const ref = db.doc('users/' + owner + '/' + kind + '/' + id);
  const change = stamp(writer, { owner, kind: opts.logKind || kind, docId: opts.logDocId || id, op, before: null });
  const b = db.batch();
  if (!opts.noLog) b.set(db.doc('users/' + owner + '/changes/' + cid), change);
  const body = Object.assign({}, data, opts.noLink ? {} : { lastChangeId: cid });
  if (op === 'create') b.set(ref, stamp(writer, Object.assign({ owner }, body)));
  else b.update(ref, upd(writer, body));
  return b.commit();
}


const getEnv = () => env;
const ts = () => TS();
function useRules(projectId, extraSeed) {
before(async () => {
  env = await initializeTestEnvironment({
    projectId: projectId,
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', '..', 'firestore.rules'), 'utf8') },
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore(), t = new Date();
    const by = u => ({ createdBy: u, createdAt: t, updatedBy: u, updatedAt: t });
    const share = (lvl) => Object.assign({ owner: 'A', level: lvl }, by('A'));
    await db.doc(H).set({ name: 'Home', ent: { b: FAR, d: FAR, h: FAR } });
    await db.doc('entitlements/A').set({ effective: { b: FAR, d: FAR, h: FAR } });
    await db.doc(H + '/members/A').set({ uid: 'A' });
    await db.doc(H + '/members/B').set({ uid: 'B' });
    await db.doc(H + '/people/p3').set({ name: 'Third person' });
    for (const u of ['A', 'B', 'X']) await db.doc('users/' + u).set({ displayName: u, householdId: 'h1' });
    await db.doc('invites/abc').set({ hid: 'h1', expiresAt: t });
    // A's share settings: one of each level; `tasks` has no doc (= not shared).
    await db.doc('users/A/shares/workouts').set(share('edit'));
    await db.doc('users/A/shares/diary').set(share('edit'));
    await db.doc('users/A/shares/trainingPlan').set(share('edit'));
    await db.doc('users/A/shares/body').set(share('view'));
    await db.doc('users/A/shares/checkins').set(share('none'));
    // A's records
    await db.doc('users/A/workouts/w1').set(Object.assign({ owner: 'A', date: '2027-01-01' }, by('A')));
    await db.doc('users/A/diary/d1').set(Object.assign({ owner: 'A', name: 'Lunch' }, by('A')));
    await db.doc('users/A/body/main').set(Object.assign({ owner: 'A', activityLevel: 'onfeet' }, by('A')));
    await db.doc('users/A/trainingPlan/main').set(Object.assign({ owner: 'A', customExercises: {} }, by('A')));
    await db.doc('users/A/checkins/c1').set(Object.assign({ owner: 'A' }, by('A')));
    await db.doc('users/A/tasks/t1').set(Object.assign({ owner: 'A', title: 'x' }, by('A')));
    await db.doc('users/A/water/2027-01-01').set(Object.assign({ owner: 'A', sips: [] }, by('A')));
    await db.doc('users/A/shares/water').set(share('edit'));
    // a record whose history entry was later deleted by the owner (purge or "clear history")
    await db.doc('users/A/workouts/w5').set(Object.assign({ owner: 'A', lastChangeId: 'gone1' }, by('B')));
    await db.doc('users/A/settings/appearance').set(Object.assign({ owner: 'A', mode: 'light' }, by('A')));
    await db.doc('users/A/private/aiKey').set(Object.assign({ owner: 'A', key: 'k' }, by('A')));
    await db.doc('users/A/changes/old1').set(Object.assign({ owner: 'A', kind: 'workouts', docId: 'w1', op: 'update', before: { date: 'x' } }, by('B')));
    await db.doc('users/A/inbox/m1').set(Object.assign({ owner: 'A', from: 'B', type: 'served', status: 'new' }, by('B')));
    await db.doc('users/A/apps/hub/data/theme').set({ json: '{}' });                 // old-model data
    await db.doc('config/legacyHub').set({ owners: { A: true } });                   // the old-Hub write allowlist (firestore.rules legacyOwner; set by functions/scripts/legacy-owners.js)
    await db.doc('users/X/shares/workouts').set(Object.assign({ owner: 'X', level: 'edit' }, by('X')));
    await db.doc('users/X/workouts/w1').set(Object.assign({ owner: 'X' }, by('X')));
    await db.doc(H + '/chores/c1').set(Object.assign({ owner: null, name: 'Bins' }, by('A')));
    await db.doc(H + '/foods/legacy').set({ name: 'no owner field' });
    if (extraSeed) await extraSeed(db, by);
    for (let i = 0; i < 10; i++) await db.doc(H + '/pantry/p' + i).set(Object.assign({ owner: null, onHand: 5 }, by('A')));
  });
});
}
module.exports = { useRules, as, FAR, PAID, stamp, upd, partnerWrite, H, TS, ts, firebase, getEnv };
