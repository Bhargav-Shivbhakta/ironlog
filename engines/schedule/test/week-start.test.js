// Settings v2: Schedule's weekly review covers the week from the person's first day (Language and region)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setWeekStart, startOfWeek, weekStartPref } from '../../time/civil.js';

test('startOfWeek follows setWeekStart, and a bad value keeps the last good one', () => {
  setWeekStart('sun'); assert.equal(startOfWeek('2026-12-10'), '2026-12-06'); assert.equal(weekStartPref(), 'sun');
  setWeekStart('nonsense'); assert.equal(weekStartPref(), 'sun');
  setWeekStart('mon'); assert.equal(startOfWeek('2026-12-10'), '2026-12-07');
});
