// The calorie schedule by weekday (rating 2026-12-23, Diet gap 6: MacroFactor, MFP, Lose It!): a change for each weekday, never under the floor, one Undo;
// the day's goal (dayView) carries it, a training-day offer for today wins, and the Daily goals sheet edits it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createDiet } from '../engine.js';
import { dayView } from '../read.js';
import { schedule as scheduleHTML } from '../../../features/diet/sheets-app.js';

const T = '2026-12-17';                // a Thursday
async function make() {
  const bus = createBus({ now: () => 1 }), server = createMemoryServer({ clock: () => 1000 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h' }), permit: () => false });
  const diet = createDiet({ store, bus, today: () => T, now: (() => { let t = 5000; return () => ++t; })(), rand: () => 0.5, kv: memoryKv(), appVersion: 't', textVersion: 'd' });
  await diet.setup.put('targets', { kcal: 2000, protein: 120, carbs: 220, fat: 65, floor: 1500 }); return { diet, L: diet.library };
}
const S = { profiles: { ann: { goals: { calories: 2000, protein: 120, carbs: 220, fat: 65 } } }, diary: [], meals: [], recipes: [], foods: [] };
test('schedule: saved Monday first, bounded, never under the floor, all zero clears it, Undo puts back what was there', async () => {
  const { diet, L } = await make(), rec = () => diet.setup.rec('targets');
  assert.deepEqual(await L.goals.schedule([200, 0, 200, 0, 200, -300, -300]).then((r) => r.ok), true); assert.deepEqual((await rec()).schedule, [200, 0, 200, 0, 200, -300, -300]); assert.equal((await rec()).kcal, 2000, 'the daily goal is not touched');
  assert.deepEqual(await L.goals.schedule([0, 0, 0, 0, 0, 0, -600]), { ok: false, why: 'floor', day: 6, floor: 1500 }); assert.equal((await L.goals.schedule([5000])).why, 'bad');
  const z = await L.goals.schedule([0, 0, 0, 0, 0, 0, 0]); assert.equal(z.ok, true); assert.equal((await rec()).schedule, null, 'all zero: no schedule');
  await z.undo(); assert.deepEqual((await rec()).schedule, [200, 0, 200, 0, 200, -300, -300]);
});
test('the day carries its change: Thursday is the goal, Friday +200, Sunday -300; a training-day offer today wins', () => {
  const t = { kcal: 2000, schedule: [200, 0, 200, 0, 200, -300, -300] }, v = (off, o = {}) => dayView(S, 'ann', { today: T, off, targets: t, ...o });
  assert.equal(v(0).goals.calories, 2000); assert.equal(v(0).dayDelta, 0); assert.equal(v(1).goals.calories, 2200); assert.equal(v(3).goals.calories, 1700); assert.equal(v(3).baseCalories, 2000);
  assert.equal(v(-3).goals.calories, 2200, 'Monday'); assert.equal(v(0, { trainday: { kcal: 2400, protein: 150 } }).goals.calories, 2400);
  assert.equal(dayView(S, 'ann', { today: T, off: 1, targets: { kcal: 2000 } }).goals.calories, 2000, 'no schedule: the same every day');
});
test('the Daily goals sheet: a choice for each weekday and the week\'s total', () => {
  const h = scheduleHTML({ kcal: 2000, sch: { 0: '200', 2: '200', 4: '200', 5: '-300', 6: '-300' } });
  assert.equal((h.match(/<select class="input" data-ap="gl\.sch\.\d"/g) || []).length, 7); assert.match(h, /aria-label="Mon: change to the daily calories"/);
  assert.match(h, /<option value="200" selected>\+200 kcal<\/option>/); assert.match(h, /The same total over the week as 2,000 a day/);
  assert.match(scheduleHTML({ kcal: 2000, sch: { 0: '200' } }), /This week: \+200 kcal against 2,000 a day/); assert.match(scheduleHTML({ kcal: 2000, sch: {} }), /Every day: 2,000 kcal/);
});
