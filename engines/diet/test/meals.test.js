// Meals for another person (permission, recipe copy, undo), the port, the cooking yield against the live calculator, and save fixes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cookingYield, mealPort } from '../index.js';
import { createDevDiet } from '../../../features/diet/dev.js';

const today = () => '2026-12-17';
const hh = async (partner) => { const d = await createDevDiet({ today, partner, setup: false }); return { ...d, port: mealPort({ engine: d.engine, me: () => 'alex', nameOf: (i) => (i === 'sam' ? 'Sam' : 'Alex') }) }; };
const samMeals = async (e) => (await e.meals.of('sam')).meals;

test('a meal for the other person needs their Diet edit right', async () => {
  const view = await hh('view'), before = (await samMeals(view.engine)).length;
  const r = await view.port.mealCreate({ person: 'sam', slot: 'Lunch' });
  assert.equal(r.ok, false); assert.equal(r.why, 'permission'); assert.match(r.msg, /edit right/);
  assert.equal((await samMeals(view.engine)).length, before);
  assert.deepEqual((await view.port.mealPeople()).map((p) => [p.id, p.canEdit]), [['alex', true], ['sam', false]]);
  assert.equal((await view.engine.meals.remove('sam-dinner', 'sam')).why, 'permission');
});
test('a stranger and a nameless meal are refused', async () => {
  const d = await hh('1');
  assert.equal((await d.port.mealCreate({ person: 'eve', slot: 'Lunch' })).why, 'person');
  assert.equal((await d.port.mealCreate({ person: 'sam' })).why, 'name');
});
test('with the edit right: created for them, their missing recipe copied, one undo takes both back', async () => {
  const d = await hh('1'), mine = (await d.engine.diary.state()).S.recipes, have = (await d.engine.meals.of('sam')).recipes.map((r) => r.id), rid = mine.find((r) => !have.includes(r.id)).id;
  const r = await d.port.mealCreate({ person: 'sam', slot: 'Lunch', time: '1:00 PM', recipeIds: [rid], rule: 'No rush' });
  assert.equal(r.ok, true); assert.equal(r.msg, 'Lunch created for Sam');
  const m = (await samMeals(d.engine)).find((x) => x.id === r.id);
  assert.equal(m.profileId, 'sam'); assert.equal(m.rule, 'No rush'); assert.deepEqual(m.recipeIds, [rid]);
  assert.ok((await d.engine.meals.of('sam')).recipes.some((x) => x.id === rid));
  assert.ok(!(await d.engine.diary.state()).S.meals.some((x) => x.id === r.id), 'not mine');
  await r.undo();
  assert.ok(!(await samMeals(d.engine)).some((x) => x.id === r.id));
  assert.ok(!(await d.engine.meals.of('sam')).recipes.some((x) => x.id === rid));
});
test('an edit keeps what it was not given, and undo restores it', async () => {
  const d = await hh('1'), r = await d.engine.meals.save({ person: 'sam', id: 'sam-dinner', recipeIds: [] });
  let m = (await samMeals(d.engine)).find((x) => x.id === 'sam-dinner');
  assert.equal(m.rule, 'Half the rice'); assert.equal(m.time, '7:00 PM'); assert.deepEqual(m.recipeIds, []);
  await r.undo(); m = (await samMeals(d.engine)).find((x) => x.id === 'sam-dinner'); assert.equal(m.recipeIds.length, 1);
});
test('cooking yield is the live calculator, for many inputs', () => {
  const src = readFileSync(new URL('../../../apps/diet.html', import.meta.url), 'utf8'), fn = /function calculateYield\(\)\{.*\}$/m.exec(src)[0];
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
  for (const raw of [0, 1, 300, 455.5, 1200]) for (const cooked of [0, 1, 825, 1333]) for (const portion of [0, 37, 150, 400]) {
    const el = { yieldRaw: { value: raw }, yieldCooked: { value: cooked }, yieldPortion: { value: portion }, yieldPortions: {}, yieldResult: {} };
    new Function('$', 'round', fn + ';calculateYield()')((id) => el[id], round);
    const got = cookingYield({ raw, cooked, portion });
    assert.equal(got.portions, el.yieldPortions.value); assert.equal(got.rawPerPortion + ' g', el.yieldResult.textContent === '0 g' ? '0 g' : el.yieldResult.textContent);
  }
});
test('unticking "lists no allergens" makes the food unknown again; an emptied piece weight clears; big pot can be switched off', async () => {
  const d = await hh(null), L = d.engine.library, food = async (id) => (await d.engine.diary.state()).S.foods.find((f) => f.id === id);
  const { id } = await L.foods.save({ name: 'Oat bar', unit: 'g', basis: 100, allergens: [], mayContain: [], pieceG: 40, satFat: 2, iron: 1.5, vitaminD: 3 });
  let f = await food(id); assert.deepEqual(f.allergens, []); assert.equal(f.pieceG, 40); assert.equal(f.iron, 1.5); assert.equal(f.vitaminD, 3);
  await L.foods.save({ id, name: 'Oat bar', unit: 'g', basis: 100, allergens: null, pieceG: 0 });
  f = await food(id); assert.ok(!Array.isArray(f.allergens)); assert.equal(f.pieceG, 0);
  const rec = await L.recipes.save({ name: 'Pot', servings: 1, items: [{ foodId: id, qty: 100, unit: 'g' }], batch: { on: true, days: 2, perDay: 1, cookedG: 500 } });
  await L.recipes.save({ id: rec.id, name: 'Pot', servings: 1, items: [{ foodId: id, qty: 100, unit: 'g' }], batch: null, yield: { raw: 300, cooked: 825, portion: 150 } });
  const r = (await d.engine.diary.state()).S.recipes.find((x) => x.id === rec.id); assert.ok(!(r.batch && r.batch.on)); assert.equal(r.yield.cooked, 825);
});
test('addRecipe and removeRecipe: change, undo, and a refusal throws', async () => {
  const d = await hh('1'), ids = async () => (await samMeals(d.engine)).find((x) => x.id === 'sam-dinner').recipeIds;
  const r = await d.port.removeRecipe('sam', 'sam-dinner', 'r-dinner'); assert.deepEqual(await ids(), []); await r.undo(); assert.deepEqual(await ids(), ['r-dinner']);
  await d.port.addRecipe('sam', 'sam-dinner', 'r-lunch'); assert.deepEqual(await ids(), ['r-dinner', 'r-lunch']);
  const v = await hh('view'); await assert.rejects(v.port.addRecipe('sam', 'sam-dinner', 'r-lunch'), /edit right/);
});
