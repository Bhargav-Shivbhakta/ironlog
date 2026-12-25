// Clock's morning brief reads the day's Calendar events through needs.js (as Today's brief does), on the real household (harness.js, made-up data).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHousehold } from './harness.js';

test('Clock morning brief: Calendar events of the day come through the household wiring', async () => {
  const h = await makeHousehold(), cal = await h.engine('calendar'), clock = await h.engine('clock'); await cal.load(); await cal.ready();
  const first = (await clock.briefing()).items[0], [hh, mm] = (first ? first.time : '23:00').split(':').map(Number), at = String(hh).padStart(2, '0') + ':' + String(Math.max(0, mm - 5)).padStart(2, '0');   // just before the first thing still to come
  const r = await cal.add({ title: 'Brief test call', date: h.today(), startTime: at, minutes: 20 }); assert.ok(r && !r.error, r && r.message);
  const b = await clock.briefing({ dayLong: 'Today' });
  assert.ok(b.items.some((i) => i.title === 'Brief test call' && i.event), JSON.stringify(b.items));
  h.stop();
});

test('Clock morning brief: Today\'s last weather reading comes through needs.js; off or nothing read, no line', async () => {
  const h = await makeHousehold(), clock = await h.engine('clock');
  assert.equal((await clock.briefing()).weather, '', 'nothing read yet');
  const day = { date: h.today(), code: 61, maxC: 15, rainPct: 60 };
  await h.kv.set('weather.peek.v1.0', { lat: 1, lon: 2, at: h.now(), data: { current: { tempC: 12, code: 61 }, days: [day] } });
  assert.match((await clock.briefing()).weather, /^Weather: \d+° and light rain, high of \d+°, 60% chance of rain\.$/);
  await h.kv.set('weather.peek.v1.0', { lat: 1, lon: 2, at: h.now() - 5 * 3600000, data: { current: { tempC: 12, code: 61 }, days: [day] } });
  assert.match((await clock.briefing()).weather, /^Weather: Light rain, high of \d+°, 60% chance of rain\.$/, 'an old reading: only the day\'s forecast');
  await h.store.create('settings', { on: false, places: [null, null] }, { id: 'weather' });
  assert.equal((await clock.briefing()).weather, '', 'weather switched off');
  h.stop();
});
