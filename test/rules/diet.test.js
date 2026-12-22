// Diet's health documents (goals/allergies, prefs, habits, pin, menus, original; setup, pace, proposal hold body figures, review H2): owner only, not reachable through a share level or a grant even when `goals` itself is shared;
// the allergy list alone is readable (get, never list) by a household partner while its `share` field is true.
// Owner A, household partner B (a member), X (household id set but NOT a member), N stranger, C grantee (viewer of goals), E editor grant on goals, K coach grant on goals.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, partnerWrite } = require('./helpers');

const ID = ['allergies', 'prefs', 'habits', 'pin', 'menus', 'setup', 'pace', 'proposal', 'original'];
const BODY_DOCS = ['setup', 'pace', 'proposal'];   // birth year, height, sex, start/goal weight, pace; the pace record; the 7-day weight figure
useRules('demo-hub-diet', async (db, by) => {
  const t = new Date(); await db.doc('users/A/shares/goals').set(Object.assign({ owner: 'A', level: 'edit' }, by('A')));
  for (const id of ['targets', ...ID]) await db.doc(`users/A/goals/${id}`).set(Object.assign({ owner: 'A', items: [{ key: 'peanuts', strength: 'allergy' }], share: true }, by('A')));
  await db.doc('users/A/goals/allergies').set(Object.assign({ owner: 'A', answered: true, none: false, items: [{ key: 'peanuts', strength: 'allergy' }], share: true }, by('A')));
  await db.doc('users/A2/goals/allergies').set(Object.assign({ owner: 'A2', answered: true, items: [], share: false }, by('A2')));
  await db.doc('users/A3/goals/allergies').set(Object.assign({ owner: 'A3', answered: true, items: [] }, by('A3')));
  for (const u of ['A2', 'A3']) { await db.doc(`users/${u}`).set({ displayName: u, householdId: 'h1' }); await db.doc(`households/h1/members/${u}`).set({ uid: u }); }
  for (const u of ['C', 'E', 'K', 'N']) await db.doc('users/' + u).set({ displayName: u });
  const g = (id, grantee, role, level) => db.doc(`users/A/grants/${id}`).set({ owner: 'A', grantee, kind: 'goals', role, level, createdBy: 'fn', createdAt: t, updatedBy: 'fn', updatedAt: t });
  await g('C__goals', 'C', 'viewer', 'view'); await g('E__goals', 'E', 'editor', 'edit'); await g('K__goals', 'K', 'coach', 'view');
});

test('the owner reads, writes and deletes all nine Diet documents', async () => {
  for (const id of ID) { await assertSucceeds(as('A').doc(`users/A/goals/${id}`).get()); await assertSucceeds(as('A').doc(`users/A/goals/${id}`).update({ updatedBy: 'A', updatedAt: require('firebase/compat/app').firestore.FieldValue.serverTimestamp(), note: id })); }
  await assertSucceeds(as('A').doc('users/A/goals/prefs').delete());
});
test('a partner with edit share on goals still cannot read prefs, habits, pin or menus (or the rest of goals other than the allowed ones)', async () => {
  for (const id of ['prefs', 'habits', 'pin', 'menus', 'original', ...BODY_DOCS]) await assertFails(as('B').doc(`users/A/goals/${id}`).get());
  await assertSucceeds(as('B').doc('users/A/goals/targets').get());                       // the ordinary shared goals still follow the share level
  await assertFails(as('B').collection('users/A/goals').get());                            // a list would include the private documents
  for (const id of ['prefs', 'habits', 'pin', 'menus', 'allergies', ...BODY_DOCS]) await assertFails(partnerWrite('B', 'A', 'goals', id, 'update', { x: 1 }));
  await assertFails(partnerWrite('B', 'A', 'goals', 'setup', 'update', { goalWeightKg: 50 }));   // the edit share on goals does not reach the body figures
  await assertFails(partnerWrite('B', 'A', 'goals', 'pin', 'create', { pin: '0000' })); await assertSucceeds(partnerWrite('B', 'A', 'goals', 'targets', 'update', { kcal: 2100 }));
});
test('allergies: a household member reads the one document while share is true; never list; never write; not while share is false, missing or the reader is not a member', async () => {
  await assertSucceeds(as('B').doc('users/A/goals/allergies').get());
  await assertFails(as('B').collection('users/A/goals').where('owner', '==', 'A').get());
  await assertFails(partnerWrite('B', 'A', 'goals', 'allergies', 'update', { items: [] })); await assertFails(as('B').doc('users/A/goals/allergies').delete());
  await assertFails(as('B').doc('users/A2/goals/allergies').get());                      // share: false
  await assertFails(as('B').doc('users/A3/goals/allergies').get());                      // no share field = not shared
  await assertFails(as('X').doc('users/A/goals/allergies').get());                       // household id set, but not a member
  await assertFails(as('N').doc('users/A/goals/allergies').get()); await assertFails(as(null).doc('users/A/goals/allergies').get());
});
test('allergies: when the share level of goals is none the partner still reads the allergy list (its own switch decides), but nothing else', async () => {
  await as('A').doc('users/A/shares/goals').update({ level: 'none', updatedBy: 'A', updatedAt: require('firebase/compat/app').firestore.FieldValue.serverTimestamp() });
  await assertSucceeds(as('B').doc('users/A/goals/allergies').get()); await assertFails(as('B').doc('users/A/goals/targets').get()); await assertFails(as('B').doc('users/A/goals/prefs').get());
});
test('grants: a viewer or editor grant on goals opens targets but none of the eight Diet documents, for reading or writing', async () => {
  await assertSucceeds(as('C').doc('users/A/goals/targets').get());
  for (const id of ID) { await assertFails(as('C').doc(`users/A/goals/${id}`).get()); await assertFails(as('E').doc(`users/A/goals/${id}`).get()); await assertFails(partnerWrite('E', 'A', 'goals', id, 'update', { x: 1 })); }
  await assertSucceeds(partnerWrite('E', 'A', 'goals', 'targets', 'update', { kcal: 1900 }));
});
test('review H2: setup, pace and proposal (body figures) are owner-only for a household partner at edit, a viewer, an editor and a coach; targets stays shareable', async () => {
  for (const u of ['B', 'C', 'E', 'K']) {
    for (const id of BODY_DOCS) { await assertFails(as(u).doc(`users/A/goals/${id}`).get()); await assertFails(partnerWrite(u, 'A', 'goals', id, 'update', { startWeightKg: 1 })); }
    await assertSucceeds(as(u).doc('users/A/goals/targets').get());
  }
  await assertFails(partnerWrite('B', 'A', 'goals', 'pace', 'create', { pace: 1 }));
  await assertSucceeds(as('A').doc('users/A/goals/setup').get());
});
