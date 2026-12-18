// Shape B circles (sharing-model §7.2). Circle c1 (todo, active): O owner, E editor, V viewer, K coach.
// Circle c2 is closing. X is signed in but in no circle.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, upd, getEnv, ts } = require('./helpers');

useRules('demo-hub-circles', async (db, by) => {
  const t = new Date(), mem = (c, u, role) => db.doc('circles/' + c + '/members/' + u).set({ uid: u, role, joinedAt: t });
  await db.doc('circles/c1').set({ app: 'todo', name: 'Trip', ownerUid: 'O', maxMembers: 5, state: 'active', createdAt: t });
  await db.doc('circles/c2').set({ app: 'todo', name: 'Old', ownerUid: 'O', maxMembers: 5, state: 'closing', createdAt: t });
  for (const [u, r] of [['O', 'owner'], ['E', 'editor'], ['V', 'viewer'], ['K', 'coach']]) await mem('c1', u, r);
  await mem('c2', 'O', 'owner'); await mem('c2', 'E', 'editor');
  await db.doc('circles/c1/tasks/t1').set(Object.assign({ owner: null, title: 'Tickets' }, by('E')));
  await db.doc('circles/c1/changes/h1').set(Object.assign({ owner: null, kind: 'tasks', docId: 't1', op: 'create', before: null }, by('E')));
  await db.doc('circles/c2/tasks/t1').set(Object.assign({ owner: null, title: 'Old item' }, by('O')));
  await db.doc('users/E/circleRefs/c1').set({ app: 'todo', name: 'Trip', role: 'editor' });
});
const rec = (u, extra) => stamp(u, Object.assign({ owner: null, title: 'x' }, extra));

test('members of every role read the circle, its members and its records; a stranger and signed-out cannot', async () => {
  for (const u of ['O', 'E', 'V', 'K']) {
    await assertSucceeds(as(u).doc('circles/c1').get());
    await assertSucceeds(as(u).collection('circles/c1/members').get());
    await assertSucceeds(as(u).doc('circles/c1/tasks/t1').get());
    await assertSucceeds(as(u).collection('circles/c1/tasks').get());
  }
  for (const db of [as('X'), as(null)]) {
    await assertFails(db.doc('circles/c1').get());
    await assertFails(db.collection('circles/c1/members').get());
    await assertFails(db.doc('circles/c1/tasks/t1').get());
    await assertFails(db.collection('circles/c1/tasks').get());
  }
  await assertFails(as('E').doc('circles/c3/tasks/t1').get());                              // circle E is not in
});
test('owner, editor and coach create and update records; viewer and stranger cannot', async () => {
  await assertSucceeds(as('O').doc('circles/c1/tasks/n1').set(rec('O')));
  await assertSucceeds(as('E').doc('circles/c1/tasks/n2').set(rec('E')));
  await assertSucceeds(as('K').doc('circles/c1/tasks/n3').set(rec('K')));
  await assertSucceeds(as('E').doc('circles/c1/tasks/t1').update(upd('E', { title: 'Tickets booked' })));
  await assertSucceeds(as('E').doc('circles/c1/tasks/t1').update(upd('E', { deleted: true })));   // soft delete
  await assertFails(as('V').doc('circles/c1/tasks/n4').set(rec('V')));
  await assertFails(as('V').doc('circles/c1/tasks/t1').update(upd('V', { title: 'no' })));
  await assertFails(as('X').doc('circles/c1/tasks/n5').set(rec('X')));
  await assertFails(as('X').doc('circles/c1/tasks/t1').update(upd('X', { title: 'no' })));
});
test('records keep the stamps and the null owner of a shared space', async () => {
  const r = as('E').doc('circles/c1/tasks/n6');
  await assertFails(r.set({ owner: null, title: 'no stamps' }));
  await assertFails(r.set(rec('O')));                                                         // stamped by someone else
  await assertFails(r.set(rec('E', { owner: 'E' })));                                         // owner must be null
  await assertFails(r.set(stamp('E', { title: 'owner missing' })));
  await assertFails(as('E').doc('circles/c1/tasks/t1').update(upd('E', { owner: 'E' })));
  await assertFails(as('E').doc('circles/c1/tasks/t1').update(upd('E', { createdBy: 'O' })));
  const big = rec('E'); for (let i = 0; i < 60; i++) big['f' + i] = i;
  await assertFails(as('E').doc('circles/c1/tasks/big').set(big));
  await assertSucceeds(r.set(rec('E')));
});
test('hard delete: the circle owner only', async () => {
  await assertFails(as('E').doc('circles/c1/tasks/t1').delete());
  await assertFails(as('K').doc('circles/c1/tasks/t1').delete());
  await assertFails(as('V').doc('circles/c1/tasks/t1').delete());
  await assertFails(as('X').doc('circles/c1/tasks/t1').delete());
  await assertSucceeds(as('O').doc('circles/c1/tasks/t1').delete());
});
test('comments: owner, editor and coach write them; a viewer reads only', async () => {
  await assertSucceeds(as('K').doc('circles/c1/comments/m1').set(rec('K', { text: 'nice' })));
  await assertSucceeds(as('E').doc('circles/c1/comments/m2').set(rec('E', { text: 'ok' })));
  await assertSucceeds(as('V').doc('circles/c1/comments/m1').get());
  await assertFails(as('V').doc('circles/c1/comments/m3').set(rec('V', { text: 'no' })));
});
test('kinds outside the circle list are denied (read and write), including personal-only kinds', async () => {
  await assertFails(as('E').doc('circles/c1/photos/p1').set(rec('E')));
  await assertFails(as('E').doc('circles/c1/body/main').set(rec('E')));
  await assertFails(as('E').doc('circles/c1/settings/x').set(rec('E')));
  await assertFails(as('O').doc('circles/c1/photos/p1').get());
});
test('a closing circle is read-only for everyone, owner included', async () => {
  await assertSucceeds(as('E').doc('circles/c2/tasks/t1').get());
  await assertFails(as('E').doc('circles/c2/tasks/n1').set(rec('E')));
  await assertFails(as('O').doc('circles/c2/tasks/n1').set(rec('O')));
  await assertFails(as('O').doc('circles/c2/tasks/t1').update(upd('O', { title: 'x' })));
});
test('the circle and its member list are written by functions only (no role change, no join, no close)', async () => {
  await assertFails(as('O').doc('circles/c1').update({ state: 'closing' }));
  await assertFails(as('O').doc('circles/c1').delete());
  await assertFails(as('O').doc('circles/c9').set({ app: 'todo', ownerUid: 'O', state: 'active' }));
  await assertFails(as('E').doc('circles/c1/members/E').update({ role: 'owner' }));
  await assertFails(as('O').doc('circles/c1/members/X').set({ uid: 'X', role: 'editor' }));
  await assertFails(as('X').doc('circles/c1/members/X').set({ uid: 'X', role: 'viewer' }));
  await assertFails(as('O').doc('circles/c1/members/V').delete());
});
test('circle history: members who can write add entries; the owner reads and purges; nobody edits', async () => {
  const e = (u, extra) => stamp(u, Object.assign({ owner: null, kind: 'tasks', docId: 't1', op: 'update', before: null }, extra));
  await assertSucceeds(as('E').doc('circles/c1/changes/h2').set(e('E')));
  await assertFails(as('V').doc('circles/c1/changes/h3').set(e('V')));
  await assertFails(as('X').doc('circles/c1/changes/h4').set(e('X')));
  await assertFails(as('E').doc('circles/c1/changes/h5').set(e('E', { kind: 'photos' })));
  await assertFails(as('E').doc('circles/c1/changes/h6').set(e('E', { op: 'wipe' })));
  await assertSucceeds(as('O').doc('circles/c1/changes/h1').get());
  await assertSucceeds(as('O').collection('circles/c1/changes').get());
  await assertFails(as('E').doc('circles/c1/changes/h1').get());
  await assertFails(as('O').doc('circles/c1/changes/h1').update(upd('O', { op: 'undo' })));
  await assertFails(as('E').doc('circles/c1/changes/h1').delete());
  await assertSucceeds(as('O').doc('circles/c1/changes/h1').delete());
});
test('leaving or removal ends access at once (membership document deleted by a function)', async () => {
  await assertSucceeds(as('E').doc('circles/c1/tasks/t1').get());
  await getEnv().withSecurityRulesDisabled(c => c.firestore().doc('circles/c1/members/E').delete());
  await assertFails(as('E').doc('circles/c1/tasks/t1').get());
  await assertFails(as('E').doc('circles/c1/tasks/n9').set(rec('E')));
});
test('role lowered to viewer: writes stop at once', async () => {
  await assertSucceeds(as('E').doc('circles/c1/tasks/n7').set(rec('E')));
  await getEnv().withSecurityRulesDisabled(c => c.firestore().doc('circles/c1/members/E').update({ role: 'viewer' }));
  await assertFails(as('E').doc('circles/c1/tasks/n8').set(rec('E')));
  await assertSucceeds(as('E').doc('circles/c1/tasks/n7').get());
});
test('my circles list (circleRefs): the person reads it; only functions write it', async () => {
  await assertSucceeds(as('E').doc('users/E/circleRefs/c1').get());
  await assertSucceeds(as('E').collection('users/E/circleRefs').get());
  await assertFails(as('O').doc('users/E/circleRefs/c1').get());
  await assertFails(as('E').doc('users/E/circleRefs/c2').set(stamp('E', { owner: 'E', app: 'todo', role: 'owner' })));
  await assertFails(as('E').doc('users/E/circleRefs/c1').update({ role: 'owner' }));
  await assertFails(as('E').doc('users/E/circleRefs/c1').delete());
});
test('a closing circle is read-only for everyone but the owner delete; members and ownership are never client-writable', async () => {
  await getEnv().withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore(), t = new Date();
    await db.doc('circles/c9').set({ app: 'todo', name: 'End', ownerUid: 'O', maxMembers: 5, state: 'closing', closeAt: Date.now() + 1e9, createdAt: t });
    await db.doc('circles/c9/members/O').set({ uid: 'O', role: 'owner' }); await db.doc('circles/c9/members/E').set({ uid: 'E', role: 'editor' });
    await db.doc('circles/c9/tasks/t1').set({ owner: null, title: 'x', createdBy: 'E', createdAt: t, updatedBy: 'E', updatedAt: t });
  });
  await assertSucceeds(as('E').doc('circles/c9/tasks/t1').get());
  await assertFails(as('E').doc('circles/c9/tasks/t1').update({ title: 'no', updatedBy: 'E', updatedAt: ts() }));
  await assertFails(as('E').doc('circles/c9/members/E').set({ uid: 'E', role: 'owner' })); await assertFails(as('E').doc('circles/c9').update({ ownerUid: 'E' }));
  });

// To-Do shared lists in a circle (buddy or group): the list and its tasks are circle records; an editor writes, a viewer reads, a stranger neither (run on the emulator 2026-12-18)
test('circle task lists: an editor adds a list and a task with its list id; a viewer reads but cannot write; a stranger neither', async () => {
  const st = (u, x) => Object.assign({ owner: null }, x, { createdBy: u, createdAt: ts(), updatedBy: u, updatedAt: ts() });   // server time, as stampedNew() requires (a client Date is denied)
  await assertSucceeds(as('E').doc('circles/c1/taskLists/l1').set(st('E', { name: 'Trip', color: 'blue' })));
  await assertSucceeds(as('E').doc('circles/c1/tasks/t9').set(st('E', { title: 'Book hotel', listId: 'l1', assignees: ['E'] })));
  await assertSucceeds(as('V').doc('circles/c1/taskLists/l1').get());
  await assertFails(as('V').doc('circles/c1/tasks/t10').set(st('V', { title: 'x', listId: 'l1' })));
  await assertFails(as('X').doc('circles/c1/taskLists/l1').get());
});

// Shared Notes lists in a circle (circles/{cid}/lists/{id}): the list head is kind `lists`, each item is its own `listItems` record (one record per item, so two phones never overwrite each other).
// An editor writes both, a viewer reads, a stranger neither. (run on the emulator 2026-12-18)
test('circle shared lists: an editor adds a list and its items as separate records; a viewer reads but cannot write; a stranger neither', async () => {
  const st = (u, x) => Object.assign({ owner: null }, x, { createdBy: u, createdAt: ts(), updatedBy: u, updatedAt: ts() });   // server time, as stampedNew() requires (a client Date is denied)
  await assertSucceeds(as('E').doc('circles/c1/lists/n1').set(st('E', { type: 'list', title: 'Trip', space: 'circle:c1' })));
  await assertSucceeds(as('E').doc('circles/c1/listItems/i1').set(st('E', { type: 'item', listId: 'n1', t: 'Passport', done: false, order: 1000 })));
  await assertSucceeds(as('V').doc('circles/c1/lists/n1').get());
  await assertSucceeds(as('V').doc('circles/c1/listItems/i1').get());
  await assertFails(as('V').doc('circles/c1/listItems/i2').set(st('V', { type: 'item', listId: 'n1', t: 'x' })));
  await assertFails(as('X').doc('circles/c1/listItems/i1').get());
  await assertFails(as('X').doc('circles/c1/lists/n1').get());
  await assertFails(as('E').doc('circles/c1/listItems/i3').set(Object.assign(st('E', { listId: 'n1' }), { owner: 'E' })));   // a circle record has no personal owner
});
