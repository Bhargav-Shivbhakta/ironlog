import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from './bus.js';

const mk = (o = {}) => createBus({ now: () => 1000, session: () => 'u1', strict: false, ...o });

test('emit builds the full envelope and delivers asynchronously', async () => {
  const bus = mk(); const seen = [];
  bus.on('task.done', (e) => seen.push(e));
  const env = bus.emit('task.done', { ref: { kind: 'tasks', id: 't1' } }, { ref: { kind: 'tasks', id: 't1', owner: 'u1' } });
  assert.equal(seen.length, 0, 'emit returns before handlers run');
  await bus.idle();
  const e = seen[0];
  assert.equal(e.type, 'task.done'); assert.equal(e.at, 1000); assert.equal(e.by, 'u1');
  assert.equal(e.owner, null); assert.equal(e.source, 'local'); assert.deepEqual(e.cause, []);
  assert.equal(e.v, 1); assert.equal(e.id, env.id); assert.equal(e.actionId, null);
});

test('FIFO: an event emitted inside a handler waits for all handlers of the current event', async () => {
  const bus = mk(); const log = [];
  bus.on('task.done', () => { log.push('a1'); bus.emit('task.reopened', { ref: {} }); log.push('a2'); });
  bus.on('task.done', () => log.push('b'));
  bus.on('task.reopened', () => log.push('c'));
  bus.emit('task.done', { ref: {} }); await bus.idle();
  assert.deepEqual(log, ['a1', 'a2', 'b', 'c']);
});

test('handlers run in manifest (layer) order, not registration order', async () => {
  const bus = mk(); const log = [];
  bus.on('task.done', () => log.push('layer3'), { order: 3 });
  bus.on('task.done', () => log.push('layer1'), { order: 1 });
  bus.on('task.done', () => log.push('layer2'), { order: 2 });
  bus.emit('task.done', { ref: {} }); await bus.idle();
  assert.deepEqual(log, ['layer1', 'layer2', 'layer3']);
});

test('a failing handler is reported and does not stop the others', async () => {
  const reports = []; const bus = mk({ telemetry: (r) => reports.push(r) }); const log = [];
  bus.on('task.done', () => { throw new Error('boom'); });
  bus.on('task.done', async () => { throw new Error('async boom'); });
  bus.on('task.done', () => log.push('ok'));
  bus.emit('task.done', { ref: {} }); await bus.idle(); await new Promise((r) => setImmediate(r));
  assert.deepEqual(log, ['ok']);
  assert.equal(reports.filter((r) => r.kind === 'handlerError').length, 2);
});

test('once and off', async () => {
  const bus = mk(); let n = 0, m = 0;
  bus.once('task.done', () => n++);
  const tok = bus.on('task.done', () => m++);
  bus.emit('task.done', { ref: {} }); await bus.idle();
  bus.off(tok);
  bus.emit('task.done', { ref: {} }); await bus.idle();
  assert.equal(n, 1); assert.equal(m, 1);
});

test('sticky events replay once, with the current value, to late listeners', async () => {
  const bus = mk(); const seen = [];
  bus.emit('session.changed', { uid: 'a' }); bus.emit('session.changed', { uid: 'b' }); await bus.idle();
  bus.on('session.changed', (e) => seen.push([e.data.uid, e.source]));
  await bus.idle();
  assert.deepEqual(seen, [['b', 'replay']]);
  bus.emit('task.done', { ref: {} }); await bus.idle();
  const late = []; bus.on('task.done', (e) => late.push(e)); await bus.idle();
  assert.equal(late.length, 0, 'non-sticky events are never replayed');
});

test('lazy listeners: loader runs on first event with no loaded listener, once', async () => {
  const bus = mk(); const got = []; let loads = 0;
  bus.declareLazy('workout.finished', async () => { loads++; bus.on('workout.finished', (e) => got.push(e.data.date)); });
  bus.emit('workout.finished', { date: 'd1', durationSec: 5 });
  bus.emit('workout.finished', { date: 'd2', durationSec: 5 }); await bus.idle();
  assert.deepEqual(got, ['d1', 'd2']); assert.equal(loads, 1);
});

test('lazy loader is not called when nothing is declared; events with no listener cost nothing', async () => {
  const bus = mk(); bus.emit('workout.finished', { date: 'd', durationSec: 1 }); await bus.idle();
});

test('loop guard: a handler may not emit the type it is handling', async () => {
  const loops = []; const bus = mk(); bus.on('bus.loop', (e) => loops.push(e.data));
  bus.on('task.done', () => bus.emit('task.done', { ref: {} }));
  bus.emit('task.done', { ref: {} }); await bus.idle();
  assert.equal(loops.length, 1); assert.equal(loops[0].type, 'task.done');
});

test('loop guard: cause chain containing own type and ref is refused', async () => {
  const loops = []; const bus = mk(); const seen = [];
  bus.on('bus.loop', (e) => loops.push(e.data));
  bus.on('task.done', (e) => bus.emit('task.reopened', { ref: e.data.ref }, { ref: e.ref }));
  bus.on('task.reopened', (e) => bus.emit('task.done', { ref: e.data.ref }, { ref: e.ref }));
  bus.on('task.done', (e) => seen.push(e.id));
  const ref = { kind: 'tasks', id: 't1', owner: 'u1' };
  bus.emit('task.done', { ref }, { ref }); await bus.idle();
  assert.equal(loops.length, 1, 'ping-pong stopped after one round');
  assert.deepEqual(loops[0].chain.length, 2);
});

test('loop guard: chain longer than 8 is refused', async () => {
  const loops = []; const bus = mk(); bus.on('bus.loop', (e) => loops.push(e.data));
  const cause = Array.from({ length: 9 }, (_, i) => 'x' + i);
  bus.emit('task.done', { ref: {} }, { cause }); await bus.idle();
  assert.equal(loops.length, 1);
});

test('contract (strict): unknown type, unknown field, oversize payload are refused', () => {
  const bus = createBus({ now: () => 1, session: () => 'u' });
  assert.throws(() => bus.emit('nonsense.happened', {}), /unknown event/);
  assert.throws(() => bus.emit('task.done', { ref: {}, extra: 1 }), /field/);
  assert.throws(() => bus.emit('task.done', { ref: 'x'.repeat(2000) }), /1 KB/);
  assert.throws(() => bus.emit('tx.added', { scope: 'h', amount: 5 }), /field/);
  assert.throws(() => bus.emit('task.done', {}), /missing/);
});

test('contract: <kind>.changed is generic and carries refs and source', async () => {
  const bus = createBus({ now: () => 1, session: () => 'u' }); const got = [];
  bus.on('workouts.changed', (e) => got.push(e.data));
  bus.emit('workouts.changed', { refs: [{ kind: 'workouts', id: 'w' }], source: 'remote' }, { source: 'remote' });
  await bus.idle(); assert.equal(got[0].source, 'remote');
});

test('source and actionId propagate; actionId inherited inside handlers', async () => {
  const bus = mk(); const seen = [];
  bus.on('task.done', () => bus.emit('task.added', { ref: {} }));
  bus.on('task.added', (e) => seen.push(e));
  bus.emit('task.done', { ref: {} }, { actionId: 'act1', source: 'remote' }); await bus.idle();
  assert.equal(seen[0].actionId, 'act1'); assert.equal(seen[0].cause.length, 1);
});

test('round 3 events: the six catalogue entries accept their payloads and refuse stray fields', async () => {
  const { check, CATALOGUE } = await import('./catalogue.js');
  for (const t of ['invite.changed', 'occasions.changed', 'focus.requested', 'notes.changed', 'lists.reset', 'day.shapeChanged']) assert.ok(CATALOGUE.has(t), t);
  assert.equal(check('invite.changed', { ref: 'e1' }), null);
  assert.equal(check('occasions.changed', { id: 'o1' }), null);
  assert.equal(check('occasions.changed', { refs: [], source: 'local' }), null, 'the generic kind event keeps working');
  assert.equal(check('focus.requested', { title: 'Write', minutes: 25, from: 'calendar' }), null);
  assert.equal(check('focus.requested', {}), null, 'every field is optional');
  assert.match(check('focus.requested', { text: 'x' }), /not in the contract/);
  assert.equal(check('notes.changed', { refs: [], source: 'remote' }), null);
  assert.equal(check('lists.reset', { ref: 'l1', count: 4 }), null);
  assert.equal(check('lists.reset', { ref: 'l1' }), null);
  assert.match(check('lists.reset', { count: 4 }), /missing field "ref"/);
  assert.equal(check('day.shapeChanged', { date: '2026-12-17', wake: '06:30', sleep: '23:00' }), null);
  assert.match(check('day.shapeChanged', { date: '2026-12-17', wake: '06:30' }), /missing field "sleep"/);
});

test('Clock events: alarm.snoozed, focus.started, cook.step, trip.changed, day.offChanged', async () => {
  const { check } = await import('./catalogue.js');
  assert.equal(check('alarm.snoozed', { id: 'a1', minutes: 9 }), null); assert.match(check('alarm.snoozed', { id: 'a1' }), /missing field "minutes"/);
  assert.equal(check('focus.started', { source: 'clock' }), null); assert.equal(check('focus.started', {}), null);
  assert.equal(check('cook.step', { text: 'Simmer 10 min', recipeId: 'r1' }), null); assert.match(check('cook.step', { recipeId: 'r1' }), /missing field "text"/);
  assert.equal(check('trip.changed', {}), null); assert.equal(check('day.offChanged', { date: '2026-12-18' }), null); assert.equal(check('day.offChanged', {}), null);
});

test('Skin events: skin.planChanged and skin.nightSaved', async () => {
  const { check } = await import('./catalogue.js'); assert.equal(check('skin.planChanged', {}), null); assert.equal(check('skin.nightSaved', { date: '2026-12-17' }), null); assert.match(check('skin.nightSaved', {}), /missing field "date"/);
});

test('Pledge events: pledge.failed, pledge.claimed, pledge.restDay', async () => {
  const { check } = await import('./catalogue.js');
  assert.equal(check('pledge.failed', { pledgeId: 'p1', date: '2026-12-17' }), null); assert.match(check('pledge.failed', { pledgeId: 'p1' }), /missing field "date"/);
  assert.equal(check('pledge.claimed', { pledgeId: 'p1' }), null); assert.equal(check('pledge.restDay', { pledgeId: 'p1', date: '2026-12-17' }), null); assert.match(check('pledge.restDay', { date: 'x' }), /missing field "pledgeId"/);
});
