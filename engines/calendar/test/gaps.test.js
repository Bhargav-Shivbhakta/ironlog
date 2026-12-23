// Rating gaps 2026-12-23: several alerts per event (gap 10), Month without the daily routine by default (gap 7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextAlerts, alertList, alertsOn, alertFields, alertsOfEvent, plan, MAX_ALERTS } from '../reminders.js';
import { build } from '../model.js';
import { DEFAULTS, merge } from '../config.js';

test('alerts: Standard, None and several leads, one tap each', () => {
  let a = 'default';
  a = nextAlerts(a, '15'); assert.deepEqual(a, [15]);
  a = nextAlerts(a, '1440'); assert.deepEqual(a, [15, 1440]);
  a = nextAlerts(a, '0'); assert.deepEqual(a, [0, 15, 1440]);
  a = nextAlerts(a, '15'); assert.deepEqual(a, [0, 1440], 'a chosen lead taps off');
  assert.deepEqual(nextAlerts(a, 'none'), []);
  assert.equal(nextAlerts(a, 'default'), 'default');
  assert.deepEqual(nextAlerts([5], '5'), [], 'the last one off is None');
  assert.deepEqual(nextAlerts([10], 'x'), [10], 'junk changes nothing');
  assert.deepEqual(nextAlerts('default', '1440', 10), [10, 1440], 'from Standard, a second alert is one tap');
  assert.deepEqual(nextAlerts('default', '10', 10), [10]);
  let many = []; for (const v of ['0', '5', '10', '15', '30', '60', '1440']) many = nextAlerts(many, v);
  assert.equal(many.length, MAX_ALERTS);
});
test('alerts: the saved list is sorted, unique, and old single values still read', () => {
  assert.deepEqual(alertList([60, 15, 60, -3, NaN]), [15, 60]);
  assert.equal(alertList('default'), null); assert.deepEqual(alertList('none'), []); assert.deepEqual(alertList('30'), [30]);
  assert.equal(alertsOn(undefined), null);
});
test('alerts: an event with two alerts plans two reminders, and none for "None"', () => {
  const it = { src: 'event', id: 'e1', ref: 'e1', date: '2026-12-24', t: 600, alerts: [15, 1440] };
  const r = plan([it], [], { today: '2026-12-23', nowMin: 0, tz: 'Europe/London', settings: { on: true } });
  assert.deepEqual(r.map((x) => [x.date, x.time, x.lead]), [['2026-12-23', '10:00', 1440], ['2026-12-24', '09:45', 15]]);
  const none = plan([{ ...it, alerts: [], noAlert: true }], [], { today: '2026-12-23', nowMin: 0, tz: 'UTC', settings: { on: true, defaults: true } });
  assert.equal(none.length, 0, 'None means none, not the standard alert');
  const std = plan([{ ...it, alerts: undefined }], [], { today: '2026-12-23', nowMin: 0, tz: 'UTC', settings: { on: true, defaults: true } });
  assert.equal(std.length, 1, 'unset means the standard for the kind');
});
test('alerts: what the form saves and reads back (Standard, None, several)', () => {
  assert.deepEqual(alertFields('default', false), {}, 'a new event gets the kind default from the engine');
  assert.deepEqual(alertFields('default', true), { alerts: [], noAlert: false });
  assert.deepEqual(alertFields([], true), { alerts: [], noAlert: true });
  assert.deepEqual(alertFields([60, 15], false), { alerts: [15, 60], noAlert: false });
  assert.equal(alertsOfEvent({ alerts: [] }), 'default'); assert.deepEqual(alertsOfEvent({ alerts: [], noAlert: true }), []); assert.deepEqual(alertsOfEvent({ alerts: [5, 60] }), [5, 60]);
});
test('month: routine blocks are off in Month by default, and old settings keep that default', () => {
  assert.equal(DEFAULTS.filters.show.routineMonth, false);
  assert.equal(merge({ filters: { show: { routine: true } } }).filters.show.routineMonth, false);
  assert.equal(merge({ filters: { show: { routineMonth: true } } }).filters.show.routineMonth, true);
});
test('alerts: the record keeps None only when the form says so', () => {
  const base = { title: 'Dentist', date: '2026-12-24', startTime: '10:00', minutes: 30 };
  assert.equal('noAlert' in build(base).value, false, 'old drafts write no new field');
  assert.equal(build({ ...base, alerts: [], noAlert: true }).value.noAlert, true);
  assert.deepEqual(build({ ...base, alerts: [15, 1440, 15] }).value.alerts, [15, 1440, 15].slice(0, 5));
});
