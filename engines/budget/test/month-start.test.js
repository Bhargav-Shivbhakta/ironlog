// Month starts on (Settings › Budget): the budget month runs from day N to the day before N of the next month; 1 is the calendar month.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setMonthStart, spendKey, spendRange, spendPos } from '../dates.js';
import { pace, paceAlert } from '../pace.js';

test('day 1: the calendar month, as before', () => {
  setMonthStart(1);
  assert.equal(spendKey('2026-12-31'), '2026-12'); assert.deepEqual(spendRange('2026-02'), { from: '2026-02-01', to: '2026-02-28', days: 28 });
  assert.deepEqual(pace({ limit: 310, spent: 100, today: '2026-12-10' }).days, 31);
});
test('payday on the 25th: Nov 25 to Dec 24 is December', () => {
  setMonthStart(25);
  assert.equal(spendKey('2026-11-25'), '2026-12'); assert.equal(spendKey('2026-12-24'), '2026-12'); assert.equal(spendKey('2026-12-25'), '2027-01');
  assert.deepEqual(spendRange('2026-12'), { from: '2026-11-25', to: '2026-12-24', days: 30 });
  const p = spendPos('2026-11-30'); assert.equal(p.day, 6); assert.equal(p.days, 30);
  const a = paceAlert({ limit: 300, spent: 100, today: '2026-11-29' }); assert.equal(a.alert, true); assert.equal(a.date, '2026-12-09', 'the alert date is a real date in the budget month');
  setMonthStart(1);
});
test('a start on the 2nd to the 15th is named for the month it starts in', () => {
  setMonthStart(10);
  assert.equal(spendKey('2026-12-10'), '2026-12'); assert.equal(spendKey('2026-12-09'), '2026-11');
  assert.deepEqual(spendRange('2026-12'), { from: '2026-12-10', to: '2027-01-09', days: 31 });
  setMonthStart(1);
});
