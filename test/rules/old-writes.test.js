// The old Hub's voice / Quick add writing into the NEW apps for released apps (app/old-writes-core.js), under the REAL rules: the signed-in
// old login (A) adds its own task, a task for the partner (B: as a household partner, with the history entry), a shared task, and
// completes a household chore. Made-up data.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const { useRules, as, firebase, getEnv } = require('./helpers');
useRules('demo-hub-oldwrites', async (db) => {
  await db.doc('households/h1/members/A').set({ uid: 'A', displayName: 'Alex' });
  await db.doc('households/h1/members/B').set({ uid: 'B', displayName: 'Sam' });
  await db.doc('users/B').set({ displayName: 'Sam', householdId: 'h1' });
  await db.doc('users/B/shares/tasks').set({ owner: 'B', level: 'edit', createdBy: 'B', updatedBy: 'B', createdAt: new Date(), updatedAt: new Date() });
  await db.doc('households/h1/chores/bins').set({ owner: null, name: 'Bins', freqType: 'weekly', assignedTo: ['A'], rotationEnabled: true, rotationMembers: ['A', 'B'], rotationIndex: 0, createdBy: 'A', updatedBy: 'A', createdAt: new Date(), updatedAt: new Date() });
});
const W = () => import(pathToFileURL(path.join(__dirname, '../../app/old-writes-core.js')).href);
const io = () => ({ db: as('A'), uid: 'A', FieldValue: firebase.firestore.FieldValue, today: () => '2027-01-04', now: () => 1800000000000 });
const read = async (p) => { let v; await getEnv().withSecurityRulesDisabled(async (c) => { v = (await c.firestore().doc(p).get()).data(); }); return v; };

test('own task, partner task (with its history entry), shared task: written as the new To-Do writes them, allowed by the rules', async () => {
  const M = await W();
  const a = await M.addTask(io(), { profile: 'Alex', title: 'Buy stamps', due: '2027-01-05' }); assert.equal(a.ok, true);
  const t = await read(a.path); assert.equal(t.owner, 'A'); assert.equal(t.title, 'Buy stamps'); assert.equal(t.deleted, false); assert.equal(t.done, false); assert.equal(t.addedOn, '2027-01-04');
  const b = await M.addTask(io(), { profile: 'Sam', title: 'Call home' }); assert.equal(b.ok, true, b.error);
  const tb = await read(b.path); assert.equal(tb.owner, 'B'); assert.ok(tb.lastChangeId); assert.equal((await read('users/B/changes/' + tb.lastChangeId)).docId, b.id);
  const s = await M.addTask(io(), { profile: 'Alex', title: 'Pay the plumber', shared: true }); assert.equal((await read(s.path)).owner, null);
  assert.equal((await M.addTask(io(), { profile: 'Nobody', title: 'x' })).error, 'unknown person', 'never a guess');
});
test('complete a chore by name: one completion as the new Chores writes it, the rotation moves on, a second time today is refused', async () => {
  const M = await W();
  const r = await M.completeChoreByName(io(), { profile: 'Alex', name: 'bins' }); assert.equal(r.ok, true, r.error);
  const log = await read('households/h1/choreLog/' + r.id); assert.deepEqual(log.doers, ['A']); assert.equal(log.kind, undefined); assert.equal(log.date, '2027-01-04'); assert.equal(log.owner, null);
  const c = await read('households/h1/chores/bins'); assert.equal(c.lastCompleted, '2027-01-04'); assert.deepEqual(c.assignedTo, ['B']); assert.equal(c.createdBy, 'A');
  assert.equal((await M.completeChoreByName(io(), { profile: 'Alex', name: 'Bins' })).error, 'already');
  assert.equal((await M.completeChoreByName(io(), { profile: 'Alex', name: 'Laundry' })).error, 'no chore');
});
