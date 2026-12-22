// app/old-writes-engines.js and the old Hub's link-rule writes (app/old-writes-core.js) on an in-memory database that behaves like the
// compat SDK (no rules: test/rules/old-writes.test.js runs them on the emulator). Made-up data only.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const load = (f) => import(pathToFileURL(path.join(__dirname, f)).href);
const E = () => load('old-writes-engines.js'), C = () => load('old-writes-core.js');
const { memDb, FieldValue } = require('../test/migration/compat-memdb');

const DAY = '2027-01-04';                                                   // a Monday
function world(uid = 'A') {
  const store = new Map(), put = (p, v) => store.set(p, v);
  put('users/A', { householdId: 'h1' }); put('users/B', { householdId: 'h1' });
  put('households/h1/members/A', { displayName: 'Alex' }); put('households/h1/members/B', { displayName: 'Sam' });
  let t = new Date(DAY + 'T12:00:00').getTime();
  const io = { db: memDb(store), uid, FieldValue, today: () => DAY, now: () => (t += 7) };
  const under = (prefix) => [...store].filter(([k]) => k.startsWith(prefix + '/')).map(([k, v]) => ({ path: k, ...v }));
  return { store, io, put, under };
}
const own = (uid) => ({ owner: uid, createdBy: uid, createdAt: 1, updatedBy: uid, updatedAt: 1, deleted: false, v: 1 });

test('voice "log water": a drink on today\'s record of the new Water, as the new app writes it; Undo takes it out', async () => {
  const w = world(), r = await (await E()).logWater(w.io, { profile: 'Alex', ml: 500 });
  assert.equal(r.ok, true, r.message); assert.equal(r.total, 500);
  const d = w.store.get('users/A/water/' + DAY); assert.equal(d.owner, 'A'); assert.equal(d.date, DAY); assert.equal(d.totalMl, 500); assert.equal(d.sips.length, 1); assert.equal(d.sips[0].ml, 500);
  assert.equal(w.under('users/A/changes').length, 0, 'own record: no history entry');
  await r.undo(); assert.equal(w.store.get('users/A/water/' + DAY).totalMl, 0);
  assert.equal([...w.store.keys()].some((k) => /hub-profiles/.test(k)), false, 'the old documents are not written');
});

test('a partner\'s drink (the other profile on the shared old login) carries the edit-history entry the rules ask for', async () => {
  const w = world(), r = await (await E()).logWater(w.io, { profile: 'Sam', ml: 250 });
  assert.equal(r.ok, true, r.message);
  const d = w.store.get('users/B/water/' + DAY); assert.equal(d.owner, 'B'); assert.equal(d.createdBy, 'A'); assert.equal(d.updatedBy, 'A'); assert.ok(d.lastChangeId);
  const c = w.store.get('users/B/changes/' + d.lastChangeId); assert.equal(c.kind, 'water'); assert.equal(c.docId, DAY); assert.equal(c.createdBy, 'A'); assert.equal(c.owner, 'B');
});

test('voice "tick a block": the new Schedule\'s own tick on today\'s block, and its Undo', async () => {
  const w = world();
  w.put('users/A/routines/Monday', { ...own('A'), weekday: 'Monday', set: 'main', variants: null, blocks: [{ id: 'bk1', start: '07:00', end: '08:00', activity: 'Gym' }, { id: 'bk2', start: '09:00', end: '17:00', activity: 'Work' }] });
  const day = await (await E()).scheduleDay(w.io, { profile: 'Alex' });
  assert.deepEqual(day.blocks, [{ id: 'bk1', name: 'Gym' }, { id: 'bk2', name: 'Work' }]);
  const r = await day.set('bk1', true); assert.equal(r.ok, true, r.message);
  const t = w.store.get('users/A/blockDone/' + DAY + '_bk1'); assert.equal(t.done, true); assert.equal(t.blockId, 'bk1'); assert.equal(t.date, DAY); assert.equal(t.owner, 'A'); assert.equal(t.source, 'manual');
  await r.undo(); assert.equal(w.store.get('users/A/blockDone/' + DAY + '_bk1').done, false);
  assert.equal([...w.store.keys()].some((k) => /templateLog/.test(k)), false);
});

test('voice "tick a pledge": the new Pledge\'s own tick; a second time changes nothing; a partner is told why not', async () => {
  const w = world();
  w.put('users/A/pledges/pl1', { ...own('A'), title: 'Read a page', kind: 'own', start: '2027-01-01', length: 30, days: [0, 1, 2, 3, 4, 5, 6], log: {} });
  const l = await (await E()).pledgeList(w.io, { profile: 'Alex' });
  assert.deepEqual(l.pledges.map((p) => p.title), ['Read a page']);
  const r = await l.tick('pl1'); assert.equal(r.ok, true, r.message); assert.equal(w.store.get('users/A/pledges/pl1').log[DAY], 1);
  assert.equal((await l.tick('pl1')).same, true); assert.equal(w.store.get('users/A/pledges/pl1').log[DAY], 1, 'ticking twice never unticks');
  await r.undo(); assert.equal((w.store.get('users/A/pledges/pl1').log || {})[DAY], undefined);
  const p = await (await E()).pledgeList(w.io, { profile: 'Sam' }); assert.match(p.error, /private/); assert.equal(p.pledges.length, 0);
});

test('voice food commands: a quick entry in the new Diet\'s diary and Undo; a planned meal ticked by its slot', async () => {
  const w = world(), D = await E();
  const a = await D.diet(w.io, { profile: 'Alex', kind: 'add', o: { name: 'Toast', kcal: '200', protein: '6' } });
  assert.equal(a.ok, true, a.message);
  const rows = () => w.under('users/A/diary').filter((x) => !x.deleted);
  assert.equal(rows().length, 1); assert.equal(rows()[0].name, 'Toast'); assert.equal(rows()[0].nutrition.calories, 200); assert.equal(rows()[0].status, 'eaten');
  await a.undo(); assert.equal(rows().length, 0);
  const none = await D.diet(w.io, { profile: 'Alex', kind: 'ate', o: { name: 'lunch' } }); assert.equal(none.ok, false); assert.match(none.message, /planned lunch/);
});

test('voice "did my morning routine": the new Skin\'s own ticks on today\'s due steps, and Undo', async () => {
  const w = world(), D = await E();
  const step = (id, name) => ({ id, name, kind: 'step', seconds: 30, amount: '', how: '', product: '', freq: { t: 'daily' } });
  w.put('users/A/skinPlan/plan', { ...own('A'), json: JSON.stringify({ v: 1, start: '2027-01-01', templateStart: '2027-01-01', goal: null, phases: [], routines: [{ id: 'am', name: 'Morning', slot: 'am', time: '07:00', order: 0, steps: [step('am-rinse', 'Rinse'), step('am-cream', 'Cream')] }] }) });
  const r = await D.skin(w.io, { profile: 'Alex', word: 'morning' });
  assert.equal(r.ok, true, r.message);
  const d = () => w.store.get('users/A/skinDone/' + DAY);
  assert.ok(Object.keys(d().steps).length > 0);
  await r.undo(); assert.equal(Object.keys(d().steps).length, 0);
});

test('the old Hub\'s ticks by id: a copied task and a copied chore are completed in the new apps', async () => {
  const w = world(), M = await C();
  w.put('users/A/tasks/t1', { ...own('A'), title: 'Post the form', done: false });
  w.put('households/h1/chores/dishes', { ...own(null), name: 'Dishes', freqType: 'daily', assignedTo: ['A'] });
  const t = await M.completeTaskByTitle(w.io, { profile: 'Alex', id: 't1' }); assert.equal(t.ok, true, t.message);
  assert.equal(w.store.get('users/A/tasks/t1').done, true); assert.equal(w.store.get('users/A/tasks/t1').completedOn, DAY);
  assert.equal((await M.completeTaskByTitle(w.io, { profile: 'Alex', id: 'gone' })).ok, false);
  const c = await M.completeChoreByName(w.io, { profile: 'Alex', id: 'dishes' }); assert.equal(c.ok, true, c.message);
  assert.equal(w.store.get('households/h1/chores/dishes').lastCompleted, DAY);
  assert.equal((await M.completeChoreByName(w.io, { profile: 'Alex', id: 'dishes' })).ok, false, 'not ticked twice');
});

test('automatic tasks: created once under the key\'s own id, completed when the rule says so, never doubled', async () => {
  const w = world(), M = await C(), spec = { id: 'task-auto-k1', key: 'gift:r1:2027', src: 'birthday', shared: true, title: 'Buy a gift', due: '2027-01-09', tags: ['gift'], notes: 'made up' };
  assert.equal((await M.linkTasks(w.io, { profile: 'Alex', specs: [spec] })).changed, 1);
  const t = () => w.store.get('households/h1/tasks/task-auto-k1');
  assert.equal(t().owner, null); assert.equal(t().title, 'Buy a gift'); assert.equal(t().auto.key, 'gift:r1:2027'); assert.equal(t().done, false);
  assert.equal((await M.linkTasks(w.io, { profile: 'Alex', specs: [spec] })).changed, 0);
  assert.equal((await M.linkTasks(w.io, { profile: 'Alex', specs: [{ ...spec, complete: true }] })).changed, 1); assert.equal(t().done, true); assert.equal(t().completedOn, DAY);
});

test('a Grocery trip the old Hub logs: the same expense in the new Budget, once', async () => {
  const w = world(), M = await C(), txn = { id: 'id-auto-1', amount: 42, type: 'expense', categoryId: 'c1', who: 'Alex', date: DAY, note: 'Trip', createdAt: 5, splitMethod: 'half', owedAmount: 21, settled: false, auto: 'trip' };
  await M.logExpense(w.io, { profile: 'Alex', txn, shared: true }); await M.logExpense(w.io, { profile: 'Alex', txn, shared: true });
  const all = w.under('households/h1/transactions'); assert.equal(all.length, 1);
  assert.equal(all[0].amount, 42); assert.equal(all[0].who, 'A'); assert.equal(all[0].madeAt, 5); assert.equal(all[0].owner, null); assert.equal(all[0].createdAt, '<ts>');
});

test('events added, edited and removed in the old Calendar widget reach the new records (own, shared, partner\'s)', async () => {
  const w = world(), M = await C(), ev = { id: 'meet-1', kind: 'event', title: 'Dentist', date: DAY, time: '15:00', shared: false };
  await M.mirrorEvents(w.io, [{ profile: 'Alex', before: [], after: [ev] }]);
  assert.equal(w.store.get('users/A/events/meet-1').title, 'Dentist'); assert.equal(w.store.get('users/A/events/meet-1').owner, 'A');
  await M.mirrorEvents(w.io, [{ profile: 'Alex', before: [ev], after: [{ ...ev, time: '16:00' }] }]); assert.equal(w.store.get('users/A/events/meet-1').time, '16:00');
  await M.mirrorEvents(w.io, [{ profile: 'Alex', before: [ev], after: [] }]); assert.equal(w.store.get('users/A/events/meet-1').deleted, true);
  const both = { id: 'meet-2', kind: 'event', title: 'Dinner', date: DAY, shared: true };
  await M.mirrorEvents(w.io, [{ profile: 'Alex', before: [], after: [both] }]); await M.mirrorEvents(w.io, [{ profile: 'Sam', before: [], after: [{ ...both, mirrored: true, ownerProfile: 'Alex' }] }]);
  const h = w.under('households/h1/events'); assert.equal(h.length, 1); assert.deepEqual(h[0].attendees, ['A', 'B']); assert.equal(h[0].owner, null); assert.equal(h[0].mirrored, undefined);
  await M.mirrorEvents(w.io, [{ profile: 'Sam', before: [], after: [{ id: 'meet-3', kind: 'event', title: 'Run', date: DAY, shared: false }] }]);
  const s = w.store.get('users/B/events/meet-3'); assert.equal(s.createdBy, 'A'); assert.ok(w.store.get('users/B/changes/' + s.lastChangeId));
});
