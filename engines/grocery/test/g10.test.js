import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';
import { dueDates } from '../cycles.js';
import { buildSmart, mealsFromDiet } from '../smart.js';
import { createCook } from '../cook-engine.js';
import { remaining } from '../lines.js';

const P = (id, name, o = {}) => ({ id, name, price: 2, store: 'Supermarket', category: 'food', purchaseUnit: 'g', purchaseQty: 500, servingUnit: 'g', servingSize: 1, ...o });

test('due days: weekly, every two weeks, monthly with a short month', () => {
  assert.deepEqual(dueDates({ start: '2026-12-12', every: 2, unit: 'week' }, '2026-12-13', '2027-01-20'), ['2026-12-26', '2027-01-09']);
  assert.deepEqual(dueDates({ start: '2027-01-31', every: 1, unit: 'month' }, '2027-02-01', '2027-03-31'), ['2027-02-28', '2027-03-31']);
  assert.deepEqual(dueDates({ start: '2026-12-12', every: 1, unit: 'week', on: false }, '2026-12-12', '2027-01-12'), []);
});
test('cycles: the old plan reads as cycles; a new one puts its items on the open week, editing follows, bought stays, Undo restores', async () => {
  const { g } = await makeGrocery(); const before = (await g.ensureWeek(1)).lines.length, list = await g.cycles.list(); assert.ok(list.length);
  const [p] = (await g.products()).filter((x) => !(list.flatMap((c) => c.items).some((i) => i.p === x.id)));
  const id = p ? p.id : (await g.saveProduct({ name: 'Sponges', store: 'Market', purchaseUnit: 'piece', purchaseQty: 1 })).product.id;
  const r = await g.cycles.save({ name: 'Cleaning', every: 2, unit: 'week', next: '2026-12-17', items: [{ p: id, q: 3 }] });
  let lines = await g.linesOf(1); assert.equal(lines.length, before + 1); assert.equal(lines.find((l) => l.productId === id).plannedQty, 3);
  await g.cycles.save({ id: r.id, name: 'Cleaning', every: 2, unit: 'week', items: [{ p: id, q: 5 }] }); assert.equal((await g.linesOf(1)).find((l) => l.productId === id).plannedQty, 5);
  const x = (await g.linesOf(1)).find((l) => l.productId === id); await g.tick(x.id);
  await g.cycles.remove(r.id); assert.ok((await g.linesOf(1)).some((l) => l.id === x.id), 'a bought line stays');
  await g.tick(x.id); const c = await g.cycles.save({ name: 'Extra', every: 1, unit: 'week', next: '2026-12-13', items: [{ p: id, q: 1 }] }); const n = (await g.linesOf(1)).length; await c.undo(); assert.ok((await g.linesOf(1)).length < n || !(await g.cycles.get(c.id)));
  assert.equal(await g.cycles.get(c.id), null);
});
test('a cycle that was converted keeps the same week lines', async () => {
  const { g } = await makeGrocery(); const one = (await g.ensureWeek(5, { preview: true })).lines.map((l) => [l.id, l.productId, l.plannedQty]);
  await g.saveSettings({ cycles: (await g.cycles.list()).map(({ next, count, names, ...c }) => c) });
  assert.deepEqual((await g.ensureWeek(5, { preview: true })).lines.map((l) => [l.id, l.productId, l.plannedQty]), one);
});
test('smart list: merges two recipes, converts units, skips what the pantry has, explains, warns for allergies', () => {
  const products = [P('onion', 'Onions', { purchaseUnit: 'piece', purchaseQty: 1, servingUnit: 'piece' }), P('rice', 'Rice'), P('dal', 'Red lentils'), P('nut', 'Peanut sauce', { allergens: ['peanuts'], allergenSource: 'label' })];
  const meals = [{ name: 'Tacos', items: [{ name: 'Onions', productId: 'onion', qty: 1, unit: 'piece' }, { name: 'Red lentils', qty: 0.4, unit: 'kg' }, { name: 'Rice', productId: 'rice', qty: 100, unit: 'g' }] },
    { name: 'Dal', items: [{ name: 'Onions', qty: 2, unit: 'piece' }, { name: 'Red lentils', qty: 300, unit: 'g' }, { name: 'Peanut sauce', productId: 'nut', qty: 30, unit: 'g' }] }];
  const r = buildSmart(meals, { products, pantry: { rice: { onHand: 1000 } }, weekLines: [], people: [{ id: 'k', name: 'Leo', allergies: [{ allergen: 'peanuts', strength: 'allergy' }] }] });
  const on = r.rows.find((x) => x.productId === 'onion'); assert.equal(on.qty, 3); assert.equal(on.merged, true); assert.equal(on.label, '3');
  const l = r.rows.find((x) => x.productId === 'dal'); assert.equal(l.need, 700); assert.equal(l.qty, 2); assert.match(l.why, /Tacos and Dal need 700 g/);
  assert.equal(r.skipped[0].productId, 'rice'); assert.match(r.skipped[0].why, /plenty/);
  const nut = r.rows.find((x) => x.productId === 'nut'); assert.equal(nut.picked, false); assert.match(nut.warn, /Peanuts · Leo/); assert.equal(r.count, 2);
});
test('busy evening: dinner swaps to a quick meal; Keep turned off puts the planned one back', () => {
  const meals = [{ date: '2026-12-17', slot: 'Dinner', name: 'Pasta bake', recipeId: 'a', minutes: 40, items: [] }], o = { products: [], pantry: {}, weekLines: [], busy: [{ date: '2026-12-17', at: '18:00', title: 'swimming' }], quick: [{ name: 'Stir-fry', recipeId: 'b', minutes: 15, items: [] }] };
  const r = buildSmart(meals, o); assert.deepEqual(r.meals, ['Stir-fry']); assert.match(r.swaps[0].why, /Thursday has swimming at 18:00/);
  assert.deepEqual(buildSmart(meals, { ...o, keep: { '2026-12-17': false } }).meals, ['Pasta bake']);
});
test('smart add: picked rows and put-back ones go on the list once, one Undo', async () => {
  const { g } = await makeGrocery(); const before = (await g.ensureWeek(1)).lines.reduce((s, x) => s + remaining(x), 0);
  const S = { foods: [{ id: 'f', name: 'Flour', unit: 'g' }], meals: [{ slot: 'Dinner', profileId: 'a', recipeIds: ['r'] }], recipes: [{ id: 'r', name: 'Bread', servings: 1, items: [{ foodId: 'f', qty: 100, unit: 'g' }] }] };
  const res = await g.smart.build(mealsFromDiet(S, { from: '2026-12-17', days: 3 })); assert.equal(res.rows[0].name, 'Flour'); assert.equal(res.rows[0].label, '300 g');
  const r = await g.smart.add(res); assert.match(r.msg, /Added 1 from your meals/); assert.equal((await g.linesOf(1)).reduce((s, x) => s + remaining(x), 0), before + 1); assert.equal((await g.smart.sources(1)).meals, 1);
  assert.equal((await g.smart.build(mealsFromDiet(S, { from: '2026-12-17', days: 3 }))).rows.length, 0, 'already listed is skipped');
  await r.undo(); assert.equal((await g.linesOf(1)).reduce((s, x) => s + remaining(x), 0), before);
});
test('staples: top-up adds low things once; usuals are bought often and in no cycle', async () => {
  const { g } = await makeGrocery(); await g.ensureWeek(1);
  const s = await g.saveProduct({ name: 'Oats', store: 'Market', purchaseUnit: 'g', purchaseQty: 500 }), id = s.product.id; await g.editPantry(id, 'onHand', 10);
  assert.ok((await g.staples.low()).some((x) => x.productId === id));
  const r = await g.staples.topUp([id]); assert.equal(r.count, 1); assert.equal((await g.staples.topUp([id])).count, 0); assert.ok(!(await g.staples.low()).some((x) => x.productId === id));
  await r.undo();
  for (let w = 2; w <= 7; w++) { await g.ensureWeek(w); await g.addLine({ productId: id, week: w, qty: 1, id: 'u' + w }); const x = (await g.linesOf(w)).find((l) => l.productId === id); await g.tick(x.id); await g.store.create('shopWeeks', { week: w, completed: true }, { id: String(w) }); }
  const u = await g.staples.usuals(); assert.deepEqual(u.find((x) => x.productId === id).count, 6);
});
test('stores: own aisle order, rename and assign, grouped list in that order', async () => {
  const { g } = await makeGrocery(); await g.ensureWeek(1); const [first] = await g.stores.list(); assert.ok(first.sections.length >= 9);
  const moved = await g.stores.move(first.name, 'Dairy', -1); assert.ok(moved.msg); assert.ok((await g.stores.order(first.name)).indexOf('Dairy') < 2);
  await g.stores.add('Bulk Club'); const line = (await g.linesOf(1))[0];
  await g.stores.assignLine(line.id, 'Bulk Club'); let gr = await g.stores.grouped(1); assert.ok(gr.find((x) => x.store === 'Bulk Club'));
  const r = await g.stores.rename('Bulk Club', 'Warehouse'); gr = await g.stores.grouped(1); assert.ok(gr.find((x) => x.store === 'Warehouse')); await r.undo(); assert.ok((await g.stores.grouped(1)).find((x) => x.store === 'Bulk Club'));
  await g.stores.assign(line.productId, 'Market'); assert.equal((await g.product(line.productId)).store, 'Market');
});
test('use it up, freezer and lunchbox', async () => {
  const { g } = await makeGrocery(); const a = await g.saveProduct({ name: 'Spinach', purchaseUnit: 'g', purchaseQty: 200, store: 'Market' }), id = a.product.id;
  await g.editPantry(id, 'onHand', 200); await g.editPantry(id, 'expiry', '2026-12-18');
  assert.equal((await g.useUp.first())[0].place, 'Fridge'); const ideas = await g.useUp.ideas([{ id: 'r', name: 'Spinach dal', items: [{ name: 'Spinach' }] }]); assert.equal(ideas[0].uses[0], 'Spinach'); assert.equal(ideas[0].allergens, 'unchecked');
  const people = [{ id: 'k', name: 'Leo', allergies: [{ allergen: 'peanuts', strength: 'allergy' }] }];
  assert.equal((await g.useUp.ideas([{ id: 'r', name: 'Spinach dal', items: [{ name: 'Spinach' }, { name: 'Mystery paste' }] }], { people }))[0].allergens, 'unknown', 'no label data is never "none found"');
  await g.useUp.freeze(id); assert.equal((await g.pantryMap())[id].expiry, '2027-03-17'); assert.equal((await g.useUp.first()).length, 0);
  await g.lunch.setKids(['A', 'B']); await g.lunch.set(4, [id]); const m = await g.lunch.meals('2026-12-17'); assert.equal(m.length, 1); assert.equal(m[0].items[0].qty, 2);
});
test('Cook: a meal for the other person needs their edit right (R-9)', async () => {
  const S = { foods: [], profiles: { me: { name: 'Alex' }, you: { name: 'Sam' } }, recipes: [{ id: 'r', name: 'Dal', items: [] }], meals: [{ id: 'm', profileId: 'me', slot: 'Lunch', recipeIds: ['r'] }] };
  const calls = []; const diet = { state: async () => S, mealCreate: async ({ person, slot, recipeIds }) => { calls.push([person, slot, recipeIds]); S.meals.push({ id: 'm2', profileId: person, slot, recipeIds: [] }); return { ok: true, id: 'm2' }; }, addRecipe: async () => {}, removeRecipe: async () => {} };
  const no = createCook({ diet, today: () => '2026-12-17', hour: () => 12, me: 'me', canEditPartner: () => false }); assert.match((await no.createMeal('you')).error, /not shared/); assert.equal(calls.length, 0);
  const yes = createCook({ diet, today: () => '2026-12-17', hour: () => 12, me: 'me', canEditPartner: () => true }); assert.equal((await yes.createMeal('you')).msg, 'Lunch made for Sam'); assert.deepEqual(calls, [['you', 'Lunch', ['r']]]);
  assert.match((await yes.addRecipe('you', '')).error, /Pick/); assert.ok((await yes.addRecipe('you', 'r')).msg);
});
