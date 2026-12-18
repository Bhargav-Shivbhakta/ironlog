// Entitlements, and the collections that only Cloud Functions touch: no client rule exists, so every request is denied.
// Also bankFeed and healthInbox (function-written; the person reads, marks imported, deletes) and the account docs the functions write (functions/README.md contract).
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, partnerWrite, getEnv } = require('./helpers');

useRules('demo-hub-functions', async (db, by) => {
  await db.doc('users/A/account/entitlement').set({ plan: 'household', source: 'owner' });
  await db.doc('blocks/A').set({ blocked: ['X'] });
  await db.doc('reports/r1').set({ about: 'X' });
  await db.doc('limits/A').set({ n: 1 });
  await db.doc('jobs/j1').set({ type: 'export' });
  await db.doc('billingEvents/paddle_e1').set({ type: 'sub.created' });
  await db.doc('billingLinks/paddle_c1').set({ uid: 'A' });
  await db.doc('entitlements/A').set({ effective: {} });
  for (const c of ['bankFeed', 'healthInbox']) await db.doc(`users/A/${c}/e1`).set({ owner: 'A', amount: 1250, imported: false, receivedAt: new Date() });   // written by bank sync / health ingest
  for (const [p, d] of Object.entries({ 'userSecrets/A': { k: 'x' }, 'bankItems/i1': { uid: 'A' }, 'bankStates/s1': { uid: 'A' }, 'healthTokens/t1': { uid: 'A' }, 'healthLinks/l1': { uid: 'A' },
    'healthAccounts/A': { x: 1 }, 'caches/w1': { x: 1 }, 'idem/k1': { x: 1 }, 'deletions/A': { status: 'pending' }, 'choreHelpers/h1': { uid: 'A', hid: 'h1' }, 'helperTicks/t1': { hid: 'h1', linkId: 'l1', choreId: 'c1', label: 'Cleaner', state: 'pending', at: 1 }, 'helperTicks/t2': { hid: 'h1', state: 'confirmed', at: 1 }, 'helperTicks/t3': { hid: 'other', state: 'pending', at: 1 }, 'skinShares/s1': { uid: 'A' }, 'config/flags': { adapters: {} } })) await db.doc(p).set(d);
  await db.doc('users/A/pushSubscriptions/s1').set({ owner: 'A', kind: 'webpush', endpoint: 'https://fcm.googleapis.com/fcm/send/x', doors: ['today'] });   // written by registerPush
  for (const id of ['byok', 'export', 'deletion', 'blocks']) await db.doc(`users/A/account/${id}`).set({ status: 'ok' });
});
test('account/*: the person reads their entitlement; nobody writes it from the client; nobody else reads it', async () => {
  await assertSucceeds(as('A').doc('users/A/account/entitlement').get());
  await assertFails(as('A').doc('users/A/account/entitlement').update({ plan: 'plus' }));
  await assertFails(as('A').doc('users/A/account/usage').set(stamp('A', { owner: 'A', ai: 1 })));
  await assertFails(as('A').doc('users/A/account/entitlement').delete());
  await assertFails(as('B').doc('users/A/account/entitlement').get());
  await assertFails(partnerWrite('B', 'A', 'account', 'entitlement', 'update', { plan: 'plus' }));
  await assertFails(as('A').doc('users/A/shares/account').set(stamp('A', { owner: 'A', level: 'view' })));
});
test('admin-only collections (blocks, reports, limits, jobs, billingEvents, billingLinks, entitlements, invites): no client access at all', async () => {
  for (const p of ['blocks/A', 'reports/r1', 'limits/A', 'jobs/j1', 'billingEvents/paddle_e1', 'billingLinks/paddle_c1', 'entitlements/A', 'invites/abc']) {
    await assertFails(as('A').doc(p).get());
    await assertFails(as('A').doc(p).set({ x: 1 }));
    await assertFails(as(null).doc(p).get());
  }
  await assertFails(as('A').collection('reports').get());
  await assertFails(as('A').doc('reports/new').set({ about: 'B', reporter: 'A' }));      // reports go through reportItem()
  await assertFails(as('A').doc('blocks/A').update({ blocked: [] }));                    // blockUser() only
});
test('anything not named is denied: no catch-all, signed-in or not', async () => {
  await assertFails(as('A').doc('anything/x').get());
  await assertFails(as('A').doc('anything/x').set({ a: 1 }));
  await assertFails(as(null).doc('anything/x').get());
});
for (const c of ['bankFeed', 'healthInbox']) {
  test(`${c}: the person reads it, marks it imported and deletes it`, async () => {
    await assertSucceeds(as('A').doc(`users/A/${c}/e1`).get()); await assertSucceeds(as('A').collection(`users/A/${c}`).get());
    await assertSucceeds(as('A').doc(`users/A/${c}/e1`).update({ imported: true, importedAt: new Date() }));
    await assertSucceeds(as('A').doc(`users/A/${c}/e1`).update({ dismissed: true }));
    await assertSucceeds(as('A').doc(`users/A/${c}/e1`).delete());
  });
  test(`${c}: nobody can create it or change its content from the client`, async () => {
    await assertFails(as('A').doc(`users/A/${c}/new`).set(stamp('A', { owner: 'A', amount: 1 })));
    await assertFails(as('A').doc(`users/A/${c}/e1`).update({ amount: 999999 }));
    await assertFails(as('A').doc(`users/A/${c}/e1`).update({ imported: true, amount: 1 }));
    await assertFails(as('A').doc(`users/A/${c}/e1`).set(stamp('A', { owner: 'A', amount: 1 })));
  });
  test(`${c}: partner, grantee, stranger and signed-out cannot read, write or delete`, async () => {
    await assertFails(as('A').doc('users/A/shares/' + c).set(stamp('A', { owner: 'A', level: 'view' })));        // not a shareable kind
    for (const u of ['B', 'X', null]) {
      await assertFails(as(u).doc(`users/A/${c}/e1`).get()); await assertFails(as(u).collection(`users/A/${c}`).get());
      await assertFails(as(u).doc(`users/A/${c}/e1`).update({ imported: true })); await assertFails(as(u).doc(`users/A/${c}/e1`).delete());
    }
    await assertFails(partnerWrite('B', 'A', c, 'e2', 'create', { amount: 1 }));
  });
}
test('function-only collections: every client read and write is denied', async () => {
  for (const p of ['userSecrets/A', 'bankItems/i1', 'bankStates/s1', 'healthTokens/t1', 'healthLinks/l1', 'healthAccounts/A', 'caches/w1', 'idem/k1', 'deletions/A', 'choreHelpers/h1', 'skinShares/s1', 'config/flags', 'invites/abc']) {
    await assertFails(as('A').doc(p).get()); await assertFails(as('A').doc(p).set({ x: 1 })); await assertFails(as('A').doc(p).delete()); await assertFails(as(null).doc(p).get());
  }
  await assertFails(as('A').collection('bankItems').where('uid', '==', 'A').get());          // not even your own rows: tokens never reach the client
});
test('account docs the functions write (entitlement, byok, export, deletion, blocks): the person reads, nobody writes or deletes', async () => {
    for (const id of ['entitlement', 'byok', 'export', 'deletion', 'blocks']) {
    await assertSucceeds(as('A').doc(`users/A/account/${id}`).get());
    await assertFails(as('A').doc(`users/A/account/${id}`).set({ status: 'x' })); await assertFails(as('A').doc(`users/A/account/${id}`).delete());
    await assertFails(as('B').doc(`users/A/account/${id}`).get()); await assertFails(as(null).doc(`users/A/account/${id}`).get());
  }
});

// ---- helperTicks: a helper-link tick waits for a member; members decide, nobody forges one ----
const FS = () => require('firebase/compat/app').firestore.FieldValue.serverTimestamp();
test('helperTicks: members of the household read, confirm or dismiss a pending tick; then mark a confirmed one applied', async () => {
  await assertSucceeds(as('A').doc('helperTicks/t1').get()); await assertSucceeds(as('B').collection('helperTicks').where('hid', '==', 'h1').get());
  await assertSucceeds(as('B').doc('helperTicks/t1').update({ state: 'confirmed', decidedBy: 'B', decidedAt: FS() }));
  await assertSucceeds(as('A').doc('helperTicks/t2').update({ applied: true, appliedAt: FS() }));
});
test('helperTicks: nobody creates or deletes one; a decision cannot change anything else, be made by someone else, or be re-decided', async () => {
  await assertFails(as('A').doc('helperTicks/new').set({ hid: 'h1', linkId: 'l', choreId: 'c', state: 'pending', at: 1 })); await assertFails(as('A').doc('helperTicks/t1').delete());
  await assertFails(as('A').doc('helperTicks/t1').update({ state: 'confirmed', decidedBy: 'B', decidedAt: FS() })); await assertFails(as('A').doc('helperTicks/t1').update({ state: 'confirmed', decidedBy: 'A', decidedAt: FS(), choreId: 'other' }));
  await assertFails(as('A').doc('helperTicks/t1').update({ state: 'pending', decidedBy: 'A', decidedAt: FS() })); await assertFails(as('A').doc('helperTicks/t2').update({ state: 'dismissed', decidedBy: 'A', decidedAt: FS() }));
  await assertFails(as('A').doc('helperTicks/t1').update({ applied: true, appliedAt: FS() }));                  // applied only after confirmed
});
test('helperTicks: not readable or decidable by another household, a non-member or a signed-out visitor', async () => {
  for (const u of ['X', null]) { await assertFails(as(u).doc('helperTicks/t1').get()); await assertFails(as(u).doc('helperTicks/t1').update({ state: 'confirmed', decidedBy: u || 'x', decidedAt: FS() })); }
  await assertFails(as('A').doc('helperTicks/t3').get()); await assertFails(as('A').collection('helperTicks').get());
});
test('pushSubscriptions (review M2): only registerPush writes them; the person reads their own; nobody else reads; no client create, update or delete', async () => {
  await assertSucceeds(as('A').doc('users/A/pushSubscriptions/s1').get());
  await assertFails(as('A').doc('users/A/pushSubscriptions/s2').set(stamp('A', { owner: 'A', kind: 'webpush', endpoint: 'https://attacker.example/x', doors: ['today'] })));
  await assertFails(as('A').doc('users/A/pushSubscriptions/s1').update({ endpoint: 'https://attacker.example/x', updatedBy: 'A', updatedAt: require('./helpers').ts() }));
  await assertFails(as('A').doc('users/A/pushSubscriptions/s1').delete());
  await assertFails(as('B').doc('users/A/pushSubscriptions/s1').get()); await assertFails(partnerWrite('B', 'A', 'pushSubscriptions', 's3', 'create', {}));
});
