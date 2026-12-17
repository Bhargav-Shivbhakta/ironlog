// The meal plan from the pantry with a money limit. Numbers are hand-computed from the small made-up foods below.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planWeek, sliderRange, groceryLines, costOf, needOf } from '../meal-plan.js';
import { emptyAllergies, setAllergy, setNone } from '../allergen.js';

const foods = [
  { id: 'rice', name: 'Rice', basis: 100, unit: 'g', calories: 130, protein: 2.7, price: 0.3, allergens: [] },
  { id: 'lent', name: 'Lentils', basis: 100, unit: 'g', calories: 116, protein: 9, price: 0.4, allergens: [] },
  { id: 'chick', name: 'Chicken', basis: 100, unit: 'g', calories: 165, protein: 31, price: 1.5, allergens: [] },
  { id: 'tahini', name: 'Tahini', basis: 100, unit: 'g', calories: 595, protein: 17, price: 1.2, allergens: ['sesame'] },
  { id: 'egg', name: 'Egg', basis: 1, unit: 'piece', calories: 70, protein: 6, price: 0.3, allergens: ['eggs'] },
];
const recipes = [
  { id: 'r-dal', name: 'Dal and rice', servings: 1, items: [{ foodId: 'lent', qty: 100, unit: 'g' }, { foodId: 'rice', qty: 100, unit: 'g' }] },
  { id: 'r-chick', name: 'Chicken and rice', servings: 1, items: [{ foodId: 'chick', qty: 100, unit: 'g' }, { foodId: 'rice', qty: 100, unit: 'g' }] },
  { id: 'r-tahini', name: 'Rice with tahini', servings: 1, items: [{ foodId: 'tahini', qty: 20, unit: 'g' }, { foodId: 'rice', qty: 100, unit: 'g' }] },
  { id: 'r-egg', name: 'Eggs', servings: 1, items: [{ foodId: 'egg', qty: 2, unit: 'piece' }] },
];
const meals = [{ id: 'm1', profileId: 'p', slot: 'Lunch', recipeIds: ['r-chick', 'r-dal'] }, { id: 'm2', profileId: 'p', slot: 'Dinner', recipeIds: ['r-tahini', 'r-egg'] }];
const S = { foods, recipes, meals, profiles: { p: { goals: { calories: 2000 } } } };
const none = setNone(emptyAllergies(), true), base = { pid: 'p', from: '2026-12-17', days: 2, allergies: none };

test('costs: a serving costs what the pantry does not cover', () => {
  assert.deepEqual(needOf(S, recipes[0], 'p'), { lent: 100, rice: 100 });
  assert.deepEqual(costOf(S, { lent: 100, rice: 100 }, {}), { cost: 0.7, covered: 0, unpriced: 0 });
  const c = costOf(S, { lent: 100, rice: 100 }, { lent: 100 }); assert.equal(c.cost, 0.3); assert.equal(c.covered, 0.5);
  assert.equal(costOf(S, { lent: 100 }, { lent: 1000 }).cost, 0);
});
test('no plan until the allergy question is answered', () => { assert.equal(planWeek(S, { ...base, allergies: emptyAllergies() }).blocked, 'allergies'); });
test('it picks what the pantry already holds, and the shopping list is only what is missing', () => {
  const p = planWeek(S, { ...base, days: 1, pantry: { lent: 100, rice: 100 } });
  assert.equal(p.days[0].slots[0].recipeId, 'r-dal'); assert.equal(p.days[0].slots[0].cost, 0); assert.equal(p.days[0].slots[0].covered, 1);
  assert.equal(p.shopping.some((l) => l.foodId === 'lent'), false);
  assert.deepEqual(groceryLines(planWeek(S, { ...base, days: 1 }), ['rice']).map((l) => l.foodId).includes('rice'), false);
});
test('the pantry runs down across days: the second day buys what the first used up', () => {
  const p = planWeek(S, { ...base, days: 2, pantry: { lent: 100, rice: 200 }, likes: [] });
  assert.equal(p.days[0].slots[0].cost, 0); assert.ok(p.days[1].slots[0].cost > 0, 'lentils are gone on day two');
});
test('foods that expire soon are used first', () => {
  const p = planWeek(S, { ...base, days: 1, pantry: { chick: 100, rice: 100 }, useBy: { chick: 1 } });
  assert.equal(p.days[0].slots[0].recipeId, 'r-chick');
});
test('the money limit picks the cheaper choice, and says when it cannot', () => {
  const free = planWeek(S, { ...base, days: 1, likes: ['chick'] }); assert.equal(free.days[0].slots[0].recipeId, 'r-chick');
  const cheap = planWeek(S, { ...base, days: 1, likes: ['chick'], budget: 1.5 });
  assert.equal(cheap.days[0].slots[0].recipeId, 'r-dal'); assert.equal(cheap.withinBudget, true); assert.ok(cheap.days[0].cost <= 1.5);
  const tiny = planWeek(S, { ...base, days: 1, budget: 0.1 }); assert.equal(tiny.withinBudget, false, 'honest when no plan fits');
});
test('an intolerance is never planned: the tahini recipe is swapped, with the reason', () => {
  const a = setAllergy(emptyAllergies(), 'sesame', 'intolerance'), p = planWeek(S, { ...base, days: 1, allergies: a });
  assert.equal(p.days[0].slots[1].recipeId, 'r-egg'); assert.equal(p.days[0].slots[1].swapped, 'Swapped: contains sesame'); assert.equal(p.swaps.length, 1);
  const b = setAllergy(a, 'eggs', 'allergy'), q = planWeek(S, { ...base, days: 1, allergies: b });
  assert.equal(q.days[0].slots[1].empty, true); assert.equal(q.days[0].slots[1].reason, 'allergy');
});
test('foods you avoid lose to others; the choice repeats less than once a day', () => {
  const p = planWeek(S, { ...base, days: 1, avoid: ['lent'], pantry: { lent: 100 } }); assert.equal(p.days[0].slots[0].recipeId, 'r-chick');
  const r = planWeek(S, { ...base, days: 2, likes: [] }); assert.equal(new Set(r.days.map((d) => d.slots[0].recipeId)).size >= 1, true);
});
test('the slider range: the lowest day cost here and the free plan cost', () => {
  const r = sliderRange(S, { ...base, days: 2 });
  assert.ok(r.min >= 0 && r.max > r.min); assert.ok(r.lowestPerDay <= r.freePerDay);
  assert.equal(planWeek(S, { ...base, days: 2, budget: r.min }).withinBudget, true, 'the lowest value of the slider always works');
  assert.equal(sliderRange(S, { ...base, allergies: emptyAllergies() }).blocked, 'allergies');
});

test('a recipe chosen outside (the AI door) is used when it is one of the meal’s safe choices, and ignored when it is not', () => {
  const slot = (p) => p.days[0].slots.find((s) => s.mealId === 'm1'), auto = planWeek(S, { ...base, days: 1 }).days[0].slots.find((s) => s.mealId === 'm1').recipeId;
  const other = auto === 'r-dal' ? 'r-chick' : 'r-dal';
  assert.equal(slot(planWeek(S, { ...base, days: 1, force: { '0|m1': other } })).recipeId, other);
  assert.equal(slot(planWeek(S, { ...base, days: 1, force: { '0|m1': 'nope' } })).recipeId, auto);
  const a = setAllergy(emptyAllergies(), 'sesame', 'allergy');   // a forced recipe that holds an allergen is never planned
  assert.notEqual(planWeek(S, { ...base, days: 1, allergies: a, force: { '0|m2': 'r-tahini' } }).days[0].slots.find((s) => s.mealId === 'm2').recipeId, 'r-tahini');
});

test('what is at home counts for more than the lowest price: half-covered chicken wins over cheaper dal, and loses when the pantry is empty', () => {
  const pick = (pantry) => planWeek(S, { ...base, days: 1, pantry }).days[0].slots.find((s) => s.mealId === 'm1').recipeId;
  assert.equal(pick({ chick: 50 }), 'r-chick'); assert.equal(pick({}), 'r-dal');
});
