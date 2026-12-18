// Emulator tests for the DRAFT rules in tools/data/firestore.rules (docs/DATA-MODEL.md §3.5, revision 7; K-1).
// Setup (once, outside the repo is fine):  npm i -D @firebase/rules-unit-testing firebase firebase-tools
// EMULATOR-ONLY: not named *.test.js so a plain `node --test` skips it. Run from the repo root:
//   npx firebase emulators:exec --only firestore --project demo-hub "node tools/data/rules.emulator.js"
// "demo-" projects never touch a real Firebase project.
// A, B = the two household members. X = a signed-in stranger who even claims the same householdId.
'use strict';
const { test, before, after, beforeEach } = require('node:test');
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app');
require('firebase/compat/firestore');

const TS = () => firebase.firestore.FieldValue.serverTimestamp();
const H = 'households/h1';
let env, seq = 0;
const as = uid => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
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
    const by = u => ({ createdBy: u, createdAt: t, updatedBy: u, updatedAt: t });
    const share = (lvl) => Object.assign({ owner: 'A', level: lvl }, by('A'));
    await db.doc(H).set({ name: 'Home' });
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
    await db.doc('users/X/shares/workouts').set(Object.assign({ owner: 'X', level: 'edit' }, by('X')));
    await db.doc('users/X/workouts/w1').set(Object.assign({ owner: 'X' }, by('X')));
    await db.doc(H + '/chores/c1').set(Object.assign({ owner: null, name: 'Bins' }, by('A')));
    await db.doc(H + '/foods/legacy').set({ name: 'no owner field' });
    for (let i = 0; i < 10; i++) await db.doc(H + '/pantry/p' + i).set(Object.assign({ owner: null, onHand: 5 }, by('A')));
  });
});

// ================= share levels =================
test('edit level: partner reads, adds, changes and soft-deletes, each with a history entry', async () => {
  await assertSucceeds(as('B').doc('users/A/workouts/w1').get());
  await assertSucceeds(as('B').collection('users/A/workouts').get());
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w2', 'create', { date: '2027-01-03' }));
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: '2027-01-02' }));
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w1', 'softDelete', { deleted: true }));
  await assertFails(as('B').doc('users/A/workouts/w1').delete());                         // hard delete: owner only
});
test('edit level: a partner write without a matching history entry is denied', async () => {
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'x' }, { noLog: true }));
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'x' }, { noLink: true }));
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'x' }, { logDocId: 'w9' }));
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'x' }, { logKind: 'diary' }));
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'x' }, { cid: 'old1' }));  // reuse
  // point lastChangeId at an OLDER entry of B's for the same record, without logging: must fail
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'x' }, { cid: 'old1', noLog: true }));
});
test('a partner history entry needs the matching record write in the same batch', async () => {
  const entry = id => stamp('B', { owner: 'A', kind: 'workouts', docId: id, op: 'update', before: null });
  await assertFails(as('B').doc('users/A/changes/lone1').set(entry('w1')));              // no record write
  await assertFails(as('B').doc('users/A/changes/lone2').set(entry('w404')));            // record doesn't exist
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'z' }, { cid: 'pair1' }));
});
test('re-creating a deleted history entry on its own is denied', async () => {
  // w5 still points at 'gone1', but w5 is not written in this request
  await assertFails(as('B').doc('users/A/changes/gone1').set(stamp('B', { owner: 'A', kind: 'workouts', docId: 'w5', op: 'update', before: null })));
});
test('largest allowed partner batch: one partner record (late create of a day record) + its history entry', async () => {
  // The biggest rule path: share level, partner check (user doc + two members), history checks on the record,
  // and the entry's own partner check + getAfter(record). One partner record per batch (§3.5 call budget).
  const db = as('B'), b = db.batch();
  b.set(db.doc('users/A/changes/big1'), stamp('B', { owner: 'A', kind: 'water', docId: '2027-01-01', op: 'update', before: { sips: 0 } }));
  b.set(db.doc('users/A/water/2027-01-01'), stamp('B', { owner: 'A', lastChangeId: 'big1',
    sips: firebase.firestore.FieldValue.arrayUnion({ id: 's9', ml: 250 }) }), { merge: true });
  await assertSucceeds(b.commit());
});
test('edit level: wrong stamps or a changed owner are denied', async () => {
  const b = as('B');
  await assertFails(b.doc('users/A/workouts/w3').set(stamp('B', { owner: 'B' })));
  await assertFails(b.doc('users/A/workouts/w3').set(stamp('A', { owner: 'A' })));
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { owner: 'B' }));
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { createdBy: 'B' }));
});
test('Cook together: partner logs straight into the diary at edit; served-to-you note goes to the inbox', async () => {
  await assertSucceeds(partnerWrite('B', 'A', 'diary', 'd2', 'create', { name: 'Dinner', cookedFor: 'A' }));
  await assertSucceeds(as('B').doc('users/A/inbox/m2').set(stamp('B', { owner: 'A', from: 'B', type: 'served', status: 'new' })));
});
test('view level: partner reads; every write is denied even with a history entry', async () => {
  await assertSucceeds(as('B').doc('users/A/body/main').get());
  await assertFails(partnerWrite('B', 'A', 'body', 'main', 'update', { activityLevel: 'desk' }));
  await assertFails(partnerWrite('B', 'A', 'body', 'b2', 'create', {}));
  await assertFails(as('B').doc('users/A/changes/z1').set(stamp('B', { owner: 'A', kind: 'body', docId: 'main', op: 'update', before: null })));
});
test('none level, and no share doc, deny reads and writes', async () => {
  await assertFails(as('B').doc('users/A/checkins/c1').get());
  await assertFails(as('B').collection('users/A/checkins').get());
  await assertFails(partnerWrite('B', 'A', 'checkins', 'c2', 'create', {}));
  await assertFails(as('B').doc('users/A/tasks/t1').get());
  await assertFails(partnerWrite('B', 'A', 'tasks', 't2', 'create', { title: 'for you' }));
});
test('plan data the partner views need is shareable (training plan at edit)', async () => {
  await assertSucceeds(as('B').doc('users/A/trainingPlan/main').get());
  await assertSucceeds(partnerWrite('B', 'A', 'trainingPlan', 'main', 'update', { customExercises: { mon: [] } }));
});
test('the owner always has full access and needs no history entry', async () => {
  const a = as('A');
  await assertSucceeds(a.doc('users/A/checkins/c1').get());
  await assertSucceeds(a.doc('users/A/checkins/c2').set(stamp('A', { owner: 'A' })));
  await assertSucceeds(a.doc('users/A/tasks/t1').update(upd('A', { title: 'y' })));
  await assertSucceeds(a.doc('users/A/tasks/t1').delete());
  await assertFails(a.doc('users/A/tasks/t3').set(stamp('A', { owner: null })));
  await assertFails(a.doc('users/A/unknownKind/x').set(stamp('A', { owner: 'A' })));
});
test('lowering a level takes effect at once', async () => {
  await assertSucceeds(as('A').doc('users/A/shares/workouts').update(upd('A', { level: 'view' })));
  await assertSucceeds(as('B').doc('users/A/workouts/w1').get());
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'x' }));
  await assertSucceeds(as('A').doc('users/A/shares/workouts').update(upd('A', { level: 'none' })));
  await assertFails(as('B').doc('users/A/workouts/w1').get());
});
test('a non-member can never read, edit or send, even claiming the household', async () => {
  await assertFails(as('X').doc('users/A/workouts/w1').get());
  await assertFails(partnerWrite('X', 'A', 'workouts', 'w9', 'create', {}));
  await assertFails(as('X').doc('users/A/shares/workouts').get());
  await assertFails(as('X').doc('users/A/inbox/m9').set(stamp('X', { owner: 'A', from: 'X', type: 'note', status: 'new' })));
  await assertFails(as('A').doc('users/X/workouts/w1').get());
  await assertFails(as(null).doc('users/A/workouts/w1').get());
});
test('never-shareable kinds stay closed (device and sign-in settings, keys, push, templates)', async () => {
  await assertFails(as('A').doc('users/A/shares/settings').set(stamp('A', { owner: 'A', level: 'edit' })));
  await assertFails(as('A').doc('users/A/shares/private').set(stamp('A', { owner: 'A', level: 'edit' })));
  await assertFails(as('B').doc('users/A/settings/appearance').get());
  await assertFails(as('B').doc('users/A/private/aiKey').get());
  await assertSucceeds(as('A').doc('users/A/pushSubscriptions/s1').set(stamp('A', { owner: 'A', door: 'diet' })));
  await assertFails(as('B').doc('users/A/pushSubscriptions/s1').get());
  await assertFails(partnerWrite('B', 'A', 'taskTemplates', 'tt1', 'create', {}));
});

// ================= share docs, kinds added later =================
test('share docs: partner reads; only the owner writes; sign-in can create missing ones at edit', async () => {
  await assertSucceeds(as('B').doc('users/A/shares/workouts').get());
  await assertSucceeds(as('B').collection('users/A/shares').get());
  await assertFails(as('B').doc('users/A/shares/workouts').update(upd('B', { level: 'edit' })));
  await assertFails(as('B').doc('users/A/shares/tasks').set(stamp('B', { owner: 'A', level: 'edit' })));
  await assertFails(as('A').doc('users/A/shares/tasks').set(stamp('A', { owner: 'A', level: 'all' })));
  await assertSucceeds(as('A').doc('users/A/shares/tasks').set(stamp('A', { owner: 'A', level: 'edit' })));  // T-109
  await assertSucceeds(as('B').doc('users/A/tasks/t1').get());
  await assertFails(as('A').doc('users/A/shares/workouts').delete());                    // set 'none' instead
  await assertFails(as('B').doc('users/A/shares/workouts').delete());
});

// ================= edit history =================
test('history: append-only, owner reads and purges, partner cannot read it', async () => {
  await assertSucceeds(as('A').doc('users/A/changes/old1').get());
  await assertSucceeds(as('A').collection('users/A/changes').get());
  await assertFails(as('B').doc('users/A/changes/old1').get());
  await assertFails(as('A').doc('users/A/changes/old1').update(upd('A', { op: 'undo' })));
  await assertFails(as('B').doc('users/A/changes/old1').delete());
  await assertSucceeds(as('A').doc('users/A/changes/old1').delete());                    // 30-day purge / clear
  // undo by the owner: apply `before` to the record (own write) and log an 'undo' entry
  await assertSucceeds(as('A').doc('users/A/changes/u1').set(stamp('A', { owner: 'A', kind: 'workouts', docId: 'w1', op: 'undo', before: { date: 'y' } })));
  await assertFails(as('A').doc('users/A/changes/u2').set(stamp('A', { owner: 'A', kind: 'private', docId: 'aiKey', op: 'update', before: null })));
});

// ================= inbox =================
test('inbox: partner creates only; owner reads, marks and deletes', async () => {
  const msg = (from, extra) => stamp(from, Object.assign({ owner: 'A', from, type: 'handoff', status: 'new' }, extra));
  await assertSucceeds(as('B').doc('users/A/inbox/m3').set(msg('B', { taskTitle: 'for you' })));      // TODO-063
  await assertFails(as('B').doc('users/A/inbox/m4').set(msg('B', { from: 'A' })));                   // forged sender
  await assertFails(as('B').doc('users/A/inbox/m5').set(msg('B', { type: 'command' })));
  await assertFails(as('B').doc('users/A/inbox/m1').get());
  await assertFails(as('B').doc('users/A/inbox/m1').update(upd('B', { status: 'seen' })));
  await assertFails(as('B').doc('users/A/inbox/m1').delete());
  await assertSucceeds(as('A').doc('users/A/inbox/m1').get());
  await assertSucceeds(as('A').doc('users/A/inbox/m1').update(upd('A', { status: 'accepted' })));
  await assertFails(as('A').doc('users/A/inbox/m1').update(upd('A', { type: 'note' })));
  await assertSucceeds(as('A').doc('users/A/inbox/m1').delete());
  await assertFails(as('A').doc('users/A/shares/inbox').set(stamp('A', { owner: 'A', level: 'view' })));
});

// ================= offline: one-record-per-day =================
test('day records: a second "create" from another device is accepted as a late create', async () => {
  const late = stamp('A', { owner: 'A', sips: firebase.firestore.FieldValue.arrayUnion({ id: 's2', ml: 250 }) });
  await assertSucceeds(as('A').doc('users/A/water/2027-01-01').set(late, { merge: true }));
  await assertSucceeds(as('A').doc('users/A/water/2027-01-02').set(late, { merge: true }));    // first create
  // not for random-id kinds: their createdBy/createdAt stay fixed
  await assertFails(as('A').doc('users/A/tasks/t1').set(stamp('A', { owner: 'A', title: 'z' }), { merge: true }));
  // a late create still can't change owner
  await assertFails(as('A').doc('users/A/water/2027-01-01').set(stamp('A', { owner: 'B' }), { merge: true }));
  // skin reviews are keyed by period, so they get the same treatment
  await assertSucceeds(as('A').doc('users/A/skinReviews/week_2027-01-04').set(stamp('A', { owner: 'A', text: 'a' })));
  await assertSucceeds(as('A').doc('users/A/skinReviews/week_2027-01-04').set(stamp('A', { owner: 'A', note: 'b' }), { merge: true }));
});
test('fixed-id never-shareable docs: late create for the owner only', async () => {
  await assertSucceeds(as('A').doc('users/A/settings/appearance').set(stamp('A', { owner: 'A', mode: 'dark' }), { merge: true }));
  await assertSucceeds(as('A').doc('users/A/layouts/compact').set(stamp('A', { owner: 'A', widgets: [] }), { merge: true }));
  await assertSucceeds(as('A').doc('users/A/layouts/compact').set(stamp('A', { owner: 'A', widgets: [1] }), { merge: true }));
  await assertFails(as('B').doc('users/A/settings/appearance').set(stamp('B', { owner: 'A', mode: 'x' }), { merge: true }));
  await assertFails(as('A').doc('users/A/private/aiKey').set(stamp('A', { owner: 'A', key: 'z' }), { merge: true })); // not fixed-id list
});

// ================= user doc, invites, membership =================
test('user doc: only the person; householdId and new fields can\'t change; no client create', async () => {
  await assertSucceeds(as('A').doc('users/A').update({ displayName: 'Me' }));
  await assertFails(as('A').doc('users/A').update({ householdId: 'h2' }));
  await assertFails(as('A').doc('users/A').update({ isAdmin: true }));
  await assertFails(as('B').doc('users/A').get());
  await assertFails(as('X').doc('users/X2').set({ householdId: 'h1' }));
});
test('invites and membership: no client access (Cloud Functions only)', async () => {
  for (const u of ['A', 'X']) {
    await assertFails(as(u).doc('invites/abc').get());
    await assertFails(as(u).collection('invites').get());
    await assertFails(as(u).doc('invites/new').set({ hid: 'h1' }));
    await assertFails(as(u).doc(H + '/members/' + u).set({ uid: u }));
  }
  await assertFails(as('A').doc(H + '/members/B').delete());
  await assertFails(as('A').doc(H).update({ name: 'x' }));
  await assertFails(as('A').doc(H + '/people/p4').set({ name: 'x' }));
});

// ================= household =================
test('household: members read; non-member and signed-out denied', async () => {
  await assertSucceeds(as('B').doc(H + '/chores/c1').get());
  await assertSucceeds(as('B').collection(H + '/chores').get());
  await assertSucceeds(as('A').doc(H).get());
  for (const db of [as('X'), as(null)]) {
    await assertFails(db.doc(H + '/chores/c1').get());
    await assertFails(db.collection(H + '/chores').get());
    await assertFails(db.doc(H + '/chores/c2').set(stamp('X', { owner: null })));
  }
});
test('household: owner is null or a household person, present, and never changes', async () => {
  await assertSucceeds(as('A').doc(H + '/chores/c2').set(stamp('A', { owner: null })));
  await assertSucceeds(as('A').doc(H + '/chores/c3').set(stamp('A', { owner: 'p3' })));
  await assertSucceeds(as('A').doc(H + '/tasks/h1').set(stamp('A', { owner: null, assignees: ['B'], title: 'for B' })));  // TODO-063
  await assertFails(as('A').doc(H + '/chores/c4').set(stamp('A', { owner: 'A' })));
  await assertFails(as('A').doc(H + '/chores/c5').set(stamp('A', { name: 'no owner' })));
  await assertSucceeds(as('B').doc(H + '/chores/c1').update(upd('B', { name: 'Bins out' })));
  await assertFails(as('B').doc(H + '/chores/c1').update(upd('B', { owner: 'p3' })));
  await assertFails(as('A').doc(H + '/foods/legacy').update(upd('A', { owner: null })));
  await assertFails(as('A').doc(H + '/foods/legacy').delete());
  await assertFails(as('A').doc(H + '/workouts/w1').set(stamp('A', { owner: null })));
});
test('household: stamps, size and late create for keyed records', async () => {
  const ref = as('A').doc(H + '/chores/s1');
  await assertFails(ref.set({ owner: null }));
  await assertFails(ref.set(stamp('B', { owner: null })));
  await assertFails(ref.set(Object.assign(stamp('A', { owner: null }), { createdAt: new Date(0) })));
  await assertSucceeds(ref.set(stamp('A', { owner: null })));
  await assertFails(as('B').doc(H + '/chores/c1').update(upd('B', { createdBy: 'B' })));
  await assertFails(as('B').doc(H + '/chores/c1').set(stamp('B', { owner: null }), { merge: true })); // not a keyed kind
  await assertSucceeds(as('A').doc(H + '/pantry/egg').set(stamp('A', { owner: null, onHand: 1 })));
  await assertSucceeds(as('B').doc(H + '/pantry/egg').set(stamp('B', { owner: null, onHand: firebase.firestore.FieldValue.increment(1) }), { merge: true }));
  const big = stamp('A', { owner: null }); for (let i = 0; i < 60; i++) big['f' + i] = i;
  await assertFails(as('A').doc(H + '/chores/big').set(big));
});

test('largest allowed household batch: 10 product pairs (stock change + pantry move); 11+ is split by the app', async () => {
  // Each pair = 2 rule calls (one `members` check per write), so 10 pairs = 20, the batch limit.
  const db = as('B'), b = db.batch();
  for (let i = 0; i < 10; i++) {
    b.update(db.doc(H + '/pantry/p' + i), upd('B', { onHand: firebase.firestore.FieldValue.increment(-1) }));
    b.set(db.doc(H + '/pantryMoves/d1_p' + i), stamp('B', { owner: null, productId: 'p' + i, delta: -1, reason: 'meal', sourceKind: 'diary', sourceId: 'd1' }));
  }
  await assertSucceeds(b.commit());
  // A resend of the same pantry move (deterministic id) is an update of an existing record with new creation
  // stamps: denied, and data/ treats it as already done (DATA-MODEL §3.5, resend vs refusal).
  await assertFails(db.doc(H + '/pantryMoves/d1_p0').set(stamp('B', { owner: null, productId: 'p0', delta: -1 })));
});
test('resending a served-to-you message (deterministic id) is denied harmlessly', async () => {
  const msg = stamp('B', { owner: 'A', from: 'B', type: 'served', status: 'new' });
  await assertSucceeds(as('B').doc('users/A/inbox/d7_served').set(msg));
  await assertFails(as('B').doc('users/A/inbox/d7_served').set(stamp('B', { owner: 'A', from: 'B', type: 'served', status: 'new' })));
});

// ================= old-model data =================
test('old-model paths are readable by their owner only, and not writable', async () => {
  await assertSucceeds(as('A').doc('users/A/apps/hub/data/theme').get());
  await assertFails(as('A').doc('users/A/apps/hub/data/theme').set({ json: '{"x":1}' }));
  await assertFails(as('A').doc('users/A/profiles/bhargav').set({ x: 1 }));
  await assertFails(as('B').doc('users/A/apps/hub/data/theme').get());
});
