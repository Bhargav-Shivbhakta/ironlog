import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBudgetAdapter } from './adapters/budget.js';

// a book with made-up numbers, as the Budget engine gives it
const h = (book, settings = {}) => ({ today: () => '2026-12-21', me: () => 'a', engine: async () => ({ book: async () => book, settings: async () => settings }) });
const side = (categories = [], transactions = []) => ({ categories, transactions });
const spend = (categoryId, amount, date = '2026-12-05') => ({ id: categoryId + amount + date, type: 'expense', categoryId, amount, date });

test('budget left this month: the food limit minus what was spent this month', async () => {
  const b = { personal: side([{ id: 'g', name: 'Groceries', budget: 0 }], [spend('g', 114), spend('g', 50, '2026-11-20')]), shared: side() };
  assert.deepEqual(await createBudgetAdapter(h(b, { food: { limit: 400 } })).monthLeft(), { hasLimit: true, limit: 400, spent: 114, left: 286 });
});
test('budget left this month: with no food limit, the Groceries budget; with neither, hasLimit is false', async () => {
  const b = { personal: side([{ id: 'g', name: 'Groceries', budget: 100 }], [spend('g', 120)]), shared: side() };
  assert.deepEqual(await createBudgetAdapter(h(b)).monthLeft(), { hasLimit: true, limit: 100, spent: 120, left: -20 });
  assert.equal((await createBudgetAdapter(h({ personal: side(), shared: side() })).monthLeft()).hasLimit, false);
});
