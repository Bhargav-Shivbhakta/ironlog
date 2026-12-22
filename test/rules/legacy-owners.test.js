// Launch review SC-2 / BL-9: the old Home Hub's ten folders are writable ONLY by accounts on the server-held allowlist
// (config/legacyHub.owners, written by functions/scripts/legacy-owners.js with the Admin SDK), only at the old depths (2 and 4),
// and with size limits. The owners' old Hub keeps working (legacy.test.js replays every old path as A, who is on the list).
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, getEnv } = require('./helpers');
useRules('demo-hub-legacy-owners', async (db) => {
  await db.doc('users/X/apps/hub/data/theme').set({ json: '{}' });     // a new account that somehow holds an old-looking doc
});
const admin = (fn) => getEnv().withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));

test('allow: an owner on the list writes, merges and deletes the old folders at depth 2 and 4', async () => {
  const db = as('A');
  await assertSucceeds(db.doc('users/A/apps/hub/data/theme').set({ json: '{"x":1}' }));
  await assertSucceeds(db.doc('users/A/profiles/alex').set({ heightCm: 170 }, { merge: true }));
  await assertSucceeds(db.doc('users/A/profiles/alex/workoutLogs/2027-01-04:regular:mon').set({ date: '2027-01-04' }));
  await assertSucceeds(db.doc('users/A/budget-shared/transactions').set({ json: '[]' }));
  await assertSucceeds(db.doc('users/A/apps/hub/data/theme').delete());
  await assertSucceeds(as('X').doc('users/X/apps/hub/data/theme').get());                    // reading your own tree is never gated
});

test('deny: any account not on the list (a new public sign-up) writes nothing in the old folders, even in its own tree', async () => {
  for (const uid of ['X', 'B']) {
    const db = as(uid);
    await assertFails(db.doc(`users/${uid}/apps/hub/data/theme`).set({ json: '{}' }));
    await assertFails(db.doc(`users/${uid}/profiles/me`).set({ x: 1 }));
    await assertFails(db.doc(`users/${uid}/todo-shared/tasks`).set({ json: '[]' }));
    await assertFails(db.doc(`users/${uid}/profiles/me/workoutLogs/d1`).set({ x: 1 }));
  }
  await assertFails(as('X').doc('users/X/apps/hub/data/theme').delete());
  await assertFails(as('X').doc('users/A/apps/hub/data/theme').set({ json: '{}' }));       // nor in an owner's tree
  await assertFails(as(null).doc('users/A/apps/hub/data/theme').set({ json: '{}' }));
});

test('deny: the list itself cannot be read or changed by any client, owner included', async () => {
  for (const uid of ['A', 'X']) {
    await assertFails(as(uid).doc('config/legacyHub').get());
    await assertFails(as(uid).doc('config/legacyHub').set({ owners: { [uid]: true } }));
    await assertFails(as(uid).doc('config/legacyHub').update({ ['owners.' + uid]: true }));
  }
});

test('deny: no list, or an owner set to false, means no old-Hub writes for anyone', async () => {
  await admin((db) => db.doc('config/legacyHub').set({ owners: { A: false } }));
  await assertFails(as('A').doc('users/A/apps/hub/data/theme').set({ json: '{}' }));
  await admin((db) => db.doc('config/legacyHub').delete());
  await assertFails(as('A').doc('users/A/apps/hub/data/theme').set({ json: '{}' }));
  await admin((db) => db.doc('config/legacyHub').set({ owners: { A: true } }));
  await assertSucceeds(as('A').doc('users/A/apps/hub/data/theme').set({ json: '{}' }));
});

test('limits: depth other than 2 or 4 is refused; more than 1000 fields or a json text over 900,000 characters is refused', async () => {
  const db = as('A');
  await assertFails(db.doc('users/A/apps/hub/data/theme/more/deep').set({ x: 1 }));                 // depth 6
  const many = {}; for (let i = 0; i < 1001; i++) many['f' + i] = i;
  await assertFails(db.doc('users/A/profiles/alex/meta/customExercises').set(many));
  delete many.f1000; await assertSucceeds(db.doc('users/A/profiles/alex/meta/customExercises').set(many));
  await assertFails(db.doc('users/A/hub-profiles/Alex/data/photos').set({ json: 'x'.repeat(900001) }));
  await assertSucceeds(db.doc('users/A/hub-profiles/Alex/data/photos').set({ json: 'x'.repeat(900000) }));
  await assertSucceeds(db.doc('users/A/apps/hub/data/plan').set({ json: { notText: true } }));      // a non-text json field is only field-counted
});

test('the user doc: the person changes name and colour only; ageBand and birthYear written by the server stay as they are', async () => {
  await admin((db) => db.doc('users/A').set({ displayName: 'A', color: 'blue', householdId: 'h1', ageBand: '30-44', birthYear: 1990 }));
  const db = as('A');
  await assertSucceeds(db.doc('users/A').update({ displayName: 'Alex', color: 'green' }));
  await assertFails(db.doc('users/A').update({ ageBand: '18-29' }));
  await assertFails(db.doc('users/A').update({ birthYear: 2000 }));
  await assertFails(db.doc('users/A').update({ ageBand: null }));
  await assertFails(db.doc('users/A').update({ householdId: 'h9' }));
  await assertFails(db.doc('users/A').update({ extra: 1 }));
  await assertFails(as('X').doc('users/X').update({ ageBand: '60+' }));
});

test('server-only counters and sign-up tickets: no client reads or writes ipLimits or signupTickets', async () => {
  await admin((db) => Promise.all([db.doc('ipLimits/abc').set({ rate: {} }), db.doc('signupTickets/abc').set({ ageBand: '30-44' })]));
  for (const db of [as('A'), as('X'), as(null)]) for (const p of ['ipLimits/abc', 'signupTickets/abc', 'signupTickets/new']) {
    await assertFails(db.doc(p).get()); await assertFails(db.doc(p).set({ ageBand: '30-44', expires: 9e15 }));
  }
});
