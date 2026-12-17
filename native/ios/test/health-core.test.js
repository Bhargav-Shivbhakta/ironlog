'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../bridge/health-core.js');

const TZ = 330; // +05:30 phone, to prove local-date handling is not UTC

test('localDateKey follows the phone time zone', () => {
  assert.equal(C.localDateKey('2026-12-16T20:00:00Z', 330), '2026-12-17');
  assert.equal(C.localDateKey('2026-12-16T20:00:00Z', 0), '2026-12-16');
  assert.equal(C.localDateKey('nope', 0), null);
});

test('sleep: overlapping sources are merged, not double counted', () => {
  const s = [
    { uuid: 'a', start: '2026-12-16T17:30:00Z', end: '2026-12-17T00:30:00Z', stage: 'asleep' },  // 7 h (Garmin)
    { uuid: 'b', start: '2026-12-16T18:00:00Z', end: '2026-12-17T00:00:00Z', stage: 'core' },    // fully inside (Watch)
  ];
  const r = C.sleepByNight(s, TZ);
  assert.deepEqual(Object.keys(r), ['2026-12-17']);
  assert.equal(r['2026-12-17'].hours, 7);
});

test('sleep: awake and inBed are ignored; stages add up; a short wake joins one night', () => {
  const s = [
    { uuid: '1', start: '2026-12-16T17:00:00Z', end: '2026-12-16T19:00:00Z', stage: 'core' },
    { uuid: '2', start: '2026-12-16T19:00:00Z', end: '2026-12-16T19:20:00Z', stage: 'awake' },
    { uuid: '3', start: '2026-12-16T19:20:00Z', end: '2026-12-16T22:20:00Z', stage: 'deep' },
    { uuid: '4', start: '2026-12-16T16:00:00Z', end: '2026-12-17T01:00:00Z', stage: 'inBed' },
  ];
  const r = C.sleepByNight(s, TZ);
  assert.equal(r['2026-12-17'].hours, 5);          // 2 h + 3 h, the 20 min awake and inBed not counted
  assert.equal(r['2026-12-17'].uuids.length, 2);
});

test('sleep: a night crossing midnight is one night keyed to the wake date; a nap is a separate block', () => {
  const s = [
    { uuid: 'n1', start: '2026-12-16T16:30:00Z', end: '2026-12-16T18:15:00Z', stage: 'core' },   // 22:00-23:45 local
    { uuid: 'n2', start: '2026-12-16T18:45:00Z', end: '2026-12-17T00:30:00Z', stage: 'rem' },    // 00:15-06:00 local
    { uuid: 'nap', start: '2026-12-18T08:00:00Z', end: '2026-12-18T08:30:00Z', stage: 'asleep' },
  ];
  const r = C.sleepByNight(s, TZ);
  assert.equal(r['2026-12-17'].hours, 7.5);
  assert.equal(r['2026-12-18'].hours, 0.5);
});

test('workoutDoc: id from uuid, units, bad input rejected', () => {
  const d = C.workoutDoc({ uuid: 'U-1', start: '2026-12-17T01:00:00Z', end: '2026-12-17T01:52:30Z', durationSec: 3150,
    type: 'traditionalStrengthTraining', energyKcal: 311.6, distanceM: null, source: 'Apple Watch' }, TZ);
  assert.equal(d.id, 'hk_U-1');
  assert.equal(d.date, '2026-12-17');
  assert.equal(d.durationMin, 52.5);
  assert.equal(d.energyKcal, 312);
  assert.equal('distanceM' in d, false);
  assert.equal(C.workoutDoc({ start: 'x' }, 0), null);
  assert.equal(C.workoutDoc({ uuid: 'z', start: '2026-12-17T02:00:00Z', end: '2026-12-17T01:00:00Z' }, 0), null);
});

test('dailyRecords: latest weight of the day wins, body fat fraction becomes percent, junk dropped', () => {
  const r = C.dailyRecords({
    steps: [{ date: '2026-12-17', count: 8123.4 }, { date: '2026-12-16', count: -5 }],
    weights: [{ uuid: 'w1', start: '2026-12-17T01:00:00Z', kg: 80.04 }, { uuid: 'w2', start: '2026-12-17T03:00:00Z', kg: 79.86 }, { uuid: 'bad', start: '2026-12-16T03:00:00Z', kg: 0 }],
    bodyFat: [{ uuid: 'f', start: '2026-12-17T01:00:00Z', value: 0.1834 }],
    restingHr: [{ uuid: 'h', start: '2026-12-17T01:00:00Z', bpm: 55.4 }],
    sleep: [],
  }, TZ);
  assert.equal(r['2026-12-17'].steps, 8123);
  assert.equal(r['2026-12-17'].weightKg, 79.9);
  assert.equal(r['2026-12-17'].weightUuid, 'w2');
  assert.equal(r['2026-12-17'].bodyFatPct, 18.3);
  assert.equal(r['2026-12-17'].restingHr, 55);
  assert.equal(r['2026-12-16'], undefined);
});

test('planDailyLog: empty doc is created with date and day', () => {
  const p = C.planDailyLog(null, { date: '2026-12-17', weightKg: 80, sleepHours: 7.1, steps: 9000 });
  assert.equal(p.create, true);
  assert.deepEqual(p.fields, { weight: 80, sleep: 7.1, steps: 9000, date: '2026-12-17', day: 'Thursday' });
  assert.deepEqual(p.src, { weight: 'healthkit', sleep: 'healthkit', steps: 'healthkit' });
});

test('planDailyLog: a typed value is never overwritten, and is reported as skipped', () => {
  const existing = { date: '2026-12-17', weight: 81.2, sleep: null, steps: '' };           // weight typed by hand
  const p = C.planDailyLog(existing, { date: '2026-12-17', weightKg: 80, sleepHours: 7, steps: 9000 });
  assert.equal('weight' in p.fields, false);
  assert.deepEqual(p.skipped, ['weight']);
  assert.equal(p.fields.sleep, 7);
  assert.equal(p.fields.steps, 9000);
  assert.equal(p.src.weight, undefined);
});

test('planDailyLog: our own earlier value may be refreshed (steps grow during the day); a repeat writes nothing', () => {
  const existing = { date: '2026-12-17', steps: 5000, healthSrc: { steps: 'healthkit' } };
  const p = C.planDailyLog(existing, { date: '2026-12-17', steps: 9000 });
  assert.equal(p.fields.steps, 9000);
  const again = C.planDailyLog({ date: '2026-12-17', steps: 9000, healthSrc: { steps: 'healthkit' } }, { date: '2026-12-17', steps: 9000 });
  assert.deepEqual(again.fields, {});
});

test('planDailyLog: if the person edits our value, the web app drops healthSrc and we stop touching it', () => {
  const p = C.planDailyLog({ date: '2026-12-17', steps: 9100 }, { date: '2026-12-17', steps: 9500 });
  assert.deepEqual(p.fields, {});
  assert.deepEqual(p.skipped, ['steps']);
});

test('Firestore REST encode / decode round trip and patch request mask', () => {
  const obj = { a: 1, b: 1.5, c: 'x', d: true, e: null, f: [1, 'y'], g: { h: 2 } };
  assert.deepEqual(C.decodeFields(C.encodeFields(obj)), obj);
  const r = C.patchRequest('proj-1', 'users/U1/profiles/bhargav/dailyLogs/2026-12-17', { steps: 9000 }, { steps: 'healthkit' });
  assert.match(r.url, /^https:\/\/firestore\.googleapis\.com\/v1\/projects\/proj-1\/databases\/\(default\)\/documents\/users\/U1\/profiles\/bhargav\/dailyLogs\/2026-12-17\?/);
  assert.match(r.url, /updateMask\.fieldPaths=steps(&|$)/);
  assert.match(r.url, /updateMask\.fieldPaths=healthSrc\.steps/);
  assert.deepEqual(Object.keys(r.body.fields).sort(), ['healthSrc', 'steps']);
  assert.equal(r.body.fields.steps.integerValue, '9000');
});

test('fingerprint ignores key order and detects change', () => {
  assert.equal(C.fingerprint({ a: 1, b: 2 }), C.fingerprint({ b: 2, a: 1 }));
  assert.notEqual(C.fingerprint({ a: 1 }), C.fingerprint({ a: 2 }));
});

test('parseClock and nextItem', () => {
  assert.equal(C.parseClock('06:30'), 390);
  assert.equal(C.parseClock('6:30 PM'), 1110);
  assert.equal(C.parseClock('12:05 AM'), 5);
  assert.equal(C.parseClock('soon'), null);
  const tpl = { Thursday: [{ start: '06:00', activity: 'Gym' }, { start: '09:30', activity: 'Deep work' }, { start: '13:00', activity: 'Lunch' }] };
  const ev = [{ title: 'Dentist', date: '2026-12-17', time: '10:15' }, { title: 'Other day', date: '2026-12-18', time: '09:45' }];
  assert.deepEqual(C.nextItem(tpl, ev, { dateKey: '2026-12-17', minutes: 7 * 60 }), { title: 'Deep work', time: '09:30' });
  assert.deepEqual(C.nextItem(tpl, ev, { dateKey: '2026-12-17', minutes: 9 * 60 + 40 }), { title: 'Dentist', time: '10:15' });
  assert.equal(C.nextItem(tpl, ev, { dateKey: '2026-12-17', minutes: 14 * 60 }), null);
  assert.equal(C.nextItem(null, null, { dateKey: '2026-12-17', minutes: 0 }), null);
});
