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
