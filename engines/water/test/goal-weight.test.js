// The daily goal suggested from body weight (CEO 2026-12-23): a general guide, rounded and kept in a sensible range. Made-up weights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalFromWeight, latestWeight, toKg, GUIDE } from '../goal-weight.js';

test('about 33 ml a kg, rounded to 50 ml, between 1.5 and 4 litres; nonsense weights suggest nothing', () => {
  assert.equal(goalFromWeight(70), 2300); assert.equal(goalFromWeight(85), 2800); assert.equal(goalFromWeight(40), 1500); assert.equal(goalFromWeight(150), 4000);
  assert.equal(goalFromWeight(0), null); assert.equal(goalFromWeight('x'), null); assert.equal(goalFromWeight(900), null);
  assert.match(GUIDE, /general guide, not medical advice/); assert.ok(!/\bsafe\b|must|should drink/i.test(GUIDE));
});
test('the newest weigh-in wins; typed weights in lb and st become kg', () => {
  assert.deepEqual(latestWeight([{ date: '2026-12-01', weight: 72 }, { date: '2026-12-10', weight: 71.5 }, { date: '2026-12-12' }]), { kg: 71.5, date: '2026-12-10' });
  assert.equal(latestWeight([]), null); assert.equal(Math.round(toKg('154', 'lb')), 70); assert.equal(Math.round(toKg('11', 'st')), 70); assert.equal(toKg('70,5', 'kg'), 70.5); assert.equal(toKg('', 'kg'), null);
});
test('activity and climate add to the guide, the Why? lines add up, workouts give a first guess', async () => {
  const { whyLines, activityFrom } = await import('../goal-weight.js');
  assert.equal(goalFromWeight(70, { activity: 'some', climate: 'hot' }), 3150); assert.equal(goalFromWeight(70, { activity: 'very' }), 3000); assert.equal(goalFromWeight(110, { activity: 'very', climate: 'hot' }), 4000);
  const w = whyLines(70, { activity: 'some', climate: 'hot' }); assert.equal(w[0][1] + w[1][1] + w[2][1], 3160); assert.equal(w[3][1], 3150);
  assert.equal(activityFrom(0), 'low'); assert.equal(activityFrom(5), 'some'); assert.equal(activityFrom(14), 'very');
});
