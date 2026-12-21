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

test('no toast anywhere shows a raw ISO date or a 24-hour time', async () => {
  const { todo } = await device(); const RAW = /\d{4}-\d{2}-\d{2}|\b\d{1,2}:\d{2}\b(?!\s?[ap]m)/; const seen = [];
  const say = (r) => { if (r && r.msg) seen.push(r.msg); return r; };
  const a = say(await todo.add('Water plants friday 6pm')), id = todo.tasks()[0].id;
  say(await todo.add('Pay rent tomorrow')); say(await todo.addFull({ title: 'Plan trip', due: addDays(TODAY, 9), dueTime: '07:30' }));
  const ids = todo.tasks().map((t) => t.id);
  for (const d of [TODAY, addDays(TODAY, 1), addDays(TODAY, 2), addDays(TODAY, 40), '2027-03-05', null]) say(await todo.bulk('move', ids, d));
  say(await todo.bulk('done', ids.slice(0, 1))); say(await todo.bulk('list', ids.slice(1), null)); say(await todo.bulk('delete', ids.slice(2)));
  say(await todo.move(id, addDays(TODAY, 5), '18:00')); say(await todo.snooze(id, 60)); say(await todo.later(id, { date: addDays(TODAY, 2), time: '09:00' }));
  say(await todo.later(id, { date: TODAY, time: '13:05' })); say(await todo.moveSome([id], addDays(TODAY, 3)));
  const dg = todo.digest(); if (dg) for (const c of ['today', 'spread']) say(await todo.acceptDigest(c));
  assert.ok(seen.length >= 14, String(seen.length));
  for (const m of seen) assert.doesNotMatch(m, RAW, m);
  assert.ok(seen.some((m) => /^Moved 3 tasks to [A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}$/.test(m)), seen.join(' / '));
});
