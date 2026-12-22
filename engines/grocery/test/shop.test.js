import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';
import { tripView, finishTrip, sectionOrder } from '../shop.js';
import { parseList, planCapture, pickChoice, addCapture, candidates } from '../shop-capture.js';
import { sendStores, sendGroups, listText } from '../shop-send.js';

const item = (id, o) => ({ id, n: id, s: 'A', c: 'Pantry', q: 1, b: 0, p: 2, pp: null, rem: 1, done: false, pid: null, ...o });

test('shopping mode: store order, ticked items in the cart, running total over all stores', () => {
  const items = [item('milk', { c: 'Dairy', p: 4 }), item('onion', { c: 'Produce', q: 3, rem: 3, p: 1 }), item('bread', { c: 'Bakery', done: true, b: 1, rem: 0, pp: 3.5 }), item('paper', { s: 'B', done: true, b: 2, q: 2, rem: 0, p: 5 })];
  const v = tripView({ items, settings: {} });
  assert.equal(v.store, 'A'); assert.deepEqual(v.sections.map((s) => s.section), ['Produce', 'Dairy']); assert.deepEqual(v.cart.map((x) => x.id), ['bread']);
  assert.equal(v.spent, 13.5); assert.equal(v.toGo, 7); assert.equal(v.left, 2); assert.equal(v.bought, 2);
  assert.equal(tripView({ items, settings: {}, store: 'B' }).left, 0);
  assert.deepEqual(sectionOrder({ stores: [{ name: 'A', sections: ['Dairy', 'Produce'] }] }, 'A').slice(0, 2), ['Dairy', 'Produce']);
});

test('finish: next week, another store and drop; one Undo takes it all back', async () => {
  const { g } = await makeGrocery();
  await g.ensureWeek(1); await g.addLine({ name: 'Kiwi', week: 1 }); await g.addLine({ name: 'Mint', week: 1 });
  const before = await g.linesOf(1), open = before.filter((x) => x.plannedQty > (x.purchasedQty || 0));
  assert.ok(open.length >= 3);
  const week2 = (await g.ensureWeek(2, { preview: true })).lines.length;
  const r = await finishTrip(g, 1, [{ id: open[0].id, to: 'store:Bulk Club' }, { id: open[1].id, to: 'drop' }]);
  assert.ok(r.msg && !r.error, r.error);
  assert.equal((await g.weeks()).find((w) => w.week === 1).completed, true);
  assert.ok((await g.linesOf(2)).some((x) => x.atStore === 'Bulk Club'), 'moved to the other store');
  await g.undo();
  assert.equal(((await g.weeks()).find((w) => w.week === 1) || {}).completed || false, false);
  assert.ok((await g.linesOf(2)).length <= week2 + before.length);
  assert.ok(!(await g.linesOf(2)).some((x) => x.atStore === 'Bulk Club' && !x.deleted), 'undone');
});

test('a pasted list: one item a line, bullets, counts, measures, headings and links', () => {
  const l = parseList('Shopping:\n- Milk\n- 2 dozen eggs\n[ ] onions x3\n1. 500 g chicken thighs\n2 cans coconut milk\n½ lemon\nhttps://example.com/r\n\nbread, apples 6 and rice');
  assert.deepEqual(l.map((x) => [x.name, x.qty, x.note]), [['Milk', 1, ''], ['Eggs', 2, 'dozen'], ['Onions', 3, ''], ['Chicken thighs', 1, '500 g'], ['Coconut milk', 2, 'cans'], ['Lemon', 1, ''], ['Bread', 1, ''], ['Apples', 6, ''], ['Rice', 1, '']]);
  assert.equal(parseList('a\n'.repeat(500)).length, 100);
});

test('check what we read: choices, allergens unticked, have plenty skipped, on the list', () => {
  const products = [{ id: 'c1', name: 'Cheddar cheese', category: 'food', allergens: [], mayContain: [], allergenSource: 'label' }, { id: 'c2', name: 'Cream cheese', category: 'food', allergens: [], allergenSource: 'label' },
    { id: 'pb', name: 'Peanut butter', category: 'food', allergens: ['peanuts'], allergenSource: 'label' }, { id: 'r', name: 'Rice', category: 'food', allergens: [], allergenSource: 'label', purchaseQty: 1 }, { id: 'e', name: 'Eggs', category: 'food', allergens: [], allergenSource: 'label' }];
  const people = [{ id: 'l', name: 'Leo', allergies: [{ allergen: 'peanuts', strength: 'allergy' }] }], ctx = { products, people, pantry: { r: { onHand: 1 } }, lines: [{ pid: 'e', rem: 1 }] };
  const rows = planCapture(parseList('cheese\npeanut butter\nrice\negg\nsoap\npeanuts'), ctx);
  assert.deepEqual(rows.map((r) => r.picked), [true, false, false, false, true, false]);
  assert.equal(rows[0].choices.length, 2); assert.equal(rows[1].warn, 'Peanuts · Leo'); assert.ok(rows[2].have); assert.ok(rows[3].onList); assert.match(rows[5].warn, /Leo/);
  assert.equal(pickChoice(rows[0], 'c2', ctx).name, 'Cream cheese');
  assert.deepEqual(candidates('ch', products), []);
});

test('adding the checked rows is one Undo', async () => {
  const { g } = await makeGrocery();
  await g.ensureWeek(1);
  const n = (await g.linesOf(1)).length;
  const r = await addCapture(g, [{ picked: true, name: 'Dragon fruit', qty: 2 }, { picked: false, name: 'No', qty: 1 }, { picked: true, name: 'Kiwi', qty: 1 }]);
  assert.equal(r.msg, 'Added 2 items'); assert.equal((await g.linesOf(1)).length, n + 2);
  await g.undo(); assert.equal((await g.linesOf(1)).length, n);
  assert.ok((await addCapture(g, [])).error);
});

test('send: one store, open lines only, names and counts, no prices', () => {
  const items = [item('Milk', { c: 'Dairy' }), item('Onions', { c: 'Produce', rem: 3, q: 3 }), item('Done', { done: true }), item('Paper', { s: 'B' })];
  assert.deepEqual(sendStores(items), [{ name: 'A', left: 2 }, { name: 'B', left: 1 }]);
  assert.equal(listText({ store: 'A', when: 'Sat 26 Dec', groups: sendGroups({ items, settings: {}, store: 'A' }) }), 'A · Sat 26 Dec\n\nProduce\n- 3 × Onions\n\nDairy\n- Milk');
});
