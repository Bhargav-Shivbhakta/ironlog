import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createAutomations } from '../../engines/automations/engine.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';
import { trainingRules, registerTrainingRules } from './automations.js';
import { addDays } from '../../engines/time/civil.js';

const TODAY = '2026-12-13';   // a Sunday
const tick = () => new Promise((r) => setTimeout(r, 5));
async function setup(seed = true) {
  const bus = createBus({ strict: false }), t = await createDevTraining({ bus, today: () => TODAY, now: () => Date.parse(TODAY + 'T18:00:00Z'), seed }), kv = memoryKv();
  const A = createAutomations({ bus, today: () => TODAY, kv }); registerTrainingRules(A, { engine: t.engine, store: t.store, kv: t.model.kv || kv, today: () => TODAY }); A.start(); return { A, t, bus, kv };
}
test('the rules are registered with ids, modes and an Undo', async () => {
  const { A } = await setup(); const r = A.rules().filter((x) => x.app === 'training'); assert.deepEqual(r.map((x) => x.id), ['AUT-019', 'TRN-A1', 'TRN-A2', 'TRN-A3']); assert.deepEqual(r.map((x) => x.mode), ['on', 'ask', 'ask', 'do']);
});
test('low readiness proposes an easier week; accepting adds it to the plan and Undo removes it', async () => {
  const { A, t } = await setup(); await t.engine.saveCheckin(TODAY, { weight: 70, sleep: 3, energy: 2, knee: 8, hunger: 5, steps: 0 }, t.profile);
  await A.handle('workout.finished', { date: TODAY }); const p = await A.proposals(); assert.equal(p.length, 1); assert.match(p[0].text, /easier week/);
  const r = await A.accept(p[0].id); assert.equal(r.status, 'done'); const next = addDays(TODAY, 1); assert.ok((await t.engine.plan(next)).deload);
  await A.undo(r.chainId); assert.equal((await t.engine.plan(next)).deload, null);
});
test('Sunday summary is a plain reminder in the ledger', async () => {
  const { A } = await setup(); await A.checkNow(); await A.idle(); const run = (await A.recent()).find((x) => /This week/.test(x.text || '')); assert.ok(run, 'a run'); assert.match(run.text, /^This week: \d+ sessions, \d+ sets\. Next week: \d+ training days/);
});
test('three sessions with the same two lifts back to back propose a superset; accepting pairs them on the next Today', async () => {
  const { A, t, kv } = await setup(false); let n = 0;
  for (const back of [14, 7, 0]) { const date = addDays(TODAY, -back); await t.engine.saveWorkout({ date, day: 'Sunday', exercises: [{ id: 'a', name: 'Cable fly', sets: [{ weight: 10, reps: 12 }] }, { id: 'b', name: 'Triceps pushdown', sets: [{ weight: 20, reps: 12 }] }] }); n++; }
  await A.handle('workout.finished', { date: TODAY }); const p = (await A.proposals()).find((x) => /superset/.test(x.text)); assert.ok(p, 'proposal'); assert.match(p.text, /Cable fly and Triceps pushdown/);
  await A.accept(p.id); assert.equal((await kv.get('training.pairs'))['Cable fly'], 'Triceps pushdown');
});
