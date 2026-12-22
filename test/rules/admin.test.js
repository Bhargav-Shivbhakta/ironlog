// The admin site (admin/): the admin claim opens NOTHING in the database or in Storage. Admins work only through the functions.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, PAID } = require('./helpers');

useRules('demo-hub-admin', async (db) => {
  await db.doc('site/landing').set({ variant: 'c1', version: 1 });
  await db.doc('site/support').set({ supportEmail: 'help@example.com' });
  await db.doc('site/other').set({ x: 1 });
  for (const p of ['siteVersions/00000001', 'adminLog/1_a', 'config/flags', 'ops/uptime', 'ops/adminStats', 'ops/backups/runs/2027-01-01', 'opsErrors/a', 'entitlements/A', 'deletions/A']) await db.doc(p).set({ x: 1 });
  await db.doc('users/A/account/entitlement').set({ plan: 'free' });
});
const boss = () => as('boss', { ...PAID, admin: true });

test('anyone may get the two public documents, signed in or not', async () => {
  for (const who of [as(null), as('X'), boss()]) { await assertSucceeds(who.doc('site/landing').get()); await assertSucceeds(who.doc('site/support').get()); }
});
test('nobody writes, deletes or lists them from a client, admin included; no other site document is readable', async () => {
  for (const who of [as(null), as('A'), boss()]) {
    for (const p of ['site/landing', 'site/support']) { await assertFails(who.doc(p).set({ variant: 'c2' })); await assertFails(who.doc(p).update({ variant: 'c2' })); await assertFails(who.doc(p).delete()); }
    await assertFails(who.doc('site/new').set({ x: 1 })); await assertFails(who.doc('site/other').get()); await assertFails(who.collection('site').get());
  }
});
test('history, admin log, config, ops and server records: no client access, admin included (the log is append-only by the server)', async () => {
  for (const p of ['siteVersions/00000001', 'adminLog/1_a', 'config/flags', 'ops/uptime', 'ops/adminStats', 'ops/backups/runs/2027-01-01', 'opsErrors/a', 'entitlements/A', 'deletions/A']) {
    const d = boss().doc(p);
    await assertFails(d.get()); await assertFails(d.set({ x: 2 })); await assertFails(d.delete());
  }
  await assertFails(boss().collection('adminLog').get()); await assertFails(boss().doc('adminLog/new').set({ by: 'boss' }));
});
test("an admin cannot read or change anyone's data", async () => {
  for (const p of ['users/A', 'users/A/workouts/w1', 'users/A/diary/d1', 'users/A/body/main', 'users/A/private/aiKey', 'users/A/inbox/m1', 'users/A/changes/old1', 'users/A/shares/workouts', 'users/A/account/entitlement',
    'users/A/apps/hub/data/theme', 'users/A/settings/appearance', 'households/h1', 'households/h1/members/A', 'households/h1/chores/c1']) await assertFails(boss().doc(p).get());
  for (const c of ['users', 'users/A/workouts', 'households', 'households/h1/pantry']) await assertFails(boss().collection(c).get());
  await assertFails(boss().collectionGroup('diary').get());
  await assertFails(boss().doc('users/A/workouts/w9').set(stamp('boss', { owner: 'A' })));
  await assertFails(boss().doc('users/A/workouts/w1').delete()); await assertFails(boss().doc('households/h1/chores/c9').set(stamp('boss', { owner: null })));
});
