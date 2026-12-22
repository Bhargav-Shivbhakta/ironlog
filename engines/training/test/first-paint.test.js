// The first paint's maths (plan-core.js, progression-core.js) against the full modules (plan.js, progression.js): the peek must count exactly as the engine does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAN } from './fixtures.js';
import { buildPlanCore } from '../plan-core.js';
import { buildPlan } from '../plan.js';
import { nextSession as core } from '../progression-core.js';
import { nextSession, MODES } from '../progression.js';
import { addDays } from '../../time/civil.js';

const copy = (o) => JSON.parse(JSON.stringify(o));
test('plan-core gives the same phases, workouts and warm-up items as plan.js, taper weeks included', () => {
  const D = copy(PLAN); D.text.taperWarmItems = 2;          // a taper that keeps two items, so a wrong cut shows
  const c = buildPlanCore(copy(D)), f = buildPlan(copy(D)); let taper = 0;
  for (let i = 0; i < 400; i += 2) { const d = addDays(D.effective, i - 20);
    assert.deepEqual(c.resolve(d), f.resolve(d)); assert.deepEqual(c.phaseFor(d), f.phaseFor(d)); assert.deepEqual(c.deloadFor(d), f.deloadFor(d));
    for (const day of D.days) { const w = f.warmupFor(d, day, 1); assert.deepEqual(c.warmItems(d, day), w ? w.items : null); const dl = f.deloadFor(d); if (w && dl && dl.taper) { taper++; assert.equal(w.items.length, Math.min(2, D.warm[day].length)); } } }
  assert.ok(taper > 0, 'the fixture has taper days'); assert.equal(buildPlanCore({}), null); assert.equal(buildPlan({}), null);
  for (const k of ['allWorkouts', 'suryaFor', 'warmupFor']) assert.equal(typeof f[k], 'function'); assert.equal(c.suryaFor, undefined);
});
const lifts = (sets) => [{ date: '2026-12-10', exercises: [{ id: 'a', name: 'Bench', sets }] }];
const ex = { id: 'a', name: 'Bench', sets: 3, repMin: 8, repMax: 12 };
test('the default rule and the deloads are the same in progression-core and progression.js; the other rules come only with progression.js', () => {
  const L = lifts([{ weight: 60, reps: 12 }, { weight: 60, reps: 12 }, { weight: 60, reps: 12 }]);
  for (const o of [{}, { readiness: 40 }, { stalls: 2 }, { unit: 'lb' }, { mode: 'double' }]) assert.deepEqual(core(L, ex, o), nextSession(L, ex, o));
  assert.equal(core(L, ex, {}).weight, 62.5); assert.equal(core(L, ex, {}).action, 'increase');
  const H = lifts([{ weight: 60, reps: 9 }, { weight: 60, reps: 10 }]); assert.equal(core(H, ex, {}).reps, 10); assert.equal(core(H, ex, {}).action, 'hold');
  const R7 = lifts([{ weight: 60, reps: 8, rpe: 7 }, { weight: 60, reps: 8, rpe: 7 }]);
  assert.equal(nextSession(R7, ex, { mode: 'rpe' }).action, 'increase', 'RPE 7 against the default target 8 adds weight');
  assert.equal(nextSession(R7, ex, { mode: 'rpe', targetRpe: 7 }).action, 'hold');
  assert.equal(core(R7, ex, { mode: 'rpe' }).action, core(R7, ex, {}).action, 'without MODES every rule is the default');
  assert.deepEqual(Object.keys(MODES).sort(), ['linear', 'percent1rm', 'rpe']);
  assert.equal(nextSession(lifts([{ weight: 60, reps: 8 }, { weight: 60, reps: 8 }, { weight: 60, reps: 8 }]), ex, { mode: 'linear' }).weight, 62.5);
  assert.equal(nextSession(L, ex, { mode: 'percent1rm', pct: 0.6 }).action, 'hold'); assert.equal(nextSession(L, ex, { mode: 'percent1rm' }).action, 'increase');
});
