// Plan a time from Today (CEO 2026-12-23): free times from now on 15-minute marks, chips, where a drop lands, and the Plan button on a task row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { slotsFrom, chipTimes, timeAt, hhmm, freeRowsHTML } from './plan-time.js';
import { cardsHTML, model } from './day-cards.js';

test('free times: from now, on a 15-minute mark, long enough for the task', () => {
  const free = [{ start: 360, end: 390 }, { start: 420, end: 450 }, { start: 465, end: 540 }, { start: 600, end: 900 }];
  assert.deepEqual(slotsFrom(free, 0, 30).map((s) => hhmm(s.start)), ['06:00', '07:00', '07:45', '10:00']);
  assert.deepEqual(slotsFrom(free, 431, 30).map((s) => hhmm(s.start)), ['07:45', '10:00'], 'a free time that started is cut to now, and dropped if it no longer fits');
  assert.deepEqual(slotsFrom(free, 0, 60).map((s) => hhmm(s.start)), ['07:45', '10:00']); assert.deepEqual(slotsFrom([], 0), []);
  assert.deepEqual(chipTimes(slotsFrom(free, 0, 30)).map(hhmm), ['06:00', '07:00', '07:45']); assert.deepEqual(chipTimes([{ start: 600, end: 900 }]).map(hhmm), ['10:00', '12:00'], 'a long free time offers a later start too');
});
test('a drop: the top of a free time is its start, lower is later, snapped to 15 minutes, never so late the task runs past the end', () => {
  const s = { start: 600, end: 720 };
  assert.equal(hhmm(timeAt(s, 0)), '10:00'); assert.equal(hhmm(timeAt(s, 0.5)), '10:45'); assert.equal(hhmm(timeAt(s, 1)), '11:30'); assert.equal(hhmm(timeAt(s, 2)), '11:30');
  assert.equal(hhmm(timeAt({ start: 600, end: 630 }, 1)), '10:00'); assert.match(freeRowsHTML([s]), /data-pt-slot="0"/);
});
test('Needs you: a task row can be dragged and has Plan; other rows do not', () => {
  const d = { today: '2026-12-17', me: 'a', hour: 13, nowMin: 780, tasks: [{ id: 't1', title: 'Pay the plumber', due: '2026-12-16', est: 30 }], chores: [{ id: 'c1', title: 'Bins', late: 1 }], bills: [], blocks: [], free: [{ start: 900, end: 1050 }], workouts: [], history: [], samples: [], state: {}, owned: () => true, partnerName: '' };
  const h = cardsHTML(model(d)).join('');
  assert.match(h, /<li data-pt-task="t1" class="day-row"/); assert.match(h, /data-act="day\.plan\|t1" aria-label="Plan a time: Pay the plumber">Plan<\/button><\/span><\/li>/);
  assert.equal((h.match(/data-pt-task=/g) || []).length, 1);
});
