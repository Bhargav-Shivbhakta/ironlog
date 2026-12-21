// The last day of a repeat is included (a break that made `until` exclusive must fail here), and the one-read Insights range matches the per-day reads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { eventOccursOn } from '../agenda.js';
import { setup } from './wiring.js';
import { addDays } from '../../time/civil.js';

test('repeat end date is inclusive: the day equal to `until` still has the event, the next day does not', () => {
  const daily = { recurring: true, startDate: '2026-12-14', repeat: { type: 'daily', until: '2026-12-20' } };
  assert.equal(eventOccursOn(daily, '2026-12-20'), true, 'last day included'); assert.equal(eventOccursOn(daily, '2026-12-21'), false, 'day after excluded'); assert.equal(eventOccursOn(daily, '2026-12-19'), true);
  const weekly = { recurring: true, startDate: '2026-12-14', repeat: { type: 'weekly', until: '2026-12-28' } };   // a Monday
  assert.equal(eventOccursOn(weekly, '2026-12-28'), true, 'a weekly repeat on its until day'); assert.equal(eventOccursOn(weekly, '2027-01-04'), false);
});
test('repeat end date is inclusive through the engine: an event "until" a day shows on that day', async () => {
  const S = setup({ today: '2026-12-14', hhmm: '09:00' }); await S.useRoutine();
  await S.addEvent({ title: 'Course', date: '2026-12-14', start: '10:00', end: '11:00', repeat: { type: 'daily', until: '2026-12-18' } });
  const has = async (d) => (await S.day(d)).items.some((i) => i.title === 'Course');
  assert.equal(await has('2026-12-18'), true); assert.equal(await has('2026-12-19'), false);
});
test('blocksRange (Insights, one read) gives the same blocks and ticks as reading each day', async () => {
  const S = setup({ today: '2026-12-14', hhmm: '09:00' }); await S.useRoutine();
  for (const d of ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']) { const day = await S.day(d); await S.tick(d, day.blocks[0].id, true); }
  const from = '2026-11-30', to = '2026-12-13'   // the last day (13 Dec) is ticked too, so a range that drops it fails
  , r = await S.blocksRange(from, to);
  assert.equal(r.length, 14);
  for (let d = from, i = 0; d <= to; d = addDays(d, 1), i++) { const a = (await S.day(d)).blocks.map((b) => [b.id, b.done, b.start, b.end]), b = r[i].blocks.map((b) => [b.id, b.done, b.start, b.end]); assert.deepEqual(b, a, d); }
});

test('SCH-066: a routine block whose end equals its start is flagged by validateWeek; an overnight block is fine', async () => {
  const { validateWeek } = await import('../blocks.js');
  const bad = validateWeek({ Monday: [{ activity: 'Morning run', start: '06:30', end: '06:30' }] }, ['Monday']);
  assert.ok(bad && /different end time/.test(bad.message) && bad.index === 0);
  assert.equal(validateWeek({ Monday: [{ activity: 'Sleep', start: '22:00', end: '06:00' }] }, ['Monday']), null);
});
