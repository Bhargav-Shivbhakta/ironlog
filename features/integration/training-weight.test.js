import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevStore } from './dev-store.js';
import { createHubCore } from './hub-core.js';
import { memoryKv } from '../../data/sync/kv.js';

const today = '2026-12-22';
async function hub(seed) {
  const bus = createBus({ strict: false }), { store } = createDevStore({ bus, permit: () => true, historyEntry: (e) => ({ ...e }) });
  const h = createHubCore({ bus, store, kv: memoryKv(), today: () => today, nowMin: () => 600, hhmm: () => '10:00' });
  await seed(store);
  return { store, t: await h.engine('training') };
}
const run = (store) => store.create('cardio', { date: today, machine: 'Treadmill', duration: 30, speed: 8, incline: 0 });
const kcal = async (t) => (await t.analytics()).cardio.activeKcal;

test('the hub’s Training takes the start weight from the person’s programme, then their own weigh-ins, never a constant', async () => {
  const plan = async (w) => (await hub(async (s) => { await s.create('trainingPlan', { json: JSON.stringify({ startWeight: w }) }, { id: 'plan' }); await run(s); })).t;
  const light = await kcal(await plan(55)), heavy = await kcal(await plan(110));
  assert.ok(light > 0 && heavy > light * 1.8, `${light} ${heavy}`);
  const own = await hub(async (s) => { await s.create('checkins', { date: '2026-12-01', weight: 55 }, { id: '2026-12-01' }); await run(s); });
  assert.equal(await kcal(own.t), light, 'no programme: their first weigh-in');
  const none = await hub(run);
  assert.equal(await kcal(none.t), await kcal(await plan(80)), 'nothing known at all: the estimator’s own fallback (80 kg, as the live app)');
});
