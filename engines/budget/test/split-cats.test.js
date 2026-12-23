// One transaction split across categories (rating gap 2): the parts are checked, kept on edit only while they still fit, and every total counts each part in its own category. Made-up money.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTxn, applyEdit, splitParts } from '../txn.js';
import { categorySpend, categoryChart } from '../month.js';
import { foodSpent } from '../food.js';
import { search } from '../find.js';
import { aggregate } from '../reviews.js';
import { catParts, inCat } from '../core.js';

const T = '2026-12-14', opt = { today: T, id: 't1', now: 1 };
test('parts: empty rows dropped, the same category merged, they must add up; fewer than two is no split', () => {
  assert.deepEqual(splitParts([{ categoryId: 'g', amount: '60' }, { categoryId: 'h', amount: '25.5' }, { categoryId: 'g', amount: 4.5 }, { categoryId: '', amount: 3 }, { categoryId: 'x', amount: 0 }], 90), { parts: [{ categoryId: 'g', amount: 64.5 }, { categoryId: 'h', amount: 25.5 }], top: 'g' });
  assert.equal(splitParts([{ categoryId: 'g', amount: 50 }, { categoryId: 'h', amount: 30 }], 90).error, 'The parts must add up to the total');
  assert.deepEqual(splitParts([{ categoryId: 'g', amount: 90 }], 90), { parts: null });
  const r = buildTxn({ amount: '90', categoryId: 'h', parts: [{ categoryId: 'g', amount: 60 }, { categoryId: 'h', amount: 30 }] }, opt);
  assert.equal(r.txn.categoryId, 'g'); assert.equal(r.txn.parts.length, 2);                                     // shown under the biggest part
  assert.equal(buildTxn({ amount: '90', categoryId: 'g', parts: [{ categoryId: 'g', amount: 10 }, { categoryId: 'h', amount: 10 }] }, opt).error, 'The parts must add up to the total');
});
test('an edit keeps the split while the total and category stand; a new total or category drops it; null removes it', () => {
  const t = buildTxn({ amount: '90', categoryId: 'g', parts: [{ categoryId: 'g', amount: 60 }, { categoryId: 'h', amount: 30 }] }, opt).txn;
  assert.equal(applyEdit(t, { amount: '90', categoryId: 'g', note: 'Market' }, { today: T }).txn.parts.length, 2);
  assert.equal(applyEdit(t, { amount: '95', categoryId: 'g' }, { today: T }).txn.parts, undefined);
  assert.equal(applyEdit(t, { amount: '90', categoryId: 'h' }, { today: T }).txn.parts, undefined);
  assert.equal(applyEdit(t, { amount: '90', categoryId: 'g', parts: null }, { today: T }).txn.parts, undefined);
  assert.equal(applyEdit(t, { amount: '90', categoryId: 'g', parts: [{ categoryId: 'g', amount: 45 }, { categoryId: 'h', amount: 45 }] }, { today: T }).txn.parts[1].amount, 45);
});
const book = () => ({
  personal: { categories: [{ id: 'g', name: 'Groceries', budget: 300 }, { id: 'h', name: 'Household', budget: 100 }], incomeCats: [], transactions: [
    { id: 'a', type: 'expense', amount: 90, categoryId: 'g', parts: [{ categoryId: 'g', amount: 60 }, { categoryId: 'h', amount: 30 }], date: '2026-12-10', note: 'Market' },
    { id: 'b', type: 'expense', amount: 20, categoryId: 'h', date: '2026-12-11', note: 'Bulbs' }] },
  shared: { categories: [{ id: 's', name: 'Shared groceries' }, { id: 'u', name: 'Utilities' }], incomeCats: [], transactions: [
    { id: 'c', type: 'expense', amount: 100, categoryId: 's', who: 'ann', owedAmount: 50, splitMethod: 'half', parts: [{ categoryId: 's', amount: 80 }, { categoryId: 'u', amount: 20 }], date: '2026-12-12', note: 'Shop' }] },
});
test('every total counts each part in its own category, your share in proportion', () => {
  const b = book(), tx = b.personal.transactions;
  assert.equal(categorySpend(tx, 'g', '2026-12'), 60); assert.equal(categorySpend(tx, 'h', '2026-12'), 50);
  assert.deepEqual(catParts(tx[1]), [{ categoryId: 'h', amount: 20 }]); assert.equal(inCat(tx[0], 'h'), 30);
  const ch = Object.fromEntries(categoryChart(b, T).map((r) => [r.name, r.amount])); assert.equal(ch.Groceries, 60); assert.equal(ch.Household, 50); assert.equal(ch['Shared groceries'], 80); assert.equal(ch.Utilities, 20);
  const mine = Object.fromEntries(categoryChart(b, T, 'ann').map((r) => [r.name, r.amount])); assert.equal(mine['Shared groceries (shared)'], 40); assert.equal(mine['Utilities (shared)'], 10);
  assert.equal(foodSpent(tx, ['g']), 60); assert.equal(foodSpent(tx, ['h']), 50);
  assert.deepEqual(search(b, { cats: ['h'] }).rows.map((r) => r.id).sort(), ['a', 'b']);
  const agg = aggregate(b, 'ann')['2026-12']; assert.equal(agg.cats['personal:g'], 60); assert.equal(agg.cats['personal:h'], 50); assert.equal(Math.round(agg.cats['shared:u'] * 100) / 100, 10);
});
