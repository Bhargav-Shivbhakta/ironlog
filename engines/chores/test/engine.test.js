// The Chores engine on the real store (in-memory backend) and bus: records, events, undo, two phones at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, settle, chore, seed } from './helpers.js';

const ids = (a) => a.map((x) => x.id).sort();

test('done: one chore record updated, one log record with a fixed id, chore.done emitted; undo puts everything back', async () => {
  const { chores, server, events, bus, store } = setup();
  await seed(store, [['mop', chore('Mop', { freqType: 'everyNDays', freqDays: 7, lastCompleted: '2026-12-01' })]]);
  const r = await chores.done('mop', { note: 'tidy', took: 20 }); await settle(); await bus.idle();
  assert.equal(r.ok, true);
  assert.equal(server.read('households/h1/chores/mop').lastCompleted, '2026-12-14');
  const log = server.read('households/h1/choreLog/mop_2026-12-14');
  assert.deepEqual([log.by, log.notes, log.took, log.points, log.recordedBy, log.at], ['alex', 'tidy', 20, 10, 'alex', '09:40']);
  assert.deepEqual(events.find((e) => e[0] === 'chore.done')[1], { choreId: 'mop', date: '2026-12-14' });
  assert.equal((await chores.done('mop')).error, 'already');
  const u = await chores.undo('mop_2026-12-14'); await settle(); await bus.idle();
  assert.equal(u.ok, true); assert.equal(server.read('households/h1/chores/mop').lastCompleted, '2026-12-01');
  assert.equal((await store.query('choreLog', [])).length, 0, 'the log record is soft deleted');
  assert.ok(events.some((e) => e[0] === 'chore.undone'));
});
test('done for yesterday, a duplicate asks first, "earlier" has no clock time', async () => {
  const { chores, server, store } = setup();
  await seed(store, [['a', chore('A')]]);
  const y = await chores.done('a', { when: 'yesterday' }); assert.equal(y.entry.date, '2026-12-13');
  const dup = await chores.done('a', { when: 'yesterday' }); assert.equal(dup.confirm, 'duplicate');
  const dup2 = await chores.done('a', { when: 'yesterday', confirmDuplicate: true }); assert.equal(dup2.ok, true);
  assert.ok(server.read('households/h1/choreLog/a_2026-12-13_2'));
  const e = await chores.done('a', { when: 'earlier' }); assert.equal(e.entry.at, null);
});
test('rotation: done passes the turn; fair rotation starts only when both agree, then the turn goes to the lighter person', async () => {
  const { createMemoryServer } = await import('../../../data/store/memory-backend.js');
  const server = createMemoryServer({ clock: () => 1000 }), A = setup({ uid: 'alex', server }), B = setup({ uid: 'sam', server });
  await seed(A.store, [['r', chore('R', { rotationEnabled: true, rotationMembers: ['alex', 'sam'], rotationIndex: 0, assignedTo: ['alex'] })], ['big', chore('Big', { estimatedMinutes: 60, effort: 3, assignedTo: ['alex'] })], ['small', chore('Small', { estimatedMinutes: 5, assignedTo: ['sam'] })]]);
  await A.chores.done('r'); assert.deepEqual((await A.chores.chore('r')).assignedTo, ['sam'], 'plain turns: alternate');
  await A.chores.undo('r_2026-12-14');
  await A.chores.done('big'); await B.chores.done('small', { who: 'sam' });          // alex has carried far more
  assert.equal((await A.chores.rotation.accept()).error, 'no-proposal', 'nothing to accept yet');
  await A.chores.rotation.propose();
  assert.deepEqual([(await A.chores.rotation.get()).mode, (await A.chores.rotation.accept()).started], ['turns', false], 'the proposer alone does not start it');
  assert.equal((await B.chores.rotation.get()).proposedBy, 'alex', 'the partner sees the proposal');
  assert.equal((await B.chores.rotation.accept()).started, true);
  assert.equal((await A.chores.rotation.get()).mode, 'fair');
  assert.equal((await A.chores.automations.modes())['AUT-054'], 'do'); assert.deepEqual(await A.chores.automations.setMode('AUT-054', 'off'), { error: 'agreement' });
  await A.chores.done('r', { who: 'alex' }); assert.deepEqual((await A.chores.chore('r')).assignedTo, ['sam'], 'alex did a lot more, so sam has the next turn');
  await A.chores.undo('r_2026-12-14'); assert.deepEqual((await A.chores.chore('r')).assignedTo, ['alex'], 'undo gives the turn back');
  await B.chores.rotation.backToTurns(); assert.equal((await A.chores.rotation.get()).mode, 'turns', 'either person can go back at once');
  assert.equal((await A.chores.automations.modes())['AUT-054'], 'off');
  await B.chores.rotation.propose(); await B.chores.rotation.decline(); assert.equal((await A.chores.rotation.get()).proposedBy, null);
});
test('two phones accept the proposal at the same moment: it still starts', async () => {
  const { createMemoryServer } = await import('../../../data/store/memory-backend.js');
  const server = createMemoryServer({ clock: () => 1000 }), A = setup({ uid: 'alex', server }), B = setup({ uid: 'sam', server });
  await A.chores.rotation.propose(); await Promise.all([A.chores.rotation.accept(), B.chores.rotation.accept()]);
  assert.equal((await A.chores.rotation.get()).mode, 'fair'); assert.equal((await B.chores.rotation.get()).mode, 'fair');
});
test('every event the engine sends is in the bus catalogue (the ones it is not yet are listed in the README)', async () => {
  const { check } = await import('../../../core/bus/catalogue.js'), { chores, store, events, bus } = setup();
  await seed(store, [['a', chore('A')], ['b', chore('B')]]);
  await chores.done('a'); await chores.undo('a_2026-12-14'); await chores.later('b', { days: 2 }); await chores.cantDo('b', { reason: 'Passing to someone else', assignee: 'sam' }); await settle(); await bus.idle();
  const types = new Set(events.map((e) => e[0])); for (const t of ['chore.done', 'chore.undone', 'chore.snoozed', 'chore.passed']) assert.ok(types.has(t), t);
  for (const [t, data] of events) assert.equal(check(t, data), null, t);
});
test('later, bring back, can\'t do it (pass, unavailable), take over, decline, skip', async () => {
  const { chores, store, events, bus } = setup();
  await seed(store, [['a', chore('A')], ['b', chore('B', { freqType: 'everyNDays', freqDays: 5, lastCompleted: '2026-12-10' })], ['c', chore('C')]]);
  const l = await chores.later('a', { days: 3 }); assert.equal(l.chore.snoozedUntil, '2026-12-17');
  assert.equal((await chores.later('a', { date: '2026-12-14' })).error, 'past');
  assert.equal((await chores.later('a', { date: '2026-12-20' })).chore.snoozedUntil, '2026-12-20');
  await chores.back('a'); assert.equal((await chores.chore('a')).snoozedUntil, null);
  assert.equal((await chores.cantDo('a', { reason: 'Passing to someone else' })).error, 'who');
  const p = await chores.cantDo('a', { reason: 'Passing to someone else', assignee: 'sam' });
  assert.deepEqual([p.chore.assignedTo, p.chore.passedBy.by], [['sam'], 'alex']); assert.equal(p.event.kind, 'reassigned');
  assert.equal((await store.query('choreLog', [])).filter((h) => h.kind).length, 1, 'the pass is a note in the log, not a completion');
  await chores.decline('a'); assert.deepEqual((await chores.chore('a')).assignedTo, ['alex']);
  const u = await chores.cantDo('c', { reason: 'Unavailable today' }); assert.equal(u.chore.snoozedUntil, '2026-12-15');
  await chores.take('b', 'sam'); assert.deepEqual((await chores.chore('b')).assignedTo, ['sam']);
  const s = await chores.skip('b'); assert.equal(s.chore.snoozedUntil, '2026-12-19', 'back at its next regular turn');
  await settle(); await bus.idle(); assert.ok(events.some((e) => e[0] === 'chore.passed') && events.some((e) => e[0] === 'chore.snoozed'));
});
test('add checks the same things the live form does; edit, delete, restore, link', async () => {
  const { chores, server } = setup();
  assert.equal((await chores.add({ name: '', assigned: ['alex'], freqType: 'daily' })).error, 'name');
  const a = await chores.add({ name: 'Water plants', assigned: ['alex'], freqType: 'everyNDays', n: 4, estimatedMinutes: 5 }); assert.equal(a.ok, true);
  assert.equal((await chores.add({ name: 'water plants', assigned: ['sam'], freqType: 'daily' })).error, 'name', 'same name twice');
  assert.equal((await chores.chore(a.id)).freqDays, 4);
  assert.equal((await chores.edit(a.id, { notes: 'weekly' })).ok, true);
  await chores.link(a.id, 'alex', 's1'); assert.deepEqual((await chores.chore(a.id)).links, [{ profile: 'alex', scheduleChoreId: 's1' }]);
  await chores.link(a.id, 'alex', 's1', false); assert.deepEqual((await chores.chore(a.id)).links, []);
  await chores.remove(a.id); assert.equal(await chores.chore(a.id), null); await chores.restore(a.id); assert.ok(await chores.chore(a.id));
  assert.equal(server.read('households/h1/chores/' + a.id).name, 'Water plants');
});
test('two phones tick, move and pass the same chore at once: the same end state, one completion', async () => {
  const server = (await import('../../../data/store/memory-backend.js')).createMemoryServer({ clock: () => 1000 });
  const A = setup({ uid: 'alex', server }), B = setup({ uid: 'sam', server });
  await seed(A.store, [['x', chore('X', { assignedTo: ['alex', 'sam'] })], ['y', chore('Y')]]);
  for (let i = 0; i < 50; i++) {
    const day = '2026-11-' + String(1 + (i % 27)).padStart(2, '0'); A.state.today = B.state.today = day;
    await Promise.all([A.chores.done('x', { who: 'alex' }), B.chores.done('x', { who: 'sam' })]);
    const logs = (await A.store.query('choreLog', [['date', '==', day]])).filter((h) => h.choreId === 'x');
    assert.equal(logs.length, 1, 'one completion for ' + day);
    await Promise.all([A.chores.later('y', { days: 2 }), B.chores.later('y', { days: 2 })]);
    assert.deepEqual(await A.chores.chore('y').then((c) => c.snoozedUntil), await B.chores.chore('y').then((c) => c.snoozedUntil));
    await A.chores.undo('x_' + day); await A.chores.back('y');
  }
  assert.deepEqual((await A.store.query('chores', [])).map((c) => [c.id, c.lastCompleted]), (await B.store.query('chores', [])).map((c) => [c.id, c.lastCompleted]));
});
test('board: your due list, the partner\'s, done today, moved, counts, week numbers, the plan for N minutes', async () => {
  const { chores, store } = setup();
  await seed(store, [['a', chore('A', { estimatedMinutes: 15, lastCompleted: '2026-12-10' })], ['b', chore('B', { assignedTo: ['sam'], estimatedMinutes: 5 })], ['c', chore('C', { assignedTo: ['alex'], estimatedMinutes: 30 })], ['m', chore('M', { snoozedUntil: '2026-12-16' })]]);
  await chores.done('c');
  const b = await chores.board('alex', { fit: 15 });
  assert.deepEqual(b.mine.map((r) => r.id), ['a']); assert.deepEqual(b.others.map((r) => r.id), ['b']); assert.deepEqual(b.done.map((h) => h.choreId), ['c']); assert.deepEqual(b.moved.map((r) => r.id), ['m']);
  assert.deepEqual(b.counts, { late: 1, today: 0, done: 1, left: 1 }); assert.equal(b.week.alex, 1); assert.deepEqual(b.plan.rows.map((r) => r.id), ['a']);
  assert.equal(b.mine[0].daysLate, 3); assert.equal(b.mine[0].pill.text, '3 days late');
});
