// Restore original plans (DIET-185), copy-only, on the in-memory store.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevDiet } from '../../../features/diet/dev.js';

const T = '2026-12-17';
const make = () => createDevDiet({ today: () => T });
const state = async (engine) => (await engine.diary.state()).S;
const meal = (S, id) => S.meals.find((x) => x.id === id);

test('before any change there is nothing to put back', async () => {
  const { engine } = await make();
  assert.equal((await engine.library.original.restore()).ok, false);
});

test('a removed meal, an edited meal and recipe and the daily numbers come back; nothing is deleted; Undo returns the edits', async () => {
  const { engine } = await make(), L = engine.library, before = await state(engine), [a, b] = before.meals, rec = before.recipes[0], goals = await engine.targets();
  await L.slots.remove(a.id);
  await L.slots.save({ id: b.id, name: 'Late supper', slot: 'Late supper', time: '9:00 PM', recipeIds: [] });
  await L.recipes.save({ id: rec.id, name: 'My own bowl', servings: 1, items: rec.items });
  await L.recipes.save({ name: 'Brand new', servings: 1, items: rec.items });
  assert.equal((await L.goals.set({ kcal: goals.kcal + 100, protein: goals.protein, carbs: goals.carbs, fat: goals.fat })).ok, true);
  const diaryBefore = (await state(engine)).diary.length;
  const r = await L.original.restore(); assert.equal(r.ok, true);
  let S = await state(engine);
  assert.equal(meal(S, a.id).name, a.name);
  assert.equal(meal(S, b.id).name, b.name); assert.deepEqual(meal(S, b.id).recipeIds, b.recipeIds); assert.equal(meal(S, b.id).time, b.time);
  assert.equal(S.recipes.find((x) => x.id === rec.id).name, rec.name);
  assert.ok(S.recipes.some((x) => x.name === 'My own bowl (your version)'), 'the edit is kept as a copy');
  assert.ok(S.recipes.some((x) => x.name === 'Brand new'), 'what the person made stays');
  assert.equal((await engine.targets()).kcal, goals.kcal);
  assert.equal(S.diary.length, diaryBefore, 'the diary is not touched');
  await r.undo(); S = await state(engine);
  assert.equal(meal(S, a.id), undefined);
  assert.equal(meal(S, b.id).name, 'Late supper');
  assert.equal(S.recipes.find((x) => x.id === rec.id).name, 'My own bowl');
  assert.equal(S.recipes.some((x) => /your version/.test(x.name)), false);
  assert.equal((await engine.targets()).kcal, goals.kcal + 100);
});

test('ingredients are never overwritten: allergens added later stay; a removed one returns', async () => {
  const { engine } = await make(), L = engine.library, S0 = await state(engine), used = S0.recipes[0].items[0].foodId, f = S0.foods.find((x) => x.id === used);
  await L.foods.save({ ...f, id: f.id, allergens: ['milk'], mayContain: [] });
  await L.slots.save({ id: S0.meals[0].id, name: 'Changed', slot: 'Changed', time: S0.meals[0].time, recipeIds: S0.meals[0].recipeIds });   // first plan change: the original is kept now
  await L.original.restore();
  assert.deepEqual((await state(engine)).foods.find((x) => x.id === used).allergens, ['milk']);
});

test('meals changed through engine.meals are covered; a no-op save and new cooking weights are not a change', async () => {
  const { engine } = await make(), L = engine.library, S0 = await state(engine), a = S0.meals[0], rec = S0.recipes[0];
  assert.equal((await engine.meals.save({ id: a.id })).ok, true);
  await L.recipes.save({ ...rec, yield: { raw: 100, cooked: 300, portion: 150 } });
  assert.equal((await L.original.restore()).ok, false);
  await engine.meals.remove(a.id);
  assert.equal((await L.original.restore()).ok, true);
  const S = await state(engine);
  assert.equal(meal(S, a.id).name, a.name);
  assert.equal(S.recipes.some((x) => /your version/.test(x.name)), false);
  assert.equal(S.recipes.find((x) => x.id === rec.id).yield.cooked, 300);
});
