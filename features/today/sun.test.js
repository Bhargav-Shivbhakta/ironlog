import test from 'node:test';
import assert from 'node:assert/strict';
import { sunTimes } from './sun.js';

const near = (a, b) => assert.ok(Math.abs(a - b) <= 4, `${a} is not near ${b}`);
test('sunrise and sunset match published times', () => {
  const london = sunTimes('2026-12-21', 51.5074, -0.1278, 0); near(london.rise, 8 * 60 + 4); near(london.set, 15 * 60 + 53);
  const sydney = sunTimes('2026-12-21', -33.8688, 151.2093, 660); near(sydney.rise, 5 * 60 + 41); near(sydney.set, 20 * 60 + 5);
});
test('no sunrise in the polar night, and no made-up times without a place', () => {
  assert.equal(sunTimes('2026-12-21', 78, 15, 60), null); assert.equal(sunTimes('2026-12-21', undefined, undefined, 0), null);
});
