// The hub's Diet counts cardio that has no watch calories, with Training's own estimate (hub-core.js estimators).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHubCore } from './hub-core.js';
import { createDevStore } from './dev-store.js';
import { createBus } from '../../core/bus/bus.js';
import { kcalForEntry } from '../../engines/training/cardio.js';

const T = '2026-12-17';
test('cardio with no watch calories is in the Energy card; watch calories still win', async () => {
  const bus = createBus({ strict: false }), { store } = createDevStore({ bus });
  const m = new Map(), kv = { get: async (k) => m.get(k) ?? null, set: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k), keys: async () => [...m.keys()] };
  const h = createHubCore({ bus, store, kv, today: () => T, nowMin: () => 600, hhmm: () => '10:00' });
  const diet = await h.engine('diet');
  await diet.setup.save({ birthYear: 1996, heightCm: 175, weightKg: 70, sex: 'male', goal: 'keep', activity: 'active', proteinRule: 'active' });
  await store.create('checkins', { date: T, weight: 70 }, { id: T });
  const before = (await diet.energy.forDate(T)).workouts;
  await store.create('cardio', { date: T, machine: 'Cycle', duration: 30 });
  const estimate = kcalForEntry({ machine: 'Cycle', duration: 30 }, 70).active;
  assert.ok(estimate > 100);
  assert.equal((await diet.energy.forDate(T)).workouts - before, estimate);
  await store.create('cardio', { date: T, machine: 'Run', duration: 30, activeCal: 111 });
  assert.equal((await diet.energy.forDate(T)).workouts - before, estimate + 111);
});
