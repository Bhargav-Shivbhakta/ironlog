import test from 'node:test';
import assert from 'node:assert/strict';
import { createSlicer } from './slice.js';

test('reads in one task go on at once until the budget is spent, then all wait for one new task', async () => {
  let t = 100; const queued = [], breathe = createSlicer({ budget: 20, now: () => t, next: (f) => queued.push(f) }), run = () => queued.splice(0).forEach((f) => f());
  assert.equal(breathe(), null); t += 19; assert.equal(breathe(), null);
  t += 2; const a = breathe(), b = breathe(); assert.ok(a && a === b, 'one wait for every caller');
  let went = false; a.then(() => { went = true; }); await Promise.resolve(); assert.equal(went, false);
  run(); await a; assert.equal(went, true); assert.equal(breathe(), null, 'a new task, a new budget');
});
test('a task that ended by itself starts the next one with a full budget', () => {
  let t = 100; const queued = [], breathe = createSlicer({ budget: 20, now: () => t, next: (f) => queued.push(f) });
  breathe(); queued.splice(0).forEach((f) => f()); t += 500; assert.equal(breathe(), null);
});
