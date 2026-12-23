// Rating gaps 2026-12-23: snooze limit and "get louder" per reminder (gap 7), world clock depth (gap 8), the morning briefing (gap 5). Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './wiring.js';
import * as AL from '../alarms.js';
import { nextShift, shiftWords, depth } from '../cities.js';
import { morning } from '../brief.js';

test('snooze limit: 2 snoozes, then only Stop; the count starts again after Stop', async () => {
  const E = await setup();
  await E.saveAlarm({ time: '6:30', label: 'Up', days: [0, 1, 2, 3, 4, 5, 6], snoozeMax: 2, ramp: true, brief: true });
  const a = E.alarms()[0]; assert.equal(a.snoozeMax, 2); assert.equal(a.ramp, true); assert.equal(a.brief, true);
  E.advance(31); await E.tick(); assert.ok(E.ringing());
  assert.equal((await E.snooze(5)).msg, 'Snoozed 5 min'); assert.equal(AL.snoozeLeftText(E.alarms()[0]), '1 snooze left');
  E.advance(6); await E.tick(); assert.ok(E.ringing(), 'rings after the first snooze');
  await E.snooze(5); assert.equal(AL.snoozeLeftText(E.alarms()[0]), 'No snoozes left');
  E.advance(6); await E.tick(); assert.ok(E.ringing());
  const r = await E.snooze(5); assert.equal(r.error, 'limit'); assert.ok(E.ringing(), 'still ringing: a refused snooze does not silence it');
  await E.stopRing(); assert.equal(E.alarms()[0].snoozes, undefined, 'Stop starts the count again');
  assert.equal(AL.canSnooze(E.alarms()[0]), true);
});
test('snooze limit: undo of a snooze puts the count back; no limit stays unlimited', async () => {
  const E = await setup();
  await E.saveAlarm({ time: '6:30', label: 'Up', days: [], snoozeMax: 1 }); E.advance(31); await E.tick();
  const z = await E.snooze(5); assert.equal(E.alarms()[0].snoozes, 1); await z.undo(); assert.equal(E.alarms()[0].snoozes, undefined);
  assert.equal(AL.snoozesLeft({}), Infinity); assert.equal(AL.snoozeLeftText({}), '');
  assert.equal(AL.normalise({ time: '7:00', snoozeMax: 9 }).alarm.snoozeMax, undefined, 'only 1, 2 or 3');
  assert.equal(AL.normalise({ time: '7:00', snoozeMax: null, ramp: false, brief: false }, { time: '07:00', snoozeMax: 2, ramp: true, brief: true }).alarm.snoozeMax, undefined, 'No limit clears it');
});
test('world depth: the next clock change in 3 zones, and none where there is none', () => {
  const sh = nextShift('Europe/London', Date.parse('2027-03-20T12:00:00Z'));
  assert.equal(sh.date, '2027-03-28'); assert.equal(sh.minutes, 60); assert.equal(shiftWords(sh), 'Clocks go forward 1 h on Sun 28 Mar');
  assert.equal(new Date(sh.at).toISOString().slice(0, 16), '2027-03-28T01:00');
  assert.equal(shiftWords(nextShift('America/Los_Angeles', Date.parse('2027-10-30T00:00:00Z'))), 'Clocks go back 1 h on Sun 7 Nov');
  assert.equal(shiftWords(nextShift('Australia/Sydney', Date.parse('2027-03-30T00:00:00Z'))), 'Clocks go back 1 h on Sun 4 Apr');
  assert.equal(nextShift('Asia/Kolkata', Date.parse('2027-03-20T12:00:00Z')), null);
  assert.equal(nextShift('Europe/London', Date.parse('2027-01-10T12:00:00Z')), null, 'more than two weeks away is not shown');
  assert.equal(shiftWords(nextShift('Australia/Lord_Howe', Date.parse('2027-03-30T00:00:00Z'))), 'Clocks go back 30 min on Sun 4 Apr');
});
test('world depth: sunrise and sunset in the city\'s own time, polar days in words', () => {
  const d = depth({ tz: 'Europe/London', lat: 51.5, lon: -0.13 }, Date.parse('2026-12-21T12:00:00Z'));
  assert.match(d.sunText, /^Sunrise 08:0\d, sunset 15:5\d$/);
  assert.equal(depth({ tz: 'Europe/London', lat: 51.5, lon: -0.13 }, Date.parse('2026-12-21T12:00:00Z'), { use24: false }).sunrise.endsWith('AM'), true);
  assert.equal(depth({ tz: 'Arctic/Longyearbyen', lat: 78.2, lon: 15.6 }, Date.parse('2026-12-21T12:00:00Z')).sunText, 'No sunrise today');
  assert.equal(depth({ tz: 'Arctic/Longyearbyen', lat: 78.2, lon: 15.6 }, Date.parse('2026-06-21T12:00:00Z')).sunText, 'Sun up all day');
  assert.equal(depth({ tz: 'Asia/Tokyo' }, Date.parse('2026-12-21T12:00:00Z')).sunText, '', 'no place, no sun line');
});
test('briefing: the day\'s first blocks, sleep and done left out, words to read aloud', async () => {
  const blocks = [{ id: 'b2', start: '09:00', activity: 'Deep work' }, { id: 'b0', start: '06:00', activity: 'Sleep', category: 'sleep' }, { id: 'b1', start: '07:00', activity: 'Breakfast' }, { id: 'b3', start: '07:30', activity: 'Walk', done: true }];
  const b = morning({ blocks, nowMin: 400, dayLong: 'Wednesday 23 December', next: { text: 'Reminder tomorrow 06:30' } });
  assert.equal(b.title, 'Good morning'); assert.deepEqual(b.items.map((i) => i.title), ['Breakfast', 'Deep work']);
  assert.equal(b.speech, 'Good morning. It is Wednesday 23 December. First up: Breakfast at 07:00. Then Deep work at 09:00. Next reminder: Reminder tomorrow 06:30.');
  assert.equal(morning({ blocks: [], nowMin: 800 }).lines[0], 'Nothing is planned yet today.');
  assert.equal(morning({ blocks: [{ start: '13:00', title: 'Lunch' }], nowMin: 400, use24: false }).items[0].time, '1:00 PM');
  const E = await setup({ deps: { schedule: { blocks: async () => blocks, tick: async () => {} } } });
  const r = await E.briefing({ dayLong: 'Monday 14 December' }); assert.deepEqual(r.items.map((i) => i.title), ['Breakfast', 'Deep work']);
  const none = await setup({ deps: {} }); assert.equal((await none.briefing()).items.length, 0, 'no Schedule: still a calm screen');
});
test('wake reminder from the first block shows the day when stopped', async () => {
  const E = await setup({ deps: { schedule: { blocks: async () => [{ id: 'b', start: '08:00', activity: 'Work' }], tick: async () => {} } } });
  await E.wakeAlarm(); const a = E.alarms().find((x) => /^wake:/.test(x.link || '')); assert.ok(a && a.brief && a.ramp);
});
