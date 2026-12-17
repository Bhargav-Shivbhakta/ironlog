// What the Diet screens needed from the engine: undo of any change, the allergy answer and likes in `goals`, recents, saved meals, and the loaded state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createDiet } from '../engine.js';
import { FOODS } from './fixtures.js';

const T = '2026-12-17';
async function make() {
  const bus = createBus({ now: () => 1 }), server = createMemoryServer({ clock: () => 1000 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h' }), permit: () => false });
  let tm = 5000; const diet = createDiet({ store, bus, today: () => T, now: () => (tm += 1), rand: () => 0.5, kv: memoryKv(), appVersion: 't', textVersion: 'd' });
  for (const f of FOODS) { const { id, ...d } = f; await store.create('foods', d, { id }); }
  await store.create('recipes', { name: 'Oat bowl', servings: 1, items: [{ foodId: 'oats', qty: 40, unit: 'g' }, { foodId: 'milk', qty: 1, unit: 'cup' }] }, { id: 'r-oats' });
  await store.create('meals', { profileId: 'ann', slot: 'Breakfast', name: 'Breakfast', time: '8:00 AM', icon: 'b', recipeIds: ['r-oats'] }, { id: 'm1' });
  return { diet, store, server };
}
const kcal = async (d) => Math.round((await d.diary.totals(T)).calories);

test('undo: eating, a quick add, a removal and a whole-day log each go back with one revert', async () => {
  const { diet } = await make();
  const rows = await diet.diary.rows(T), key = rows.rows[0].key;
  const r1 = await diet.diary.setStatus(T, key, 'eaten'); assert.ok((await kcal(diet)) > 0);
  await diet.diary.revert(r1.undo); assert.equal(await kcal(diet), 0, 'eaten undone'); assert.equal((await diet.diary.rows(T)).rows[0].status, 'planned');
  const q = await diet.diary.quickAdd(T, { name: 'Cake', kcal: 300 }); assert.equal(await kcal(diet), 300);
  await diet.diary.revert(q.undo); assert.equal(await kcal(diet), 0); assert.equal((await diet.diary.rows(T)).extras.length, 0);
  const q2 = await diet.diary.quickAdd(T, { name: 'Cake', kcal: 300 }), rm = await diet.diary.remove(q2.id); assert.equal(await kcal(diet), 0);
  assert.ok(rm.undo, 'remove returns an undo'); await diet.diary.revert(rm.undo); assert.equal(await kcal(diet), 300, 'removed entry restored');
  const f = await diet.diary.logFullDay(T); assert.ok((await kcal(diet)) > 300); await diet.diary.revert(f.undo); assert.equal(await kcal(diet), 300);
});
test('a change that changes nothing returns no undo', async () => {
  const { diet } = await make(); const key = (await diet.diary.rows(T)).rows[0].key;
  await diet.diary.setStatus(T, key, 'eaten'); const again = await diet.diary.setStatus(T, key, 'eaten'); assert.equal(again.changed, false); assert.ok(!again.undo);
});
test('the allergy answer and the likes are kept in goals, nothing else', async () => {
  const { diet, server } = await make();
  assert.equal(await diet.allergies.get(), null);
  await diet.allergies.set({ answered: true, none: false, items: [{ key: 'peanuts', strength: 'allergy' }] });
  const a = await diet.allergies.get(); assert.equal(a.answered, true); assert.deepEqual(a.items, [{ key: 'peanuts', strength: 'allergy' }]);
  await diet.prefs.set({ cuisines: ['Indian'], budget: 12 }); assert.equal((await diet.prefs.get()).budget, 12);
  assert.ok(server.read('users/ann/goals/allergies') && server.read('users/ann/goals/prefs'));
});
test('recents are the single foods logged lately, newest first, once each; saved meals are the recipes', async () => {
  const { diet } = await make();
  await diet.diary.logFood(T, 'apple', 1, 'piece'); await diet.diary.logFood(T, 'rice', 150, 'g'); await diet.diary.logFood(T, 'apple', 1, 'piece');
  assert.deepEqual(await diet.diary.recents(5), ['apple', 'rice']);
  assert.deepEqual((await diet.diary.saved()).map((r) => r.id), ['r-oats']);
  const { S, me } = await diet.diary.state(); assert.equal(me, 'ann'); assert.ok(S.foods.length >= 8);
});
test('the plan is applied to planned rows only; an eaten row stays; the pantry becomes amounts in each food\'s unit', async () => {
  const { diet, store } = await make();
  await store.create('recipes', { name: 'Eggs', servings: 1, items: [{ foodId: 'egg', qty: 3, unit: 'piece' }] }, { id: 'r-egg' });
  const day = '2026-12-18', before = (await diet.diary.rows(day)).rows[0];
  const r = await diet.diary.applyPlan([{ date: day, mealId: 'm1', recipeIds: ['r-egg'] }]); assert.equal(r.count, 1);
  const after = (await diet.diary.rows(day)).rows[0]; assert.equal(after.detail, 'Eggs'); assert.notEqual(Math.round(after.n.calories), Math.round(before.n.calories));
  await diet.diary.revert(r.undo); assert.equal((await diet.diary.rows(day)).rows[0].detail, 'Oat bowl');
  const k = (await diet.diary.rows(T)).rows[0].key; await diet.diary.setStatus(T, k, 'eaten');
  assert.equal((await diet.diary.applyPlan([{ date: T, mealId: 'm1', recipeIds: ['r-egg'] }])).count, 0, 'eaten rows are never changed');
});
test('pantry stock in food units: same unit, serving unit (scoops from grams), and unlinked foods left out', async () => {
  const { pantryStock } = await import('../grocery.js');
  const S = { foods: [{ id: 'a', unit: 'g', groceryProductId: 'pa' }, { id: 'w', unit: 'scoop', groceryProductId: 'pw' }, { id: 'k', unit: 'ml', groceryProductId: 'pk' }, { id: 'x', unit: 'g' }] };
  const g = { products: [{ id: 'pa', purchaseUnit: 'kg' }, { id: 'pw', purchaseUnit: 'g', servingUnit: 'scoop', servingSize: 30 }, { id: 'pk', purchaseUnit: 'l' }], inventory: { pa: { onHand: 1.5 }, pw: { onHand: 600 }, pk: { onHand: 2 } } };
  assert.deepEqual(pantryStock(S, g), { a: 1500, w: 20, k: 2000 }); assert.deepEqual(pantryStock(S, null), {});
});
