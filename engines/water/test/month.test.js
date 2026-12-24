// Rating gap 9: the month calendar and the plain weekly recap. Made-up days.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid, monthsOf, weekRecap } from '../month.js';

const row = (date, ml, goal = 2000) => ({ date, ml, goal, pct: Math.round(ml / goal * 100) });
const rows = [row('2026-11-30', 2100), row('2026-12-01', 1000), row('2026-12-02', 2000), row('2026-12-07', 0), row('2026-12-08', 2500), row('2026-12-09', 500), row('2026-12-13', 2200), row('2026-12-14', 800), row('2026-12-15', 300)];
test('a month: blank cells before day 1 by the week start, a cell per day, days at goal counted to today', () => {
  const g = monthGrid(rows, '2026-12', '2026-12-15', 'mon');
  assert.equal(g.pad, 1); assert.equal(g.cells.length, 31); assert.equal(g.cells[1].hit, true); assert.equal(g.cells[0].pct, 50);
  assert.equal(g.cells[6].empty, true); assert.equal(g.cells[20].future, true); assert.equal(g.hits, 3); assert.equal(g.counted, 8);
  assert.equal(monthGrid(rows, '2026-12', '2026-12-15', 'sun').pad, 2); assert.equal(monthGrid(rows, '2027-02', '2027-02-01').cells.length, 28);
  assert.deepEqual(monthsOf(rows), ['2026-11', '2026-12']);
});
test('the weekly recap reads last week in plain words', () => {
  const r = weekRecap(rows, '2026-12-15', 'mon');
  assert.equal(r.last.from, '2026-12-07'); assert.equal(r.last.hits, 2); assert.equal(r.last.ml, 5200); assert.equal(r.last.best.date, '2026-12-08');
  assert.equal(r.line, 'Last week: 2 of 4 days at your goal.'); assert.equal(r.now.ml, 1100);
  assert.equal(weekRecap([], '2026-12-15').line, 'Nothing logged last week.');
});
