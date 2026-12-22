// Reset data: history and what was added since the start go, the plan comes back, Undo brings all of it back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevDiet } from '../../../features/diet/dev.js';

const T = '2026-12-17';
const make = () => createDevDiet({ today: () => T });
const ids = (l) => l.map((x) => x.id).sort();

test('reset removes my history and what I added, puts the plan back, and Undo returns everything', async () => {
  const { engine, store } = await make(), L = engine.library, S0 = (await engine.diary.state()).S;
  const meals = ids(S0.meals), recipes = ids(S0.recipes), foods = ids(S0.foods);
  await L.slots.remove(S0.meals[0].id);
  const r2 = await L.recipes.save({ name: 'Brand new', servings: 1, items: S0.recipes[0].items }), f = await L.foods.save({ name: 'My food', unit: 'g', basis: 100, calories: 100, protein: 1, carbs: 1, fat: 1 });
  await store.create('diary', { date: T, profileId: store.me(), name: 'Toast', status: 'eaten', servings: 1, nutrition: { calories: 90 } }, { id: 'x1' });
  const diary = () => store.query('diary', [['date', '>=', '2000-01-01']]), before = ids(await diary());
  const r = await L.reset(); assert.equal(r.ok, true);
  const S1 = (await engine.diary.state()).S;
  assert.equal((await diary()).length, 0); assert.deepEqual(ids(S1.meals), meals); assert.deepEqual(ids(S1.recipes), recipes); assert.deepEqual(ids(S1.foods), foods);
  await r.undo();
  const S2 = (await engine.diary.state()).S;
  assert.deepEqual(ids(await diary()), before); assert.ok(S2.recipes.some((x) => x.id === r2.id)); assert.ok(S2.foods.some((x) => x.id === f.id)); assert.ok(!S2.meals.some((x) => x.id === S0.meals[0].id));
});
