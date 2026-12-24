// Settings v2: Calendar's weeks and month grids start on the first day of the week chosen in Language and region (engines/time/civil.js startOfWeek)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setWeekStart } from '../../time/civil.js';
import { monday, col, byWeek, monthCells, weekDays } from '../dates.js';

test('week start: Monday by default, Sunday or Saturday when chosen; the month grid and the day names turn with it', () => {
  setWeekStart('mon');
  assert.equal(monday('2026-12-10'), '2026-12-07'); assert.equal(monthCells('2026-12').filter((x) => !x).length, 1, 'Dec 1 2026 is a Tuesday: one blank before it');
  setWeekStart('sun');
  assert.equal(monday('2026-12-10'), '2026-12-06'); assert.equal(col('2026-12-06'), 0); assert.equal(col('2026-12-12'), 6);
  assert.equal(monthCells('2026-12').filter((x) => !x).length, 2, 'Sun, Mon blank before Tuesday the 1st');
  assert.deepEqual(byWeek(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']), ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  assert.deepEqual(weekDays('2026-12-10'), ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']);
  setWeekStart('sat'); assert.equal(monday('2026-12-10'), '2026-12-05'); assert.equal(byWeek(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])[0], 'Sat');
  setWeekStart('mon');
});
