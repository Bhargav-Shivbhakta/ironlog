// Cash-flow calendar (rating 2026-12-25). Made-up money.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cashMonth, monthKeys } from '../cashcal.js';

const empty = () => ({ transactions: [], categories: [], accounts: [], investments: [], debts: [], income: [], bills: [], recurring: [] });
const book = () => ({ personal: { ...empty(), accounts: [{ id: 'a', name: 'Checking', type: 'Checking', balance: 500 }], bills: [{ id: 'b1', name: 'Rent', amount: 900, dueDay: 1, freq: 'monthly', lastLoggedMonth: '2026-12' }, { id: 'b2', name: 'Phone', amount: 30, dueDay: 20, freq: 'monthly' }],
  income: [{ id: 'i', name: 'Pay', amount: 2000, frequency: 'Monthly', nextDate: '2026-12-28' }] }, shared: empty(), prefs: { acct: {} } });
test('this month: past days have no balance, each day after today moves it by what comes in and goes out', () => {
  const g = cashMonth(book(), '2026-12', '2026-12-14');
  assert.equal(g.cells.length, 31); assert.equal(g.cells[0].balance, null); assert.equal(g.cells[13].balance, 500);
  assert.equal(g.cells[19].out, 30); assert.equal(g.cells[19].balance, 470); assert.equal(g.cells[27].in, 2000); assert.equal(g.end, 2470);
  assert.deepEqual(g.lowest, { date: '2026-12-20', balance: 470 }); assert.equal(g.pad, 1);
});
test('a later month starts from the balance the days before it leave, and a day under zero is marked', () => {
  const b = book(); b.personal.income = []; const g = cashMonth(b, '2027-01', '2026-12-14');
  assert.equal(g.cells[0].out, 900); assert.equal(g.cells[0].balance, 500 - 30 - 900); assert.equal(g.cells[0].low, true);
  assert.deepEqual(monthKeys('2026-11-03', 4), ['2026-11', '2026-12', '2027-01', '2027-02']);
});
