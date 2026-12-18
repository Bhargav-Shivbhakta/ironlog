// The OLD Home Hub keeps working under the new rules (CEO 2026-12-18: the old Hub is the fallback until all 13 apps are in).
// Replays the old app's real paths and shapes (apps/*.html, assets/*.js, gym/index.html; inventory in tools/release/legacy-paths.js,
// whose static test proves every path the old code builds is under one of the ten old top-level collections).
// Today's live rule is `users/{uid}/{document=**}: read, write if uid == me`; every check below must behave exactly like it.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, firebase } = require('./helpers');
const { OLD_DOCS, OLD_COLLECTIONS } = require('../../tools/release/legacy-paths');
useRules('demo-hub-legacy', async (db) => {
  // A's old tree as it is today (one login holds both profiles; made-up values)
  for (const p of OLD_DOCS) await db.doc('users/A/' + p).set({ json: '{"seed":1}' });
  await db.doc('users/A/profiles/alex/trash/t1').set({ kind: 'workout', at: 1 });
});
const SV = () => firebase.firestore.FieldValue.serverTimestamp();
const json = (v) => ({ json: JSON.stringify(v), updatedAt: SV() });

test('every old document path: the owner reads, writes ({json} + updatedAt), merges and deletes', async () => {
  const db = as('A');
  for (const p of OLD_DOCS) {
    const ref = db.doc('users/A/' + p);
    await assertSucceeds(ref.get());
    await assertSucceeds(ref.set(json({ v: 2, p })));                                  // the usual whole-document save
    await assertSucceeds(ref.set({ sync: { '2027-01-01': 1 } }, { merge: true }));      // merge writers (water sync, Training meta)
    await assertSucceeds(ref.update({ v: 3 }));
  }
  await assertSucceeds(db.doc('users/A/apps/nourish-diet-v2/data/aiKey').delete());     // Diet "remove AI key"
  await assertSucceeds(db.doc('users/A/profiles/alex/trash/t1').delete());              // Training history trash
});

test('Training: real record shapes, batch writes, documentId range queries, collection reads', async () => {
  const db = as('A'), base = 'users/A/profiles/alex';
  const wl = { date: '2027-01-04', day: 'mon', mode: 'regular', exercises: [{ id: 'sq', name: 'Squat', sets: [{ weight: 40, reps: 8, effort: 7 }] }], sessions: [{ durationSec: 3000 }], sessionDurationSec: 3000, updatedAt: SV() };
  await assertSucceeds(db.doc(base).set({ heightCm: 170, birthdate: '1990-01-01', sex: 'm', activityLevel: 'onfeet' }, { merge: true }));
  await assertSucceeds(db.doc(base + '/workoutLogs/2027-01-04:regular:mon').set(wl));
  const b = db.batch();                                                                  // gym/index.html saves logs + meta in one batch
  b.set(db.doc(base + '/workoutLogs/2027-01-05:regular:tue'), wl);
  b.set(db.doc(base + '/cardioLogs/2027-01-05'), { date: '2027-01-05', entries: [{ machine: 'bike', duration: 20 }] });
  b.set(db.doc(base + '/dailyLogs/2027-01-05'), { date: '2027-01-05', weight: 70, water: 2.5, habits: { a: true } }, { merge: true });
  b.set(db.doc(base + '/meta/workoutOverrides'), { mon: { swap: 'x' } }, { merge: true });
  b.set(db.doc(base + '/trash/t2'), { kind: 'workout', at: 2, data: wl });
  await assertSucceeds(b.commit());
  const fp = firebase.firestore.FieldPath.documentId();
  await assertSucceeds(db.collection(base + '/workoutLogs').where(fp, '>=', '2027-01-01:').where(fp, '<', '2027-01-31;').get());
  await assertSucceeds(db.collection(base + '/dailyLogs').where(fp, '>=', '2027-01-01').get());       // assets/fscache.js
  await assertSucceeds(db.collection(base + '/cardioLogs').get());
  await assertSucceeds(db.collection('users/A/profiles').get());
  await assertSucceeds(db.collection('users/A/apps/hub/data').get());                                  // assets/app.js reads the whole Hub folder
  // a Training meta doc with many keys (custom exercises): the old tree has no field-count or size limit
  const many = {}; for (let i = 0; i < 300; i++) many['ex' + i] = { name: 'Ex ' + i };
  await assertSucceeds(db.doc(base + '/meta/customExercises').set(many));
  await assertSucceeds(db.doc('users/A/apps/hub/data/photos').set({ json: 'x'.repeat(400000) }));      // big {json} documents (photos, wallpaper)
});

test('read-modify-write transactions (Pledge, Checklist, To-Do, tick log, calendar widget, seed loaders)', async () => {
  const db = as('A');
  for (const p of ['apps/pledge-v3/data/state', 'apps/checklist/data/state', 'todo-profiles/Alex/data/tasks', 'hub-profiles/Alex/data/tickLog',
    'schedule-profiles/Alex/data/events', 'apps/hub/data/personal', 'apps/hub/data/plan', 'budget-shared/transactions', 'todo-shared/tasks']) {
    const ref = db.doc('users/A/' + p);
    await assertSucceeds(db.runTransaction(async (tx) => { const sn = await tx.get(ref); const a = sn.exists ? JSON.parse(sn.data().json || '[]') : []; tx.set(ref, { json: JSON.stringify([].concat(a, [{ id: 'n' }])), v: 1, updatedAt: SV() }); }));
  }
  // live listeners (Hub widgets, sticky notes, checklists, tick log)
  await assertSucceeds(new Promise((res, rej) => { const off = db.doc('users/A/todo-profiles/Alex/data/stickyNotes').onSnapshot(() => { off(); res(); }, rej); }));
});

test('nobody else: the partner, a stranger and signed-out users get nothing, exactly as today', async () => {
  for (const db of [as('B'), as('X'), as(null)]) {
    for (const p of ['apps/hub/data/theme', 'profiles/alex/workoutLogs/2027-01-04:regular:mon', 'todo-shared/tasks', 'budget-shared/transactions', 'hub-profiles/Alex/data/water']) {
      await assertFails(db.doc('users/A/' + p).get());
      await assertFails(db.doc('users/A/' + p).set({ json: '[]' }));
      await assertFails(db.doc('users/A/' + p).delete());
    }
    for (const c of OLD_COLLECTIONS) await assertFails(db.collection('users/A/' + c).get());
  }
  await assertFails(as('A').collection('users').get());                                   // no listing of accounts
});

test('the old block opens nothing new: other top-level names, new kinds and the user doc keep their own rules', async () => {
  const db = as('A');
  await assertFails(db.doc('users/A/notALegacyName/x').set({ json: '[]' }));
  await assertFails(db.doc('users/A/workouts/w9').set({ json: '[]' }));                   // a new kind still needs owner + stamps
  await assertFails(db.doc('users/A/shares/workouts').set({ level: 'edit' }));
  await assertFails(db.doc('users/A/grants/B__workouts').set({ level: 'edit' }));
  await assertFails(db.doc('users/A/account/entitlement').set({ plan: 'everything' }));
  await assertFails(db.doc('users/A').set({ householdId: 'h9' }));
  await assertFails(db.doc('apps/hub').set({ x: 1 }));
  await assertFails(db.doc('households/h1/apps/x').set({ json: '[]' }));
});
