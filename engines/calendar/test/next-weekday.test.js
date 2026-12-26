// Launch A14 (2026-12-26): a break that moved "the next Friday" by a day (parse.js nextWd) went unseen. Weekday words land on the right day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../parse.js';

const on = (text, today) => parseEvent(text, { today, nowMin: 600 }).draft.date;
test('"next Fri" and "every Friday" from a Saturday: Friday 1 January', () => {
  assert.equal(on('Dinner next Fri 7pm', '2026-12-26'), '2027-01-01');
  assert.equal(on('Yoga every Friday', '2026-12-26'), '2027-01-01'); assert.equal(on('Yoga every Friday', '2026-12-28'), '2027-01-01');
});
test('a repeat starts on the next such weekday, never today', () => {
  assert.equal(on('Standup every Monday 9am', '2026-12-26'), '2026-12-28'); assert.equal(on('Standup every Monday 9am', '2026-12-28'), '2027-01-04');
  assert.equal(on('Swim every Sat', '2026-12-26'), '2027-01-02'); assert.equal(on('Swim every Sun', '2026-12-26'), '2026-12-27');
});
