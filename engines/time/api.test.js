import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createTime } from './api.js';

function setup(opts = {}) {
  const state = { ms: Date.UTC(2026, 11, 17, 23, 59, 30) }; // 23:59:30 UTC
  const bus = createBus({ now: () => state.ms });
  const timers = [];
  const scheduler = { set: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clear() {} };
  const time = createTime({ bus, clock: () => state.ms, zone: 'UTC', weekStart: 'mon', scheduler, deviceZone: () => state.zone || 'UTC', ...opts });
  return { state, bus, time, timers };
}

test('now, today, dateKey follow the injected clock and zone', () => {
  const { time, state } = setup();
  assert.equal(time.today(), '2026-12-17');
  time.setZone('Asia/Kolkata');
  assert.equal(time.today(), '2026-12-18');
  assert.equal(time.dateKey(state.ms), '2026-12-18');
  assert.equal(time.now(), state.ms);
  assert.equal(time.zone(), 'Asia/Kolkata');
});
test('addDays, weekOf, toZone', () => {
  const { time } = setup();
  assert.equal(time.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(time.weekOf('2026-12-17').start, '2026-12-14');
  assert.equal(time.toZone(Date.UTC(2026, 0, 1, 0, 0), 'America/New_York').date, '2025-12-31');
});
test('time.dayChanged fires once when the local date changes', async () => {
  const { time, bus, state } = setup(); const got = [];
  bus.on('time.dayChanged', (e) => got.push(e.data.date));
  time.check(); state.ms += 60_000; time.check(); time.check(); await bus.idle();
  assert.deepEqual(got, ['2026-12-18']);
});
test('onDayChange and onMinute callbacks; unsubscribe works', () => {
  const { time, state } = setup(); const days = [], mins = [];
  const offD = time.onDayChange((d) => days.push(d));
  const offM = time.onMinute((t) => mins.push(t.time));
  time.check(); assert.deepEqual(mins, []); // same minute as the start
  state.ms += 60_000; time.check();
  assert.deepEqual(days, ['2026-12-18']); assert.deepEqual(mins, ['00:00']);
  offD(); offM(); state.ms += 24 * 3600_000; time.check();
  assert.equal(days.length, 1); assert.equal(mins.length, 1);
});
test('time.zoneChanged on setZone and on device zone change; day may change with it', async () => {
  const { time, bus, state } = setup(); const z = [], d = [];
  bus.on('time.zoneChanged', (e) => z.push(e.data)); bus.on('time.dayChanged', (e) => d.push(e.data.date));
  time.setZone('Asia/Kolkata'); await bus.idle();
  assert.deepEqual(z, [{ from: 'UTC', to: 'Asia/Kolkata' }]); assert.deepEqual(d, ['2026-12-18']);
  time.setZone('Asia/Kolkata'); await bus.idle(); assert.equal(z.length, 1, 'no event when nothing changed');
  assert.throws(() => time.setZone('Mars/Base'));
  time.followDevice(true); state.zone = 'Europe/Paris'; time.check(); await bus.idle();
  assert.equal(time.zone(), 'Europe/Paris'); assert.equal(z.length, 2);
});
test('locale.changed updates the week start', async () => {
  const { time, bus } = setup();
  bus.emit('locale.changed', { language: 'en', units: 'metric', currency: 'USD', weekStart: 'sun' }, { source: 'local' });
  await bus.idle();
  assert.equal(time.weekOf('2026-12-17').start, '2026-12-13');
  assert.equal(time.weekStart(), 'sun');
});
test('scheduler drives checks aligned to the next minute; stop() cancels', () => {
  const { time, timers } = setup();
  time.start(); assert.equal(timers.length, 1); assert.equal(timers[0].ms, 30_000 + 50); // 30 s to the next minute
  timers[0].fn(); assert.equal(timers.length, 2);
  time.stop(); timers[1].fn(); assert.equal(timers.length, 2);
});
