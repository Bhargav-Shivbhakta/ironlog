// Toasts say "Tomorrow 6 pm" and "Fri 20 Dec", never a raw date key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device, TODAY } from './helpers.js';
import { whenWords, timeShort, addDays } from '../dates.js';

test('whenWords and timeShort', () => {
  assert.equal(timeShort('18:00'), '6 pm'); assert.equal(timeShort('00:05'), '12:05 am'); assert.equal(timeShort('12:30'), '12:30 pm'); assert.equal(timeShort(null), '');
  assert.equal(whenWords(TODAY, TODAY, '09:00'), 'Today 9 am');
  assert.equal(whenWords(addDays(TODAY, 1), TODAY, '18:00'), 'Tomorrow 6 pm');
  assert.equal(whenWords('2026-12-18', '2026-12-14'), 'Fri 18 Dec');
  assert.equal(whenWords('2027-01-02', '2026-12-14'), 'Sat 2 Jan 2027');
  assert.equal(whenWords(addDays(TODAY, 1), TODAY, null, true), 'tomorrow');
});

test('toasts never show a raw date key', async () => {
  const { todo } = await device(); const RAW = /\d{4}-\d{2}-\d{2}|\b\d{2}:\d{2}\b/;
  let r = await todo.add('Call Sam friday 6pm'); assert.match(r.msg, /^Added "Call Sam" · (Today|Tomorrow|[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}) 6 pm$/); assert.doesNotMatch(r.msg, RAW);
  const id = todo.tasks()[0].id;
  r = await todo.move(id, addDays(TODAY, 1), '18:00'); assert.equal(r.msg, 'Moved to tomorrow 6 pm: Call Sam');
  r = await todo.move(id, addDays(TODAY, 6)); assert.doesNotMatch(r.msg, RAW); assert.match(r.msg, /^Moved to [A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}: /);
  r = await todo.move(id, null); assert.equal(r.msg, 'Moved to someday: Call Sam');
  r = await todo.later(id, { date: addDays(TODAY, 3), time: '14:30' }); assert.doesNotMatch(r.msg, RAW); assert.match(r.msg, /^Moved to [A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2} 2:30 pm: /);
  r = await todo.later(id, { date: TODAY, time: '23:15' }); assert.equal(r.msg, 'Moved to 11:15 pm: Call Sam');
});
