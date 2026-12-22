import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nutrientTotals, netCarbs, cleanKeto, fasting, meds, recipeImport as R, buildReport } from '../index.js';

test('nutrient totals scale by amount, say how many foods list each one, and never invent a percentage', () => {
  const a = { basis: 100, iron: 2, micros: { vitaminC: 30 } }, b = { basis: 1, iron: 0 };
  const t = Object.fromEntries(nutrientTotals([{ food: a, qty: 200 }, { food: b, qty: 2 }]).map((n) => [n.key, n]));
  assert.equal(t.iron.amount, 4); assert.equal(t.iron.listed, 1); assert.equal(t.iron.of, 2); assert.equal(t.iron.pct, 22); assert.equal(t.vitaminC.amount, 60); assert.equal(t.zinc.pct, null);
});
test('net carbs are carbs minus fibre, never negative; the keto limit is kept inside 10 to 150 g', () => {
  assert.equal(netCarbs({ carbs: 50, fiber: 12.5 }), 37.5); assert.equal(netCarbs({ carbs: 3, fiber: 9 }), 0);
  assert.deepEqual(cleanKeto({ on: 1, limit: 2 }), { on: true, limit: 10 }); assert.deepEqual(cleanKeto(null), { on: false, limit: 30 });
});
test('fasting: elapsed and end time, a stop keeps the fast, under an hour is not kept, a forgotten timer is capped at a day', () => {
  const t0 = 1e12, H = 36e5; let f = fasting.start(fasting.setHours(fasting.emptyFasting(), 16), t0);
  let s = fasting.status(f, t0 + 4 * H); assert.equal(s.left, 12 * H); assert.equal(s.endsAt, t0 + 16 * H); assert.equal(s.done, false);
  assert.equal(fasting.status(f, t0 + 17 * H).done, true); assert.equal(fasting.stop(f, t0 + 17 * H).history.length, 1); assert.equal(fasting.stop(f, t0 + H / 2).history.length, 0);
  assert.equal(fasting.stop(f, t0 + 50 * H).history[0].end, t0 + 24 * H); assert.equal(fasting.hm(13 * H + 5 * 60000), '13 h 05 min');
});
test('medicines: add needs a name, tick and untick by day, removing keeps the history', () => {
  assert.equal(meds.addMed(null, { name: '  ' }, 'm1').ok, false);
  let m = meds.addMed(null, { name: 'Vitamin D', dose: '1000 IU', time: '08:00' }, 'm1').meds; m = meds.toggleTaken(m, 'm1', '2026-12-17'); assert.equal(meds.dayMeds(m, '2026-12-17')[0].taken, true); assert.equal(meds.dayMeds(m, '2026-12-18')[0].taken, false);
  assert.equal(meds.toggleTaken(m, 'm1', '2026-12-17').log.length, 0); assert.equal(meds.removeMed(m, 'm1').log.length, 1); assert.equal(meds.addMed(m, { name: 'x', time: '99:99' }, 'm2').meds.list[1].time, '');
});
test('recipe lines: amounts, fractions, units and names', () => {
  assert.deepEqual(R.parseLine('- 1 1/2 cups milk'), { qty: 1.5, unit: 'cup', name: 'milk' }); assert.deepEqual(R.parseLine('200g red lentils, rinsed'), { qty: 200, unit: 'g', name: 'red lentils' });
  assert.deepEqual(R.parseLine('2 eggs'), { qty: 2, unit: 'piece', name: 'eggs' }); assert.deepEqual(R.parseLine('½ tsp salt'), { qty: 0.5, unit: 'tsp', name: 'salt' }); assert.equal(R.parseLine('Salt to taste').qty, 0);
});
test('recipe lines match the person’s foods and convert, or leave the amount for them to set', () => {
  const foods = [{ id: 'o', name: 'Oats', unit: 'g' }, { id: 'm', name: 'Milk', unit: 'ml' }, { id: 'e', name: 'Eggs', unit: 'piece' }];
  const x = R.matchLines(foods, R.parseText('1 kg oats\n1 cup milk\n3 eggs\n2 tbsp oats\n1 dragon fruit'));
  assert.deepEqual(x.map((l) => [l.foodId, l.amount]), [['o', 1000], ['m', 240], ['e', 3], ['o', 30], [null, null]]);
});
test('a shared recipe round-trips; warnings survive, "free of" never does; junk is refused', () => {
  const foods = [{ id: 'o', name: 'Oats <b>', unit: 'g', basis: 100, calories: 379, protein: 13, allergens: ['wheat'] }];
  const link = 'https://x.test/app/diet/#diet-recipes?recipe=' + R.packRecipe({ name: 'Porridge ☕', servings: 2, items: [{ foodId: 'o', qty: 120 }] }, foods);
  const u = R.unpackRecipe(link); assert.equal(u.name, 'Porridge ☕'); assert.equal(u.items[0].food.name, 'Oats b'); assert.equal(u.items[0].food.calories, 379); assert.equal(u.items[0].food.allergens, undefined); assert.deepEqual(u.items[0].food.mayContain, ['wheat']);
  assert.equal(R.unpackRecipe('recipe=not-base64!!'), null); assert.equal(R.unpackRecipe('https://example.com/recipe'), null);
});
test('the report averages only the days logged', () => {
  const food = { id: 'f', basis: 100, calories: 100, protein: 10, carbs: 20, fat: 5, fiber: 4 };
  const S = { foods: [food], recipes: [], meals: [], profiles: { a: { goals: {} } }, diary: [{ id: '1', date: '2026-12-16', profileId: 'a', status: 'eaten', consumption: [{ foodId: 'f', qty: 200 }] }] };
  const r = buildReport({ S, me: 'a', today: '2026-12-17', days: 7, weights: [{ date: '2026-12-16', weight: 70 }, { date: '2026-01-01', weight: 90 }] });
  assert.equal(r.logged, 1); assert.equal(r.average.carbs, 40); assert.equal(r.weights.length, 1); assert.equal(r.from, '2026-12-11');
});
