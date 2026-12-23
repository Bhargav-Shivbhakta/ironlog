// Planning the month (rating gap 3): suggested budgets from the last 3 months, fixed or flexible, flexible left, sinking funds. Made-up money.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestBudgets, flexLeft, sinkingFunds, sinkingTotal, roundUp } from '../plan.js';

const tx = (id, cat, amount, date, o = {}) => ({ id, type: 'expense', categoryId: cat, amount, date, ...o });
const book = () => ({
  personal: { categories: [{ id: 'r', name: 'Rent', budget: 1200 }, { id: 'f', name: 'Dining out', budget: 150 }, { id: 'n', name: 'New hobby', budget: 0 }, { id: 'z', name: 'Unused', budget: 0 }], incomeCats: [],
    transactions: [tx('1', 'r', 1200, '2026-09-01'), tx('2', 'r', 1200, '2026-10-01'), tx('3', 'r', 1200, '2026-11-01'),
      tx('4', 'f', 80, '2026-09-12'), tx('5', 'f', 210, '2026-10-12'), tx('6', 'f', 140, '2026-11-20'), tx('7', 'f', 60, '2026-12-03'),
      tx('8', 'n', 40, '2026-11-02'), tx('9', 'f', 999, '2026-11-25', { status: 'review' })],
    bills: [{ id: 'b1', name: 'Car insurance', amount: 600, freq: 'yearly', nextDue: '2027-03-01' }, { id: 'b2', name: 'Water', amount: 90, freq: 'quarterly', nextDue: '2027-01-10' }, { id: 'b3', name: 'Phone', amount: 30, freq: 'monthly' }] },
  shared: { categories: [], incomeCats: [], transactions: [], bills: [] },
});
const T = '2026-12-14';
test('suggestions come from the last three full months; rent is fixed, dining out flexible, one month is new', () => {
  const s = Object.fromEntries(suggestBudgets(book(), T).map((x) => [x.id, x]));
  assert.deepEqual(s.r.months, [1200, 1200, 1200]); assert.equal(s.r.kind, 'fixed'); assert.equal(s.r.suggested, 1200); assert.equal(s.r.change, 0);
  assert.deepEqual(s.f.months, [80, 210, 140]); assert.equal(s.f.avg, 143.33); assert.equal(s.f.kind, 'flexible'); assert.equal(s.f.suggested, 150);   // the review item is not counted
  assert.equal(s.n.kind, 'new'); assert.equal(s.n.suggested, 15); assert.equal(s.z, undefined);
  assert.deepEqual(suggestBudgets(book(), T).map((x) => x.id), ['r', 'f', 'n']);
});
test('flexible left counts only flexible categories with a budget', () => {
  assert.deepEqual(flexLeft(book(), T), { budget: 150, spent: 60, left: 90 });
});
test('sinking funds: what to set aside a month for bills that are not monthly, soonest first', () => {
  const f = sinkingFunds(book(), T);
  assert.deepEqual(f.map((x) => x.name), ['Water', 'Car insurance']);
  assert.equal(f[1].perMonth, 50); assert.equal(f[1].monthsTo, 3); assert.equal(f[1].catchUp, 200); assert.equal(f[0].perMonth, 30);
  assert.equal(sinkingTotal(f), 80); assert.deepEqual(sinkingFunds({ personal: { bills: [] }, shared: {} }, T), []);
});
test('round numbers a little above', () => { assert.equal(roundUp(143.33), 150); assert.equal(roundUp(901), 910); assert.equal(roundUp(1201), 1250); assert.equal(roundUp(2301), 2350); assert.equal(roundUp(0), 0); assert.equal(roundUp(5), 5); });
