// The sign-up gate in firestore.rules (joinedOrOpen; functions/account/gate.js; CEO 2026-12-25 "coming soon"): a person writes their own
// records only once they are in a household, or while config/flags.signupsOpen is true. Households, members and the person's doc stay
// function-only, so a stray new account cannot start one either.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, getEnv } = require('./helpers');

// N: a new account (profile made by the auth trigger, no household). A: an owner in household h1 (base seed). G: no profile at all.
useRules('demo-hub-signup-gate', async (db) => {
  await db.doc('users/N').set({ displayName: 'N', householdId: '' });
});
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
