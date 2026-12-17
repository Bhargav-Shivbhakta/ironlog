// Entitlements, and the collections that only Cloud Functions touch: no client rule exists, so every request is denied.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, partnerWrite } = require('./helpers');

useRules('demo-hub-functions', async (db, by) => {
  await db.doc('users/A/account/entitlement').set({ plan: 'household', source: 'owner' });
  await db.doc('blocks/A').set({ blocked: ['X'] });
  await db.doc('reports/r1').set({ about: 'X' });
  await db.doc('limits/A').set({ n: 1 });
  await db.doc('jobs/j1').set({ type: 'export' });
  await db.doc('billingEvents/paddle_e1').set({ type: 'sub.created' });
  await db.doc('billingLinks/paddle_c1').set({ uid: 'A' });
  await db.doc('entitlements/A').set({ effective: {} });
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
