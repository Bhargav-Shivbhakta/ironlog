import test from 'node:test';
import assert from 'node:assert/strict';
import { createCook } from '../cook-engine.js';

const diet = { state: async () => ({ profiles: { a: { name: 'Alex' } }, meals: [{ id: 'm1', profileId: 'a', slot: 'Lunch', recipeIds: ['r'] }], recipes: [{ id: 'r', name: 'Dal', servings: 1, items: [], method: 'Rinse the lentils\nSimmer for 12 minutes' }], foods: [] }) };
const kv = { get: async () => null, set: async () => {} };

test('a step that names a time starts a Clock timer; other steps offer none', async () => {
  const made = [], cook = createCook({ diet, kv, today: () => '2026-12-22', hour: () => 12, me: 'a', timers: async (t) => { made.push(t); return { msg: t.name + ' started' }; } });
  assert.deepEqual((await cook.model()).timerSec, [0, 720]);
  assert.match((await cook.timer(1)).msg, /Dal, step 2 started/); assert.equal(made[0].total, 720); assert.equal(made[0].from, 'step');
  assert.match((await cook.timer(0)).error, /no time/);
});
test('without a Clock port there is no timer control', async () => {
  const m = await createCook({ diet, kv, today: () => '2026-12-22', hour: () => 12, me: 'a' }).model(); assert.equal(m.timerSec, undefined);
});
