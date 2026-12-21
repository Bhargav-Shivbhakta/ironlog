// app/old-writes-core.js on an in-memory database (no rules: those are test/rules/old-writes.test.js on the emulator). Made-up data.
// Covers review 4: voice "complete chore" only ticks a chore due today (exact first, then the one best match, asks when unsure),
// voice Undo for add task / complete chore / complete task, voice "complete task" and the sticky note -> task for the partner.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const W = () => import(pathToFileURL(path.join(__dirname, 'old-writes-core.js')).href);

const TS = { __ts: 1 };
function memDb(store) {
  const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const snap = (p) => ({ id: p.split('/').pop(), exists: store.has(p), data: () => copy(store.get(p)) });
  const put = (p, d, merge) => { const cur = merge ? store.get(p) : null; if (merge && !cur) throw new Error('missing ' + p); store.set(p, copy({ ...(cur || {}), ...d })); };
  const col = (c, where = []) => ({
    where: (k, op, v) => col(c, where.concat([[k, op, v]])),
    get: async () => { const kids = [...store.keys()].filter((k) => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1 && where.every(([f, , v]) => (store.get(k) || {})[f] === v)); return { forEach: (f) => kids.forEach((k) => f(snap(k))) }; },
  });
  return {
    doc: (p) => ({ path: p, get: async () => snap(p) }), collection: (c) => col(c),
    runTransaction: async (fn) => { const ops = []; const tx = { get: async (r) => snap(r.path), set: (r, d) => ops.push([r.path, d, false]), update: (r, d) => ops.push([r.path, d, true]) }; const out = await fn(tx); for (const [p, d, m] of ops) put(p, d, m); return out; },
    batch: () => { const ops = []; return { set: (r, d) => ops.push([r.path, d, false]), update: (r, d) => ops.push([r.path, d, true]), commit: async () => { for (const [p, d, m] of ops) put(p, d, m); } }; },
  };
}
function world() {
  const store = new Map();
  store.set('users/A', { householdId: 'h1' });
  store.set('households/h1/members/A', { displayName: 'Alex' }); store.set('households/h1/members/B', { displayName: 'Sam' });
  const ch = (id, o) => store.set('households/h1/chores/' + id, { owner: null, assignedTo: ['A'], ...o });
  ch('dishes', { name: 'Dishes', freqType: 'daily' });
  ch('filter', { name: 'Dishwasher filter', freqType: 'everyNDays', freqDays: 30, lastCompleted: '2027-01-01' });
  ch('desk', { name: 'Wipe desk', freqType: 'daily' }); ch('door', { name: 'Wipe door', freqType: 'daily' });
  ch('mop', { name: 'Mop', freqType: 'everyNDays', freqDays: 7, lastCompleted: '2027-01-03' });
  let t = 1800000000000;
  const io = { db: memDb(store), uid: 'A', FieldValue: { serverTimestamp: () => TS }, today: () => '2027-01-04', now: () => (t += 7) };
  return { store, io };
}
const tasks = (store, base) => [...store].filter(([k]) => k.startsWith(base + '/tasks/')).map(([k, v]) => ({ path: k, ...v }));

test('complete chore: never a chore not due today; exact first, then the one due best match ("dish" -> Dishes, not Dishwasher filter); unsure -> asks', async () => {
  const M = await W(), { store, io } = world();
  const f = await M.completeChoreByName(io, { profile: 'Alex', name: 'Dishwasher filter' }); assert.equal(f.error, 'not due'); assert.match(f.message, /not due today/);
  assert.equal(store.get('households/h1/chores/filter').lastCompleted, '2027-01-01');
  assert.equal((await M.completeChoreByName(io, { profile: 'Alex', name: 'mop' })).error, 'not due');
  const w = await M.completeChoreByName(io, { profile: 'Alex', name: 'wipe' }); assert.equal(w.error, 'ask'); assert.match(w.message, /"Wipe desk" or "Wipe door"/);
  assert.equal(store.get('households/h1/chores/desk').lastCompleted, undefined, 'asking ticks nothing');
  const d = await M.completeChoreByName(io, { profile: 'Alex', name: 'dish' }); assert.equal(d.ok, true, d.message); assert.equal(d.chore, 'Dishes');
  assert.equal(store.get('households/h1/chores/dishes').lastCompleted, '2027-01-04'); assert.equal(store.get('households/h1/choreLog/' + d.id).via, 'hub-voice');
  assert.equal((await M.completeChoreByName(io, { profile: 'Alex', name: 'Dishes' })).ok, false, 'done today: not due any more');
  await d.undo(); assert.equal(store.get('households/h1/choreLog/' + d.id).deleted, true); assert.equal(store.get('households/h1/chores/dishes').lastCompleted, null);
  assert.equal((await M.completeChoreByName(io, { profile: 'Alex', name: 'Dishes' })).ok, true, 'due again after Undo');
  assert.equal((await M.completeChoreByName(io, { profile: 'Nobody', name: 'Dishes' })).error, 'unknown person');
});
test('a chore named exactly what was said but done already is left alone: no looser match ("Bins") ticks instead', async () => {
  const M = await W(), { store, io } = world();
  store.set('households/h1/chores/bins', { owner: null, name: 'Bins', freqType: 'daily', assignedTo: ['A'] });
  store.set('households/h1/chores/takeout', { owner: null, name: 'Take out bins', freqType: 'daily', assignedTo: ['A'], lastCompleted: '2027-01-04' });
  const r = await M.completeChoreByName(io, { profile: 'Alex', name: 'take out bins' }); assert.equal(r.error, 'not due'); assert.match(r.message, /already done/);
  assert.equal(store.get('households/h1/chores/bins').lastCompleted, undefined);
});
test('add task + Undo: own, partner (history entries for both writes) and shared; Undo soft-deletes', async () => {
  const M = await W(), { store, io } = world();
  for (const [profile, shared, base] of [['Alex', false, 'users/A'], ['Sam', false, 'users/B'], ['Alex', true, 'households/h1']]) {
    const a = await M.addTask(io, { profile, title: 'T ' + profile + shared, shared }); assert.equal(a.ok, true); assert.ok(a.path.startsWith(base + '/tasks/'));
    assert.equal(store.get(a.path).deleted, false); await a.undo(); assert.equal(store.get(a.path).deleted, true);
    if (profile === 'Sam') { const r = store.get(a.path), e = store.get('users/B/changes/' + r.lastChangeId); assert.equal(e.op, 'softDelete'); assert.equal(e.docId, a.id); }
  }
});
test('complete task: the new To-Do\'s open tasks (own and household), ticked as completion() does; unsure -> asks; repeating -> its next one; Undo reopens', async () => {
  const M = await W(), { store, io } = world();
  await M.addTask(io, { profile: 'Alex', title: 'Water plants' }); await M.addTask(io, { profile: 'Alex', title: 'Call bank' }); await M.addTask(io, { profile: 'Alex', title: 'Call dentist', shared: true });
  assert.equal((await M.completeTaskByTitle(io, { profile: 'Alex', title: 'call' })).error, 'ask');
  const r = await M.completeTaskByTitle(io, { profile: 'Alex', title: 'water plants' }); assert.equal(r.ok, true, r.message);
  const t = tasks(store, 'users/A').find((x) => x.title === 'Water plants'); assert.equal(t.done, true); assert.equal(t.completedOn, '2027-01-04'); assert.equal(t.doneBy, 'A');
  await r.undo(); const u = store.get(t.path); assert.equal(u.done, false); assert.equal(u.completedOn, null);
  const s = await M.completeTaskByTitle(io, { profile: 'Alex', title: 'Call dentist' }); assert.equal(s.ok, true); assert.equal(tasks(store, 'households/h1').find((x) => x.title === 'Call dentist').done, true);
  // a repeating task makes its next one, and Undo removes it again
  const rp = await M.addTask(io, { profile: 'Alex', title: 'Bins out', due: '2027-01-04' }); const rec = store.get(rp.path); store.set(rp.path, { ...rec, repeat: { freq: 'weekly', every: 1 } });
  const done = await M.completeTaskByTitle(io, { profile: 'Alex', title: 'Bins out' }); assert.equal(done.ok, true);
  const next = tasks(store, 'users/A').find((x) => x.title === 'Bins out' && !x.done); assert.equal(next.due, '2027-01-11'); assert.equal(next.deleted, false);
  await done.undo(); assert.equal(store.get(next.path).deleted, true); assert.equal(store.get(rp.path).done, false);
});
test('sticky note -> task for the partner: a household task with them as the assignee and the note\'s other lines as notes', async () => {
  const M = await W(), { store, io } = world();
  const g = await M.addTask(io, { profile: 'Alex', title: 'From a note', notes: 'line two', to: 'Sam' }); assert.equal(g.ok, true);
  const t = store.get(g.path); assert.ok(g.path.startsWith('households/h1/tasks/')); assert.equal(t.owner, null); assert.deepEqual(t.assignees, ['B']); assert.equal(t.givenBy, 'A'); assert.equal(t.notes, 'line two');
  assert.equal((await M.addTask(io, { profile: 'Alex', title: 'x', to: 'Nobody' })).error, 'unknown person');
});
