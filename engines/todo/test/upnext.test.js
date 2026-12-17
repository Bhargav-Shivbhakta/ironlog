// Up next: order, in-place actions with Undo, a source that fails shows its last list marked "may be out of date", no reads of its own, tomorrow after 18:00.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUpNext, label, why } from '../upnext.js';
import { taskSource, portSource } from '../sources.js';
import { createBus } from '../../../core/bus/bus.js';
import { device } from './helpers.js';

const mk = (o = {}) => {
  let now = o.now ?? 600, today = '2026-12-14'; const calls = { items: 0, acts: [], undone: 0, later: [] };
  let fail = false; const bus = createBus({ strict: false });
  const diet = portSource('diet', { items: async ({ day }) => { calls.items++; if (fail) throw new Error('offline'); return day === today ? [{ ref: 'm1', title: 'Lunch', min: 750, act: 'ate' }, { ref: 'm0', title: 'Breakfast', min: 480, act: 'ate', done: true }] : [{ ref: 'm9', title: 'Breakfast', min: 480, act: 'ate' }]; },
    act: async (x) => { calls.acts.push(x.ref); return { ok: true, undo: async () => { calls.undone++; } }; }, later: async (x, to) => { calls.later.push([x.ref, to]); return { ok: true }; } });
  const water = portSource('water', { items: async () => [{ ref: 'w', title: 'Water', min: null, act: 'drank' }], act: async () => ({ ok: false, message: 'Offline' }) });
  const u = createUpNext({ sources: { diet, water }, today: () => today, nowMin: () => now, bus, enabled: () => o.enabled || null });
  return { u, calls, set: { fail: (b) => { fail = b; }, now: (n) => { now = n; } }, bus };
};
test('sorted by time, untimed last, done items hidden', async () => {
  const { u } = mk(); const l = await u.list(); assert.deepEqual(l.items.map((x) => x.title), ['Lunch', 'Water']); assert.equal(label(l.items[0]), '12:30'); assert.match(why(l.items[1]), /Planned in Water/);
});
test('act in place with one Undo; a failed action says why and changes nothing', async () => {
  const { u, calls } = mk(); const r = await u.act('diet:m1'); assert.equal(r.msg, 'Eaten: Lunch'); await r.undo(); assert.equal(calls.undone, 1);
  const bad = await u.act('water:w'); assert.equal(bad.ok, false); assert.equal(bad.message, 'Offline'); assert.equal(await u.act('nope'), null);
});
test('later: 30 minutes, tomorrow; a source that cannot move says so', async () => {
  const { u, calls } = mk(); const r = await u.later('diet:m1', '30'); assert.equal(r.to.time, '12:30'.replace('12:30', '13:00')); assert.equal(calls.later[0][1].date, '2026-12-14');
  const t = await u.later('diet:m1', 'tom'); assert.equal(t.to.date, '2026-12-15'); assert.equal((await u.later('water:w', '30')).ok, false);
});
test('a source that fails: the last list is kept and marked, never an empty one', async () => {
  const { u, set, bus } = mk(); await u.list(); set.fail(true); u.refresh(); const l = await u.list(); assert.deepEqual(l.stale, ['diet']); assert.ok(l.items.some((x) => x.title === 'Lunch'));
  set.fail(false); bus.emit('meal.logged', {}); await bus.idle(); assert.deepEqual((await u.list()).stale, []);
});
test('adds no reads: one call per source per day until something changes', async () => {
  const { u, calls, bus } = mk(); await u.view(); await u.view(); await u.view(); const n = calls.items; assert.equal(n, 2); bus.emit('water.logged', {}); await bus.idle(); await u.view(); assert.equal(calls.items, 4);
});
test('after 18:00 tomorrow is shown; sources can be switched off', async () => {
  const { u, set } = mk(); assert.equal((await u.view()).showTomorrow, false); set.now(19 * 60); const v = await u.view(); assert.equal(v.showTomorrow, true); assert.equal(v.tomorrow[0].title, 'Breakfast');
  assert.deepEqual((await mk({ enabled: { water: false } }).u.list()).items.map((x) => x.app), ['diet']);
});
test('own tasks: tick in place, blocked task cannot be ticked, given-to-me shows who', async () => {
  const { todo } = await device(); await todo.add('Pick up parcel today 3pm'); await todo.add('Pack bags today'); const [a, b] = todo.tasks(); await todo.link(b.id, a.id);
  const u = createUpNext({ sources: { todo: taskSource(todo, { me: 'alex', nameOf: (i) => i }) }, today: () => '2026-12-14', nowMin: () => 600 });
  const l = await u.list(); const pack = l.items.find((x) => x.title === 'Pack bags'); assert.equal(pack.act, null);
  const r = await u.act('todo:' + a.id); assert.equal(r.msg, 'Done: Pick up parcel'); assert.equal(todo.byId(a.id).done, true); await r.undo(); assert.equal(todo.byId(a.id).done, false);
});
