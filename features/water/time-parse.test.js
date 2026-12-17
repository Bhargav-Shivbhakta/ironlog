import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTime, nextFreeSlot } from './time-parse.js';
test('times the plan field accepts', () => {
  for (const [s, m] of [['14:00', 840], ['1400', 840], ['2pm', 840], ['2:30 pm', 870], ['7', 420], ['12am', 0], ['12pm', 720], ['14h30', 870], ['23:59', 1439]]) assert.equal(parseTime(s), m, s);
  for (const s of ['', 'abc', '25:00', '13pm', '0pm', '9:75']) assert.ok(Number.isNaN(parseTime(s)), s);
});
test('next free half hour', () => {
  assert.equal(nextFreeSlot(790, []), '14:00'); assert.equal(nextFreeSlot(790, [840]), '14:30'); assert.equal(nextFreeSlot(1430, []), '23:30');
});
