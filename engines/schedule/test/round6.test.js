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

test('blocks that only touch are not an overlap (a break turning `<` into `<=` in timeline.overlapping fails here)', async () => {
  const TL = await import('../timeline.js'), items = [{ id: 'a', start: 480, end: 540, title: 'Work' }, { id: 'b', start: 600, end: 660, title: 'Gym' }];
  assert.deepEqual(TL.overlapping({ start: 540, end: 600 }, items, 'x'), [], 'fits exactly between two blocks');
  assert.deepEqual(TL.overlapping({ start: 540, end: 601 }, items, 'x'), ['Gym'], 'one minute into the next block is an overlap');
  assert.deepEqual(TL.overlapping({ start: 479, end: 540 }, items, 'x'), ['Work']);
});
test('a missed meal is never offered as a move by the replan, through the real categories (AUT-050)', async () => {
  const S = setup({ today: '2026-12-14', hhmm: '20:30' }); await S.useRoutine();
  const day = await S.day('2026-12-14'), meal = day.blocks.find((b) => b.cat === 'meal' && b.state === 'missed');
  assert.ok(meal, 'the routine has a missed meal at 20:30'); assert.equal(meal.movable, false, 'meals are not movable');
  const r = await S.replan('2026-12-14');
  assert.ok(!r.moves.some((x) => x.id === meal.id), 'no move for ' + meal.title);
  for (const x of r.moves) assert.notEqual((day.blocks.find((b) => b.id === x.id) || {}).cat, 'meal');
});

test('SCH-063: a category chosen on a routine block is saved and used instead of the words', async () => {
  const S = setup({ today: '2026-12-14', hhmm: '09:00' }); await S.saveDay('Monday', [{ start: '08:00', end: '09:00', activity: 'Tidy up' }, { start: '09:00', end: '10:00', activity: 'Tidy up', category: 'training' }]);
  const d = await S.day('2026-12-14'), [a, b] = d.blocks;
  assert.notEqual(a.cat, 'training'); assert.equal(b.cat, 'training'); assert.equal((await S.week()).Monday.blocks[1].category, 'training');
});

test('travel: the service can be seen as on while the person\'s own switch is off (so the switch can be turned back on)', async () => {
  const { createTravel } = await import('../travel.js');
  const kv = { get: async () => null, set: async () => {} };
  const t = createTravel({ call: async () => null, flags: async () => ({ adapters: { mapbox: { enabled: true } } }), kv, enabled: () => false });
  assert.equal((await t.available()).on, false);
  assert.equal(await t.serviceOn(), true);
  const none = createTravel({ call: async () => null, flags: async () => ({ adapters: { mapbox: { enabled: false } } }), kv });
  assert.equal(await none.serviceOn(), false);
});
