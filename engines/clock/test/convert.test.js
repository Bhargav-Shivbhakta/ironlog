import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callTimes } from '../convert.js';

const HOME = 'Europe/London', paris = { id: 'p', label: 'Paris', tz: 'Europe/Paris' }, tokyo = { id: 't', label: 'Tokyo', tz: 'Asia/Tokyo' }, ny = { id: 'n', label: 'New York', tz: 'America/New_York' };
const at = (h, m = 0) => Date.UTC(2026, 11, 22, h, m);      // London is on UTC in December

test('good time to call: in my own minutes, from now to the end of my calling day, for cities awake then', () => {
  const r = Object.fromEntries(callTimes({ ms: at(14), home: HOME, cities: [paris, tokyo, ny, { id: 'h', label: 'London', tz: HOME }] }).map((x) => [x.label, x]));
  assert.deepEqual([r.Paris.from, r.Paris.to, r.Paris.now, r.Paris.allDay], [14 * 60, 20 * 60 + 30, true, false]);
  assert.deepEqual([r['New York'].from, r['New York'].now], [14 * 60, true]);
  assert.equal(r.Tokyo, undefined);             // 23:00 there now, and not 08:00 again until 23:00 here
  assert.equal(r.London, undefined);
});
test('good time to call: a city that wakes later says from when, and after my calling day there is nothing', () => {
  const [r] = callTimes({ ms: at(9), home: HOME, cities: [ny] });
  assert.deepEqual([r.from, r.to, r.now], [13 * 60, 21 * 60 + 30, false]);
  assert.deepEqual(callTimes({ ms: at(22), home: HOME, cities: [paris] }), []);
});
