// Household partner, history, inbox, day records, user doc, household and old-model tests (the 27 tests of T-108).
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, upd, partnerWrite, H, firebase, getEnv } = require('./helpers');
useRules('demo-hub-personal');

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
  await assertFails(as('A').doc('users/A/pushSubscriptions/s1').set(stamp('A', { owner: 'A', door: 'diet' })));   // registerPush only (review M2)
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


// ================= restore (a soft-deleted record comes back) =================
test('restore: the owner clears `deleted` on her own record (a plain stamped update; cardio is not one-per-day)', async () => {
  await assertSucceeds(as('A').doc('users/A/cardio/k1').set(stamp('A', { owner: 'A', date: '2027-01-01', deleted: false })));
  await assertSucceeds(as('A').doc('users/A/cardio/k1').update(upd('A', { deleted: true })));
  await assertSucceeds(as('A').doc('users/A/cardio/k1').update(upd('A', { deleted: false })));
  await assertFails(as('A').doc('users/A/cardio/k1').update({ deleted: true }));                 // unstamped update still denied
});
test('restore: an edit-level partner needs the "restored" history entry in the same batch', async () => {
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w1', 'softDelete', { deleted: true }));
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'restored', { deleted: false }, { noLog: true }));   // no entry
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w1', 'restored', { deleted: false }));
});
test('restore: a view-level partner and a stranger cannot restore', async () => {
  await assertFails(partnerWrite('B', 'A', 'body', 'main', 'restored', { deleted: false }));       // body is shared at view level
  await assertFails(partnerWrite('X', 'A', 'workouts', 'w1', 'restored', { deleted: false }));     // X is not a household member
});

// Automations: proposals and runs are the owner's own, never shared, even at edit level (run on the emulator 2026-12-18)
test('proposals and automationRuns: the owner writes; the partner (even at edit) and strangers can neither read nor write', async () => {
  for (const kind of ['proposals', 'automationRuns']) {
    const p = `users/A/${kind}/r1`;
    await assertSucceeds(as('A').doc(p).set(stamp('A', { owner: 'A', ruleId: 'AUT-001' })));
    await assertSucceeds(as('A').doc(p).get());
    await assertFails(as('B').doc(p).get());
    await assertFails(partnerWrite('B', 'A', kind, 'r2', 'create', { ruleId: 'AUT-001' }));
    await assertFails(as('X').doc(p).get());
  }
});
// blockDone carries a move (moveTo, moveStart, moveEnd, moves) and skipped: no field list in the rules, so the owner may write them
test('blockDone: moveTo, moveStart, moveEnd, moves and skipped are accepted from the owner', async () => {
  await assertSucceeds(as('A').doc('users/A/blockDone/2027-01-03_b1').set(stamp('A', { owner: 'A', date: '2027-01-03', blockId: 'b1', done: false, moveTo: '2027-01-04', moveStart: '09:00', moveEnd: '10:00', moves: 1, skipped: false })));
});

// `listItems` (Notes: one record per list item) follows the share level of its owner like `lists`; a household copy is shared by both members. The registry-driven test in kinds.test.js covers the rest.
test('listItems: the owner writes; the partner follows the share level; a stranger reads nothing', async () => {
  const { getEnv } = require('./helpers');
  await getEnv().withSecurityRulesDisabled(async ctx => { const t = new Date(); await ctx.firestore().doc('users/A/shares/listItems').set({ owner: 'A', level: 'view', createdBy: 'A', createdAt: t, updatedBy: 'A', updatedAt: t }); });
  await assertSucceeds(as('A').doc('users/A/listItems/i1').set(stamp('A', { owner: 'A', type: 'item', listId: 'n1', t: 'Milk', done: false })));
  await assertSucceeds(as('B').doc('users/A/listItems/i1').get());
  await assertFails(as('X').doc('users/A/listItems/i1').get());
  await assertFails(as('B').doc('users/A/listItems/i2').set(stamp('B', { owner: 'A', type: 'item', listId: 'n1', t: 'x' })));
});

// `clockLog` (Clock's history beyond the 200 kept on the device): personal, never shared, whatever the share level says.
test('clockLog: the owner writes and reads; the partner reads and writes nothing; a stranger nothing', async () => {
  await assertSucceeds(as('A').doc('users/A/clockLog/l1').set(stamp('A', { owner: 'A', kind: 'alarm', label: 'Wake', at: 1 })));
  await assertSucceeds(as('A').doc('users/A/clockLog/l1').get());
  await assertFails(as('B').doc('users/A/clockLog/l1').get());
  await assertFails(as('X').doc('users/A/clockLog/l1').get());
  await assertFails(as('B').doc('users/A/clockLog/l2').set(stamp('B', { owner: 'A', kind: 'alarm' })));
});

// `skinPhotos` and `skinVault` (sealed pictures and the wrapped key): owner only, never shared, whatever the share level says.
for (const kind of ['skinPhotos', 'skinVault']) test(`${kind}: the owner writes and reads; the partner and a stranger get nothing`, async () => {
  await assertSucceeds(as('A').doc(`users/A/${kind}/p1`).set(stamp('A', { owner: 'A', sealed: 'xxxx' })));
  await assertSucceeds(as('A').doc(`users/A/${kind}/p1`).get());
  await assertFails(as('B').doc(`users/A/${kind}/p1`).get()); await assertFails(as('X').doc(`users/A/${kind}/p1`).get());
  await assertFails(as('B').doc(`users/A/${kind}/p2`).set(stamp('B', { owner: 'A', sealed: 'y' })));
});

// Pledge privacy: `pledges` (notes, numbers, sources, prize photo) is owner only even if an old share doc says 'edit'; a partner reads only `pledgeShares`, the redacted record, and can answer in it.
const shareDoc = (kind, level) => getEnv().withSecurityRulesDisabled(async ctx => { const t = new Date(); await ctx.firestore().doc('users/A/shares/' + kind).set({ owner: 'A', level, createdBy: 'A', createdAt: t, updatedBy: 'A', updatedAt: t }); });
test('pledges: owner only, closed to the partner even with an old share doc at edit', async () => {
  await shareDoc('pledges', 'edit');
  await assertSucceeds(as('A').doc('users/A/pledges/p1').set(stamp('A', { owner: 'A', title: 'Weigh in', notes: { d: 'private' } })));
  await assertSucceeds(as('A').doc('users/A/pledges/p1').get());
  await assertFails(as('B').doc('users/A/pledges/p1').get());
  await assertFails(as('B').collection('users/A/pledges').get());
  await assertFails(partnerWrite('B', 'A', 'pledges', 'p1', 'update', { title: 'x' }));
  await assertFails(as('X').doc('users/A/pledges/p1').get());
});
test('pledgeShares: the partner reads the redacted record at view and, named on it, answers; a stranger gets nothing', async () => {
  await assertSucceeds(as('A').doc('users/A/pledgeShares/p1').set(stamp('A', { owner: 'A', active: true, title: 'A pledge', status: 'active', streak: 3, supporter: { uid: 'B', role: 'supporter', state: 'invited' } })));
  await shareDoc('pledgeShares', 'none'); await assertFails(as('B').doc('users/A/pledgeShares/p1').get());
  await shareDoc('pledgeShares', 'view'); await assertSucceeds(as('B').doc('users/A/pledgeShares/p1').get());
  await assertSucceeds(partnerWrite('B', 'A', 'pledgeShares', 'p1', 'update', { reply: 'no', replyBy: 'B' }));   // named on it: answers at view
  await shareDoc('pledgeShares', 'edit'); await assertSucceeds(partnerWrite('B', 'A', 'pledgeShares', 'p1', 'update', { reply: 'yes', replyBy: 'B' }));
  await assertFails(as('X').doc('users/A/pledgeShares/p1').get());
});

// Skin's vault record: in `skinVault` now, and the copy left at its old place (skinPlan/vault) is closed to a partner at every share level too.
test('the Skin vault record: a partner can never read or write it, new place or old, even with skinPlan shared at edit', async () => {
  await assertSucceeds(as('A').doc('users/A/skinVault/vault').set(stamp('A', { owner: 'A', json: '{}' })));
  await assertSucceeds(as('A').doc('users/A/skinPlan/vault').set(stamp('A', { owner: 'A', json: '{}' })));
  await assertSucceeds(as('A').doc('users/A/skinPlan/plan').set(stamp('A', { owner: 'A', json: '{}' })));
  for (const level of ['view', 'edit']) {
    await shareDoc('skinPlan', level); await shareDoc('skinVault', level);             // a share doc forced in past the rules still opens nothing
    await assertSucceeds(as('B').doc('users/A/skinPlan/plan').get());                  // the share itself works
    await assertFails(as('B').doc('users/A/skinVault/vault').get()); await assertFails(as('B').collection('users/A/skinVault').get());
    await assertFails(as('B').doc('users/A/skinPlan/vault').get()); await assertFails(as('B').collection('users/A/skinPlan').get());
    await assertFails(partnerWrite('B', 'A', 'skinPlan', 'vault', 'update', { json: 'x' }));
    await assertFails(partnerWrite('B', 'A', 'skinVault', 'vault', 'update', { json: 'x' }));
  }
  await assertFails(as('X').doc('users/A/skinPlan/vault').get());
  await assertSucceeds(as('A').doc('users/A/skinPlan/vault').get());
});
