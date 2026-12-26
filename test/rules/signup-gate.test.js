// The sign-up gate in firestore.rules (joinedOrOpen; functions/account/gate.js; CEO 2026-12-25 "coming soon"): a person writes their own
// records only once they are in a household, or while config/flags.signupsOpen is true. Households, members and the person's doc stay
// function-only, so a stray new account cannot start one either.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, getEnv } = require('./helpers');

// N: a new account (profile made by the auth trigger, no household). A: an owner in household h1 (base seed). G: no profile at all.
// W: an owner who left (or was removed): householdId '', wasMember true (stamped by the leave/remove function).
useRules('demo-hub-signup-gate', async (db) => {
  await db.doc('users/N').set({ displayName: 'N', householdId: '' });
  await db.doc('users/W').set({ displayName: 'W', householdId: '', wasMember: true });
  await db.doc('community/routines/items/live1').set({ state: 'live', title: 'Calm', by: '', am: ['x'], pm: [], other: [], at: new Date() });
});
const TSv = () => require('firebase/compat/app').firestore.FieldValue.serverTimestamp();
// a community item as the app writes it: item + owner record + the day's counter (community.test.js post)
function post(db, uid, id) {
  const b = db.batch();
  b.set(db.doc(`community/routines/items/${id}`), { state: 'pending', title: 'Calm', by: '', am: ['Cleanser'], pm: [], other: [], at: TSv() });
  b.set(db.doc(`community/owners/items/${id}`), { uid, kind: 'routines' });
  b.set(db.doc(`community/people/users/${uid}`), { start: TSv(), n: 1, last: id, at: TSv() });
  return b.commit();
}
const change = (uid, id) => stamp(uid, { owner: uid, kind: 'tasks', docId: id, op: 'create', before: null });
const note = (uid) => stamp(uid, { owner: uid, from: uid, type: 'note', status: 'new' });
const flags = (v) => getEnv().withSecurityRulesDisabled((c) => c.firestore().doc('config/flags').set(v));
const rec = (uid, extra) => stamp(uid, Object.assign({ owner: uid, title: 'x' }, extra));

test('closed (no flags doc): a new account writes none of its own records or share settings; reading its own empty tree is fine', async () => {
  for (const uid of ['N', 'G']) {
    await assertFails(as(uid).doc(`users/${uid}/tasks/t1`).set(rec(uid)));
    await assertFails(as(uid).doc(`users/${uid}/notes/n1`).set(rec(uid)));
    await assertFails(as(uid).doc(`users/${uid}/shares/tasks`).set(stamp(uid, { owner: uid, level: 'view' })));
    await assertSucceeds(as(uid).doc(`users/${uid}/tasks/t1`).get());
  }
});
test('closed: the owners (in a household) keep writing their own records', async () => {
  await assertSucceeds(as('A').doc('users/A/tasks/t9').set(rec('A')));
  await assertSucceeds(as('A').doc('users/A/tasks/t1').update({ title: 'y', updatedBy: 'A', updatedAt: require('firebase/compat/app').firestore.FieldValue.serverTimestamp() }));
});
test('closed: nobody makes a household, a membership or their own profile from the app', async () => {
  for (const uid of ['N', 'G', 'A']) {
    await assertFails(as(uid).doc('households/hN').set({ name: 'Mine' }));
    await assertFails(as(uid).doc('households/h1/members/' + uid).set({ uid }));
    await assertFails(as(uid).doc('users/' + uid).update({ householdId: 'h_other' }));
  }
  await assertFails(as('G').doc('users/G').set({ displayName: 'G', householdId: 'h1' }));
});
test('a flag that is false or not exactly true keeps it closed; nobody can write the flag', async () => {
  for (const v of [{ signupsOpen: false }, { signupsOpen: 'true' }, { other: true }]) { await flags(v); await assertFails(as('N').doc('users/N/tasks/t1').set(rec('N'))); }
  for (const uid of ['N', 'A']) await assertFails(as(uid).doc('config/flags').set({ signupsOpen: true }));
  await assertFails(as('N', { admin: true }).doc('config/flags').set({ signupsOpen: true }));
});
test('open (signupsOpen true): a new account writes its own records; it still cannot make a household itself', async () => {
  await flags({ signupsOpen: true });
  await assertSucceeds(as('N').doc('users/N/tasks/t1').set(rec('N')));
  await assertSucceeds(as('N').doc('users/N/shares/tasks').set(stamp('N', { owner: 'N', level: 'view' })));
  await assertFails(as('N').doc('households/hN').set({ name: 'Mine' }));
});
test('closed: a new account writes no edit history, no inbox message to itself and nothing in the community', async () => {
  for (const uid of ['N', 'G']) {
    await assertFails(as(uid).doc(`users/${uid}/changes/c1`).set(change(uid, 't1')));
    await assertFails(as(uid).doc(`users/${uid}/inbox/m1`).set(note(uid)));
    await assertFails(post(as(uid, { name: uid }), uid, 'r_' + uid));
    await assertFails(as(uid).doc(`community/people/users/${uid}`).set({ start: TSv(), n: 1, last: 'x', at: TSv() }));
    await assertFails(as(uid).doc(`community/reports/items/live1_${uid}`).set({ item: 'live1', kind: 'routines', reason: 'spam', by: uid, at: TSv() }));
  }
});
test('closed: the owners still write history, inbox and community items', async () => {
  await assertSucceeds(as('A').doc('users/A/changes/c9').set(change('A', 't1')));
  await assertSucceeds(as('A').doc('users/A/inbox/m9').set(note('A')));
  await assertSucceeds(post(as('A', { name: 'A' }), 'A', 'r_A'));
  await assertSucceeds(as('A').doc('community/reports/items/live1_A').set({ item: 'live1', kind: 'routines', reason: 'spam', by: 'A', at: TSv() }));
});
test('closed: an owner who left or was removed (wasMember) keeps writing; nobody stamps wasMember on themselves', async () => {
  await assertSucceeds(as('W').doc('users/W/tasks/t1').set(rec('W')));
  await assertSucceeds(as('W').doc('users/W/changes/c1').set(change('W', 't1')));
  await assertSucceeds(as('W').doc('users/W').update({ displayName: 'W2' }), 'their own name still changes with wasMember on the doc');
  await assertFails(as('N').doc('users/N').update({ wasMember: true }));
  await assertFails(as('N').doc('users/N').set({ displayName: 'N', householdId: '', wasMember: true }));
});
test('open: a new account writes history, inbox and community items', async () => {
  await flags({ signupsOpen: true });
  await assertSucceeds(as('N').doc('users/N/changes/c1').set(change('N', 't1')));
  await assertSucceeds(as('N').doc('users/N/inbox/m1').set(note('N')));
  await assertSucceeds(post(as('N', { name: 'N' }), 'N', 'r_N'));
});
