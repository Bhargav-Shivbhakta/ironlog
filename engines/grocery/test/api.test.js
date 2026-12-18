import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';
import { createCook } from '../cook-engine.js';
import { createBus } from '../../../core/bus/bus.js';
import { priceBook } from '../pricebook.js';
import { addDays } from '../../time/civil.js';

test('line.add and line.remove: a name in the catalogue links to its product, remove puts it back with one Undo', async () => {
  const { g } = await makeGrocery(); const before = (await g.linesOf((await g.settings()).activeWeek)).length;
  const a = await g.lineApi.add({ name: 'eggs', qty: 2 }); assert.ok(a.id); assert.equal(typeof a.undo, 'function');
  const w = (await g.settings()).activeWeek, l = (await g.linesOf(w)).find((x) => x.id === a.id); assert.ok(l); assert.ok(l.productId, 'matched to the eggs product');
  const n = await g.lineApi.add({ name: 'Dragon fruit', qty: 1 }); assert.equal((await g.line(n.id)).name, 'Dragon fruit');
  const r = await g.lineApi.remove(n.id); assert.equal(await g.line(n.id), null); await r.undo(); assert.ok(await g.line(n.id));
  assert.ok((await g.lineApi.add({ name: '   ' })).error); assert.ok((await g.lineApi.remove('nope')).error); assert.ok((await g.linesOf(w)).length >= before + 2);
});
test('stockIn: a bought list goes into the pantry, new names become products, one Undo takes it all out', async () => {
  const { g } = await makeGrocery(); const had = (await g.pantryMap())['p-eggs'];
  const r = await g.stockIn([{ name: 'Eggs', qty: 1 }, { name: 'Dragon fruit', qty: 3 }, { name: '', qty: 1 }]);
  assert.equal(r.count, 2); const pm = await g.pantryMap(), np = (await g.products()).find((p) => p.name === 'Dragon fruit'); assert.ok(np); assert.equal(pm[np.id].onHand, 3); assert.ok(pm[np.id].expiry, 'a use-by date is estimated');
  assert.ok(((pm['p-eggs'] || {}).onHand || 0) > ((had || {}).onHand || 0));
  await r.undo(); const after = await g.pantryMap(); assert.ok(!after[np.id] || !after[np.id].onHand); assert.equal((after['p-eggs'] || {}).onHand || 0, (had || {}).onHand || 0);
  assert.equal((await g.stockIn([])).count, 0); assert.equal((await g.stockIn(null)).count, 0);
});
test('cook.step: ticking a step on tells the bus with its text and recipe; ticking it off says nothing', async () => {
  const bus = createBus({ strict: false }), seen = []; bus.on('cook.step', (e) => seen.push(e.data)); const mem = {};
  const S = { foods: [], profiles: { me: { name: 'A' } }, recipes: [{ id: 'r1', name: 'Dal', servings: 2, method: 'Rinse the lentils\nSimmer 25 minutes', items: [] }], meals: [{ id: 'm1', profileId: 'me', slot: 'Dinner', time: '19:00', recipeIds: ['r1'] }] };
  const c = createCook({ bus, diet: { state: async () => S }, kv: { get: async (k) => mem[k], set: async (k, v) => { mem[k] = v; } }, today: () => '2026-12-17', hour: () => 18, me: 'me' });
  await c.model(); await c.step(1); await c.step(1); await c.step(0);
  assert.deepEqual(seen, [{ text: 'Simmer 25 minutes', recipeId: 'r1' }, { text: 'Rinse the lentils', recipeId: 'r1' }]);
  assert.equal(await createCook({ diet: { state: async () => S }, kv: { get: async () => null, set: async () => {} }, today: () => '2026-12-17', me: 'me' }).step(0), true, 'no bus: still works');
});
test('windowed reads give the same price book as reading every line, inside the window', async () => {
  const { g, store } = await makeGrocery(); const today = g.today(), ids = (await g.products()).slice(0, 3).map((p) => p.id);
  for (let i = 0; i < 40; i++) await store.create('shopLines', { week: 1 + (i % 30), productId: ids[i % 3], name: 'x', purchasedQty: 1, unitPrice: 1 + (i % 5), actualPrice: 1 + (i % 7), boughtAt: addDays(today, -i * 12) }, { id: 'old' + i });
  const win = await g.priceBook(), all = priceBook((await g.allLines()).filter((l) => l.boughtAt >= addDays(today, -400)), await g.products());
  assert.deepEqual(win, all); const old = (await g.boughtSince(addDays(today, -400))).length; assert.ok(old < (await g.allLines()).length, 'the old lines are not read');
});
