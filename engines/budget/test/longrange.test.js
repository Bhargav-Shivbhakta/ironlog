// Long-range projection (rating gap 9). Made-up money.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { project, milestones } from '../longrange.js';

const empty = () => ({ transactions: [], categories: [], accounts: [], investments: [], debts: [], income: [], bills: [], recurring: [] });
const book = (bal) => ({ personal: { ...empty(), accounts: [{ id: 'a', name: 'Savings', type: 'Savings', balance: bal }] }, shared: empty(), prefs: { acct: {} } });
test('saving a set amount each month at 0% growth adds up exactly; growth adds on top', () => {
  const p = project(book(1000), '2026-12-14', 'me', { years: 10, growth: 0, monthly: 100 });
  assert.equal(p.rows[0].value, 2200); assert.equal(p.rows[9].value, 13000); assert.equal(p.rows[9].growth, 0);
  const g = project(book(1000), '2026-12-14', 'me', { years: 10, growth: 4, monthly: 100 }); assert.ok(g.rows[9].value > 13000); assert.equal(g.rows[9].saved, 12000);
  assert.equal(Math.round(project(book(1000), '2026-12-14', 'me', { years: 1, growth: 4, monthly: 0 }).rows[0].value), 1040);
  assert.deepEqual(milestones(g).map((r) => r.year), [5, 10]); assert.equal(project(book(0), '2026-12-14', 'me', { years: 99, monthly: 1 }).rows.length, 60);
  assert.equal(project(book(0), '2026-12-14', 'me', { monthly: -50 }).monthly, 0); assert.equal(project(book(0), '2026-12-14', 'me', { growth: 50 }).growth, 12);
});
test('the target is a number of years of spending, and the year it is reached', () => {
  const b = book(0); b.personal.categories = [{ id: 'c', name: 'Food', budget: 100 }];
  const p = project(b, '2026-12-14', 'me', { years: 40, growth: 0, monthly: 1000, times: 25 });
  assert.equal(p.target, p.spending * 12 * 25); if (p.target > 0) assert.equal(p.reach, Math.ceil(p.target / 12000));
});
