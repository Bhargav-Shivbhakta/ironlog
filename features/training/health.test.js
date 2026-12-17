import test from 'node:test';
import assert from 'node:assert/strict';
import { dayFromSamples, workoutsFromSamples, createHealthReader } from './health.js';
import { createDevTraining } from './dev.js';
import { createBus } from '../../core/bus/bus.js';

const T = (d, h) => Date.parse(`${d}T${h}:00Z`);
const S = [
  { type: 'steps', value: 4000, start: T('2026-12-16', '06:00'), end: T('2026-12-16', '09:00'), source: 'iPhone' }, { type: 'steps', value: 2500, start: T('2026-12-16', '09:00'), end: T('2026-12-16', '12:00'), source: 'iPhone' },
  { type: 'sleepMinutes', value: 420, start: T('2026-12-15', '23:00'), end: T('2026-12-16', '06:00'), source: 'Watch' }, { type: 'weightKg', value: 71.34, start: T('2026-12-16', '07:00'), end: T('2026-12-16', '07:00'), source: 'Scale' },
  { type: 'workoutMinutes', value: 42, start: T('2026-12-16', '07:30'), end: T('2026-12-16', '08:12'), source: 'Watch' }, { type: 'activeEnergyKcal', value: 310, start: T('2026-12-16', '07:30'), end: T('2026-12-16', '08:12'), source: 'Watch' },
];
test('a day from samples: steps added up, sleep that ended that morning, latest weight', () => {
  assert.deepEqual(dayFromSamples(S, '2026-12-16'), { steps: 6500, sleep: 7, weight: 71.3 }); assert.deepEqual(dayFromSamples(S, '2026-12-17'), {});
  assert.deepEqual(workoutsFromSamples(S, '2026-12-16'), [{ source: 'Watch', minutes: 42, at: T('2026-12-16', '07:30'), kcal: 310 }]);
});
test('the check-in is prefilled from Health and marked; a saved check-in is never replaced', async () => {
  const TODAY = '2026-12-16', x = await createDevTraining({ bus: createBus({ strict: false }), today: () => TODAY, now: () => Date.parse(TODAY + 'T18:00:00Z'), seed: false });
  const health = createHealthReader({ store: { query: async () => S } }), unknown = createHealthReader({ store: x.store }), y = await createDevTraining({ bus: createBus({ strict: false }), today: () => TODAY, now: () => Date.parse(TODAY + 'T18:00:00Z'), seed: false, health: { day: async () => dayFromSamples(S, TODAY), workouts: async () => workoutsFromSamples(S, TODAY) } });
  await y.model.load(); const d = await y.model.checkinDraft(0); assert.equal(d.steps, 6500); assert.equal(d.weight, 71.3); assert.equal(d.sleep, 7); assert.deepEqual(d.fromHealth, { steps: true, sleep: true, weight: true });
  assert.equal(y.model.state.devices.length, 1);
  assert.equal((await health.day(TODAY)).steps, 6500, 'the reader sees the inbox records'); assert.deepEqual(await unknown.day(TODAY), {}, 'until the data layer knows healthInbox the reader gives nothing, not an error');
  await y.model.act.saveCheckin({ ...d, steps: 5000 }, 0); const d2 = await y.model.checkinDraft(0); assert.equal(d2.steps, 5000, 'what was saved wins'); assert.deepEqual(d2.fromHealth, {});
});
