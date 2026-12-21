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
  const ch = (id, o) => db.doc('households/h1/chores/' + id).set({ owner: null, assignedTo: ['A'], createdBy: 'A', updatedBy: 'A', createdAt: new Date(), updatedAt: new Date(), ...o });
  await ch('dishes', { name: 'Dishes', freqType: 'daily' });                                       // due today
  await ch('filter', { name: 'Dishwasher filter', freqType: 'everyNDays', freqDays: 30, lastCompleted: '2027-01-01' });   // NOT due today
  await ch('desk', { name: 'Wipe desk', freqType: 'daily' }); await ch('door', { name: 'Wipe door', freqType: 'daily' });   // two due "wipe" chores
  await ch('mop', { name: 'Mop', freqType: 'everyNDays', freqDays: 7, lastCompleted: '2027-01-03' });             // weekly, done yesterday: not due
  await db.doc('households/h1/chores/bins').set({ owner: null, name: 'Take out bins', freqType: 'weekly', assignedTo: ['A'], rotationEnabled: true, rotationMembers: ['A', 'B'], rotationIndex: 0, createdBy: 'A', updatedBy: 'A', createdAt: new Date(), updatedAt: new Date() });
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
  const r = await M.completeChoreByName(io(), { profile: 'Alex', name: 'take out bins' }); assert.equal(r.ok, true, r.error + ' ' + (r.message || ''));
  const log = await read('households/h1/choreLog/' + r.id); assert.deepEqual(log.doers, ['A']); assert.equal(log.kind, undefined); assert.equal(log.date, '2027-01-04'); assert.equal(log.owner, null);
  const c = await read('households/h1/chores/bins'); assert.equal(c.lastCompleted, '2027-01-04'); assert.deepEqual(c.assignedTo, ['B']); assert.equal(c.createdBy, 'A');
  assert.equal((await M.completeChoreByName(io(), { profile: 'Alex', name: 'Take out bins' })).ok, false, 'done today: no longer due, not ticked twice');
  // the shared seed has another due chore called "Bins" (helpers.js): "bins" now matches that one exactly, never the done one
  const other = await M.completeChoreByName(io(), { profile: 'Alex', name: 'bins' }); assert.equal(other.ok, true, other.message); assert.equal(other.chore, 'Bins');
  assert.equal((await M.completeChoreByName(io(), { profile: 'Alex', name: 'Laundry' })).error, 'not due');
});
test('voice "complete chore" only ticks a chore due today (review 4): exact name first, then the one best match; unsure -> asks; never a chore not due', async () => {
  const M = await W();
  const f = await M.completeChoreByName(io(), { profile: 'Alex', name: 'dishwasher filter' }); assert.equal(f.ok, false); assert.equal(f.error, 'not due'); assert.match(f.message, /not due today/);
  assert.equal((await read('households/h1/chores/filter')).lastCompleted, '2027-01-01', 'the chore not due is untouched');
  assert.equal((await M.completeChoreByName(io(), { profile: 'Alex', name: 'mop' })).error, 'not due');
  const w = await M.completeChoreByName(io(), { profile: 'Alex', name: 'wipe' }); assert.equal(w.error, 'ask'); assert.match(w.message, /Wipe desk/); assert.match(w.message, /Wipe door/);
  assert.equal((await read('households/h1/chores/desk')).lastCompleted, undefined, 'asking ticks nothing');
  const d = await M.completeChoreByName(io(), { profile: 'Alex', name: 'dish' }); assert.equal(d.ok, true, d.message); assert.equal(d.chore, 'Dishes', 'the due one, not "Dishwasher filter"');
  // Undo puts the chore back and removes the entry, as the new Chores' own undo
  await d.undo(); assert.equal((await read('households/h1/choreLog/' + d.id)).deleted, true); assert.equal((await read('households/h1/chores/dishes')).lastCompleted, null);
  assert.equal((await M.completeChoreByName(io(), { profile: 'Alex', name: 'Dishes' })).ok, true, 'due again after the undo');
});
test('voice Undo for add task (review 4): own, partner (with a history entry) and shared tasks are soft-deleted again under the rules', async () => {
  const M = await W();
  for (const [profile, shared] of [['Alex', false], ['Sam', false], ['Alex', true]]) {
    const a = await M.addTask(io(), { profile, title: 'Undo me ' + profile + shared, shared }); assert.equal(a.ok, true, a.error);
    await a.undo(); const t = await read(a.path); assert.equal(t.deleted, true, a.path); assert.equal(t.updatedBy, 'A');
    if (profile === 'Sam') { assert.equal((await read('users/B/changes/' + t.lastChangeId)).op, 'softDelete'); }
  }
});
test('voice "complete task" (review 4): ticks the open task in the new To-Do as the new app does (completedOn, doneBy); unsure -> asks; Undo reopens', async () => {
  const M = await W();
  await M.addTask(io(), { profile: 'Alex', title: 'Water plants' }); await M.addTask(io(), { profile: 'Alex', title: 'Call bank' }); await M.addTask(io(), { profile: 'Alex', title: 'Call dentist' });
  const ask = await M.completeTaskByTitle(io(), { profile: 'Alex', title: 'call' }); assert.equal(ask.error, 'ask');
  const r = await M.completeTaskByTitle(io(), { profile: 'Alex', title: 'water plants' }); assert.equal(r.ok, true, r.message);
  const all = []; await getEnv().withSecurityRulesDisabled(async (c) => { (await c.firestore().collection('users/A/tasks').get()).forEach((d) => all.push(d.data())); });
  const t = all.find((x) => x.title === 'Water plants'); assert.equal(t.done, true); assert.equal(t.completedOn, '2027-01-04'); assert.equal(t.doneBy, 'A');
  assert.equal((await M.completeTaskByTitle(io(), { profile: 'Alex', title: 'nothing like it' })).error, 'no task');
  await r.undo(); const back = []; await getEnv().withSecurityRulesDisabled(async (c) => { (await c.firestore().collection('users/A/tasks').get()).forEach((d) => back.push(d.data())); });
  const u = back.find((x) => x.title === 'Water plants'); assert.equal(u.done, false); assert.equal(u.completedOn, null);
  const p = await M.addTask(io(), { profile: 'Sam', title: 'Partner thing' }); const pr = await M.completeTaskByTitle(io(), { profile: 'Sam', title: 'partner thing' }); assert.equal(pr.ok, true, pr.message);
  assert.equal((await read(p.path)).done, true, 'the partner\'s own task, with its history entry');
});
test('a sticky note made into a task for the partner (review 4): a household task with them as the assignee, as the new To-Do "give"', async () => {
  const M = await W();
  const g = await M.addTask(io(), { profile: 'Alex', title: 'From a note', notes: 'line two', to: 'Sam' }); assert.equal(g.ok, true, g.error);
  const t = await read(g.path); assert.match(g.path, /^households\/h1\/tasks\//); assert.equal(t.owner, null); assert.deepEqual(t.assignees, ['B']); assert.equal(t.givenBy, 'A'); assert.equal(t.notes, 'line two');
  assert.equal((await M.addTask(io(), { profile: 'Alex', title: 'x', to: 'Nobody' })).error, 'unknown person');
});
