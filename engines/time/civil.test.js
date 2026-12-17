import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from './civil.js';

test('addDays crosses months, years, leap days', () => {
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(C.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(C.addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(C.addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(C.addDays('2026-01-15', 400), '2027-02-19');
});
test('weekday and daysBetween', () => {
  assert.equal(C.weekday('2026-12-17'), 4); // Thursday
  assert.equal(C.daysBetween('2026-12-17', '2026-12-25'), 8);
  assert.equal(C.daysBetween('2026-03-07', '2026-03-09'), 2); // across a US DST change, still whole days
});
test('week boundaries for each week start', () => {
  assert.equal(C.weekStartOf('2026-12-17', 'mon'), '2026-12-14');
  assert.equal(C.weekStartOf('2026-12-14', 'mon'), '2026-12-14');
  assert.equal(C.weekStartOf('2026-12-20', 'mon'), '2026-12-14'); // Sunday belongs to the Monday week
  assert.equal(C.weekStartOf('2026-12-20', 'sun'), '2026-12-20');
  assert.equal(C.weekStartOf('2026-12-19', 'sat'), '2026-12-19');
  assert.equal(C.weekStartOf('2026-12-18', 6), '2026-12-12');
  assert.deepEqual(C.weekOf('2026-12-17', 'mon').days.length, 7);
  assert.equal(C.weekOf('2026-12-17', 'mon').end, '2026-12-20');
});
test('validation', () => {
  assert.equal(C.isKey('2026-02-30'), false);
  assert.equal(C.isKey('2026-2-3'), false);
  assert.equal(C.isKey('2028-02-29'), true);
  assert.throws(() => C.addDays('nope', 1));
});
test('dateKey is the local date in the given zone, never UTC', () => {
  const t = Date.UTC(2026, 11, 17, 3, 30); // 03:30 UTC
  assert.equal(C.dateKey(t, 'UTC'), '2026-12-17');
  assert.equal(C.dateKey(t, 'America/Los_Angeles'), '2026-12-16'); // 19:30 the evening before
  assert.equal(C.dateKey(t, 'Asia/Kolkata'), '2026-12-17');
  assert.equal(C.dateKey(t, 'Pacific/Auckland'), '2026-12-17');
  assert.equal(C.dateKey(Date.UTC(2026, 11, 17, 23, 0), 'Asia/Kolkata'), '2026-12-18');
  assert.equal(C.dateKey(new Date(t), 'UTC'), '2026-12-17');
});
test('toZone gives parts', () => {
  const p = C.toZone(Date.UTC(2026, 6, 1, 12, 5, 9), 'Europe/London');
  assert.deepEqual([p.date, p.hour, p.minute, p.second, p.weekday], ['2026-07-01', 13, 5, 9, 3]);
});
test('zonedToEpoch round-trips and handles DST gap and overlap', () => {
  const ms = C.zonedToEpoch('2026-07-01', '13:05', 'Europe/London');
  assert.equal(ms, Date.UTC(2026, 6, 1, 12, 5));
  // 2026-03-08 02:30 does not exist in New York: moves forward to 03:30 EDT
  assert.equal(C.zonedToEpoch('2026-03-08', '02:30', 'America/New_York'), Date.UTC(2026, 2, 8, 7, 30));
  assert.equal(C.zonedToEpoch('2026-03-29', '01:30', 'Europe/London'), Date.UTC(2026, 2, 29, 1, 30)); // London gap: 01:30 -> 02:30 BST
  assert.equal(C.zonedToEpoch('2026-10-04', '02:30', 'Australia/Sydney'), Date.UTC(2026, 9, 3, 16, 30)); // Sydney gap: 02:30 -> 03:30 AEDT
  // 2026-11-01 01:30 happens twice: earlier one (EDT) is chosen
  assert.equal(C.zonedToEpoch('2026-11-01', '01:30', 'America/New_York'), Date.UTC(2026, 10, 1, 5, 30));
  for (const tz of ['Asia/Kolkata', 'America/Los_Angeles', 'Australia/Lord_Howe', 'Pacific/Kiritimati'])
    for (const [k, t] of [['2026-01-10', '00:00'], ['2026-06-30', '23:59'], ['2026-12-31', '12:00']])
      assert.deepEqual([C.toZone(C.zonedToEpoch(k, t, tz), tz).date, C.toZone(C.zonedToEpoch(k, t, tz), tz).time], [k, t]);
});
test('valid zones', () => {
  assert.equal(C.isZone('Asia/Kolkata'), true);
  assert.equal(C.isZone('Mars/Base'), false);
});
test('source never uses toISOString for local dates', async () => {
  const fs = await import('node:fs');
  for (const f of ['civil.js', 'api.js']) assert.equal(/toISOString|toJSON/.test(fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')), false, f);
});
