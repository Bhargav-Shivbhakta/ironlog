import test from 'node:test';
import assert from 'node:assert/strict';
import { typedTime } from './clock-input.js';

test('typed times: 12-hour and 24-hour input, stored as HH:MM', () => {
  const ok = { '6:30 pm': '18:30', '6.30pm': '18:30', '6:30PM': '18:30', '6:30 p.m.': '18:30', '6pm': '18:00', '6 pm': '18:00', '12 am': '00:00', '12:15 am': '00:15',
    '12 pm': '12:00', '12:45pm': '12:45', '11:59 pm': '23:59', '7am': '07:00', '7:05 a.m.': '07:05', '18:30': '18:30', '18.30': '18:30', '9:30': '09:30', '09:00': '09:00',
    '0:00': '00:00', '23:59': '23:59', '0930': '09:30', '1830': '18:30', ' 7:30 ': '07:30', '6h30': '06:30' };
  for (const [k, v] of Object.entries(ok)) assert.equal(typedTime(k), v, k);
});
test('typed times: what is not a time is refused', () => {
  for (const k of ['', '  ', null, undefined, '18', '24:00', '25:00', '7:60', '13 pm', '0 am', '13:30 pm', 'noon', 'abc', '6:3', '6:300', '2400', '1:2:3', '-1:00', '6 30'])
    assert.equal(typedTime(k), null, String(k));
});
