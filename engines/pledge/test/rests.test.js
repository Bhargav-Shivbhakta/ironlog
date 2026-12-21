// restsLeft counts rest days per calendar MONTH (not per year, not all-time).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restsLeft } from '../remind.js';

test('restsLeft: only rest days in the same month count', () => {
  const p = { restPerMonth: 2, rest: { '2026-11-03': 1, '2026-11-09': 1, '2026-12-02': 1 } };
  assert.equal(restsLeft(p, '2026-12-10'), 1, 'December has used one of two');
  assert.equal(restsLeft(p, '2026-11-20'), 0, 'November has used both');
  assert.equal(restsLeft(p, '2026-10-05'), 2, 'October has used none');
  assert.equal(restsLeft(p, '2027-12-10'), 2, 'same month of another year starts fresh');
});

test('restsLeft: never below zero, and the default comes from the rules', () => {
  assert.equal(restsLeft({ restPerMonth: 1, rest: { '2026-12-01': 1, '2026-12-02': 1 } }, '2026-12-15'), 0);
  assert.ok(restsLeft({}, '2026-12-15') >= 1);
});
