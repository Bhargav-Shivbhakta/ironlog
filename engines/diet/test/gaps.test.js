// Nutrient gaps (rating 2026-12-23, Diet gap 7: Cronometer): low over the logged days, only when most foods list it, never a limit, with your own richest foods.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nutrientTotals, nutrientGaps, LIMITS } from '../micros.js';

const F = { rice: { id: 'rice', name: 'Rice', calories: 130, basis: 100, fiber: 0.4, iron: 0.2, micros: { magnesium: 12 } }, len: { id: 'len', name: 'Lentils', calories: 116, basis: 100, fiber: 8, iron: 3.3, micros: { magnesium: 36 } },
  spin: { id: 'spin', name: 'Spinach', calories: 23, basis: 100, fiber: 2.2, iron: 2.7, micros: { magnesium: 79 } }, oil: { id: 'oil', name: 'Olive oil', calories: 884, basis: 100, micros: {} } };
const day = [{ food: F.rice, qty: 300 }, { food: F.len, qty: 100 }];        // iron 3.9 mg a day (22 % of 18), magnesium 72 mg (17 %), fibre 9.2 g (33 %)
const week = (n) => nutrientTotals(Array.from({ length: n }, () => day).flat());
test('low over 3 or more logged days: the lowest first, at most 3, each with your foods richest in it per 100 kcal', () => {
  const g = nutrientGaps(week(4), 4, Object.values(F));
  assert.deepEqual(g.map((x) => x.key).slice(0, 2), ['magnesium', 'iron']); assert.equal(g.length, 3); assert.equal(g[1].pct, 22); assert.equal(g[1].avg, 3.9);
  assert.deepEqual(g[1].foods.map((f) => f.name), ['Spinach', 'Lentils', 'Rice']); assert.ok(!g.some((x) => x.foods.some((f) => f.name === 'Olive oil')), 'a food that does not list it is never suggested');
});
test('not enough days, a nutrient most foods do not list, or a limit: no gap', () => {
  assert.deepEqual(nutrientGaps(week(2), 2, Object.values(F)), [], 'two days is too few');
  const t = nutrientTotals([{ food: F.rice, qty: 100 }, { food: F.oil, qty: 10 }, { food: { id: 'x', name: 'X', calories: 50, basis: 100 }, qty: 100 }]);
  assert.ok(!nutrientGaps(t, 3, Object.values(F)).some((x) => x.key === 'iron'), 'iron is listed by 1 of 3 foods: unknown, not low');
  for (const k of LIMITS) assert.ok(!nutrientGaps(week(4), 4, Object.values(F)).some((x) => x.key === k));
  assert.deepEqual(nutrientGaps(nutrientTotals([{ food: F.spin, qty: 2000 }]), 3, Object.values(F)).filter((x) => x.key === 'iron'), [], 'enough iron: no gap');
});
