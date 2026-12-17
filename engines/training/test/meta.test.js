// The plan-settings tools on the real store (start override, targets, hidden exercises, warm-ups, units, order) and the Progress numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createTraining } from '../engine.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
function setup(today = '2026-06-15') {
  const server = createMemoryServer({ clock: () => 1000 }), bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 1000 });
  let n = 0; const store = createStore({ backend, bus, ids: () => `r${++n}` }); store.plug({ session: () => ({ uid: 'ann', hid: 'h' }) });
  const events = []; bus.on('training.planChanged', (e) => events.push(e.type));
  return { t: createTraining({ store, bus, today: () => today, now: () => 1000, kv: memoryKv(), profileId: 'me', startWeight: 80 }), events, bus };
}

test('start override: saved, read back, null when never set', async () => {
  const { t, events, bus } = setup();
  assert.equal(await t.startOverride.get(), null);
  await t.startOverride.save('2026-07-01'); assert.equal(await t.startOverride.get(), '2026-07-01');
  await bus.idle(); assert.equal(events.length, 1);
  const s = t.startOverride.shift({ program: { startDate: '2026-01-05', endDate: '2026-06-28' } }, '2026-01-12', { name: 'A' });
  assert.deepEqual([s.startDate, s.endDate], ['2026-01-12', '2026-07-05']);
});
test('targets: an edit is saved only above zero, read back, per-phase on a fixed plan, rows and rings', async () => {
  const { t } = setup(), defs = [{ label: 'Steps', val: '8,000' }, { label: 'Lifting', val: '4/wk' }, { label: 'Skin', val: 'routine' }];
  assert.equal(await t.targets.save('Steps', 0), false); assert.equal(await t.targets.save('Steps', NaN), false); assert.deepEqual(await t.targets.override(), {});
  assert.equal(await t.targets.save('Steps', 10000, { fixedPlan: true, phaseN: 2 }), true);
  assert.deepEqual(await t.targets.override(), { Steps: 10000, __ph_Steps: 2 });
  await t.saveWorkout({ date: '2026-06-14', day: 'Monday', exercises: [{ id: 'sq', name: 'Squat', sets: [{ weight: 100, reps: 5 }] }] });
  await t.saveCheckin('2026-06-15', { steps: '5000' });
  const inp = await t.targetInputs(); assert.equal(inp.log.steps, 5000); assert.equal(inp.lifts.length, 1);
  const rows = await t.targets.rows({ defs, ...inp, totals: {}, fixedPlan: true, phaseN: 2 });
  assert.deepEqual(rows.map((r) => [r.label, r.kind, r.targetNum, r.pct]), [['Steps', 'bar', 10000, 50], ['Lifting', 'bar', 4, 25], ['Skin', 'plain', undefined, undefined]]);
  const other = await t.targets.rows({ defs, ...inp, totals: {}, fixedPlan: true, phaseN: 3 });   // the edit was made in phase 2: back to the written 8,000
  assert.equal(other[0].targetNum, 8000);
  assert.deepEqual(t.targets.rings(rows).map((g) => [g.key, g.percent, g.full]), [['Steps', 50, false], ['Lifting', 25, false]]);
  assert.equal(t.targets.tiles({ program: { startDate: '2026-06-01', endDate: '2026-07-01', targetWeight: 70, startWeight: 80 } }, []).progday.elapsed, 14);
});
test('hidden exercises: this day only, for good, restore, old "once" entries pruned', async () => {
  const { t } = setup(), set = { Monday: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
  await t.removals.hideOnce('2026-06-15', 'Monday', 'a'); await t.removals.hidePerm('Monday', 'b'); await t.removals.hidePerm('Monday', 'b');
  assert.deepEqual((await t.removals.visible(set.Monday, 'Monday', '2026-06-15')).map((e) => e.id), ['c']);
  assert.deepEqual((await t.removals.visible(set.Monday, 'Monday', '2026-06-16')).map((e) => e.id), ['a', 'c']);
  assert.equal((await t.removals.hiddenHere(set, 'Monday', '2026-06-15')).length, 2);
  await t.removals.restore('2026-06-15', 'Monday', ['a', 'b']);
  assert.deepEqual((await t.removals.visible(set.Monday, 'Monday', '2026-06-15')).map((e) => e.id), ['a', 'b', 'c']);
  const old = setup('2026-12-31'); await old.t.removals.hideOnce('2026-01-01', 'Monday', 'a');
  assert.deepEqual((await old.t.removals.load()).once, {});
});
test('warm-up ticks: saved per date, cleared when empty, old dates dropped', async () => {
  const { t } = setup();
  await t.warmups.save('2026-06-15', ['sn', 'i0']); await t.warmups.save('2026-06-14', ['sn']);
  assert.deepEqual([...await t.warmups.done('2026-06-15')], ['sn', 'i0']);
  await t.warmups.save('2026-06-15', []); assert.deepEqual([...await t.warmups.done('2026-06-15')], []); assert.deepEqual(Object.keys(await t.warmups.all()), ['2026-06-14']);
  await t.warmups.save('2026-01-01', ['sn']); await t.warmups.save('2026-06-15', ['i1']);
  assert.deepEqual(Object.keys(await t.warmups.all()).sort(), ['2026-06-14', '2026-06-15']);   // 2026-01-01 is over 150 days old
});
test('units per exercise and tile order', async () => {
  const { t } = setup();
  assert.equal(await t.units.unitFor('sq'), 'kg'); await t.units.set('sq', 'lb'); await t.units.set('bp', 'kg');
  assert.equal(await t.units.unitFor('sq'), 'lb'); assert.deepEqual(await t.units.all(), { sq: 'lb', bp: 'kg' });
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual((await t.order.apply('regular', 'Monday', list)).map((e) => e.id), ['a', 'b', 'c']);
  assert.deepEqual(await t.order.move('regular', 'Monday', ['a', 'b', 'c'], 'c', 'a', true), ['c', 'a', 'b']);
  assert.deepEqual((await t.order.apply('regular', 'Monday', [...list, { id: 'd' }])).map((e) => e.id), ['c', 'a', 'b', 'd']);
  assert.deepEqual((await t.order.apply('period', 'Monday', list)).map((e) => e.id), ['a', 'b', 'c']);   // order is per mode + day
  assert.equal(await t.order.move('regular', 'Monday', ['a', 'b'], 'a', 'a', true), null);
  assert.equal(t.period.enabled({ periodWorkouts: { D1: [] } }), true);
});
test('progress numbers: totals, weight trend, cardio totals and weekly charts', async () => {
  const { t } = setup();
  await t.saveCheckin('2026-06-08', { weight: '80.5' }); await t.saveCheckin('2026-06-10', { sleep: '7' }); await t.saveCheckin('2026-06-14', { weight: '79' });
  await t.saveWorkout({ date: '2026-06-09', day: 'Monday', exercises: [{ id: 'sq', name: 'Squat', sets: [{ weight: 100, reps: 5 }, { weight: 100, reps: 5 }] }] });
  await t.cardio.save({ date: '2026-06-08', machine: 'Bike', duration: 20 }); await t.cardio.save({ date: '2026-06-14', machine: 'Bike', duration: 30.4 }); await t.cardio.save({ date: '2026-06-14', machine: 'Row', duration: 10 });
  const a = await t.analytics();
  assert.deepEqual(a.totals, { days: 3, workouts: 1, sets: 2 }); assert.deepEqual(a.weightTrend, [{ x: '2026-06-08', y: 80.5 }, { x: '2026-06-14', y: 79 }]);
  assert.deepEqual([a.cardio.sessions, a.cardio.minutes, a.cardio.topMachine], [3, 60, 'Bike']); assert.ok(a.cardio.activeKcal > 0);
  assert.deepEqual(a.cardio.weekly.labels, ['2026-06-07', '2026-06-14']); assert.deepEqual(a.cardio.weekly.minutes, [20, 40]);
});
