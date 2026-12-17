'use strict';
/* The Clock native bridge against a fake phone plugin: plan records become alarm / timer / notification items; unavailable plugin says so; permission result is read right. */
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../bridge/clock-bridge.js');
const now = Date.UTC(2026, 11, 14, 6, 0);
const rec = (o) => Object.assign({ id: 'alm-a1-1', sourceKind: 'alarms', sourceId: 'a1', fireAt: now + 3600000, title: 'Wake up', body: 'It is 07:00.', state: 'pending' }, o);

test('an alarm record becomes an alarm item; a weekly repeat is kept; a snooze length is passed on', () => {
  const it = B.toItem(rec({ repeat: { freq: 'weekly', interval: 1 }, snoozeMin: 9 }), now, 'alarmkit');
  assert.equal(it.kind, 'alarm'); assert.equal(it.channel, 'alarm'); assert.equal(it.repeat, 'weekly'); assert.equal(it.snoozeMinutes, 9); assert.equal(it.at, '2026-12-14T07:00:00.000Z');
});
test('a timer becomes a countdown in seconds; focus and bedtime are plain notifications', () => {
  assert.equal(B.toItem(rec({ sourceKind: 'timers', fireAt: now + 90000 }), now, 'alarmkit').seconds, 90);
  assert.equal(B.toItem(rec({ sourceKind: 'focus' }), now, 'alarmkit').channel, 'notification');
  assert.equal(B.toItem(rec({ sourceKind: 'sleep' }), now, 'alarmkit').channel, 'notification');
});
test('local mode never asks for an alarm; past and broken records are dropped', () => {
  assert.equal(B.toItem(rec({}), now, 'local').channel, 'notification'); assert.equal(B.toItem(rec({ fireAt: now - 1 }), now, 'alarmkit'), null); assert.equal(B.toItem(rec({ fireAt: 'nonsense' }), now, 'alarmkit'), null);
  assert.equal(B.toItems([rec({ fireAt: now + 70 * 86400000 })], now, 'alarmkit').length, 0);
});
test('stale ids are the ones the plan no longer has', () => { assert.deepEqual(B.stale(['a', 'b', 'c'], [{ id: 'b' }]), ['a', 'c']); });
test('no plugin: unavailable, permission false, sync rejects with a plain message', async () => {
  const api = B.create({}); assert.equal(api.available, false); assert.equal(await api.requestPermission(), false); await assert.rejects(api.sync([], 'alarmkit'), /not available/);
});
test('with a plugin: permission read from either key, sync sends items and mode', async () => {
  let sent; const win = { Capacitor: { Plugins: { HHClockAlarm: { requestPermission: async () => ({ alarmKit: true }), status: async () => ({ alarmKit: true }), sync: async (x) => { sent = x; return { scheduled: x.items.length }; }, cancelAll: async () => {} } } } };
  const api = B.create(win); assert.equal(api.available, true); assert.equal(await api.requestPermission(), true);
  const r = await api.sync([rec({ fireAt: Date.now() + 3600000 })], 'alarmkit'); assert.equal(r.sent, 1); assert.equal(sent.mode, 'alarmkit'); assert.equal(sent.items[0].kind, 'alarm');
});
