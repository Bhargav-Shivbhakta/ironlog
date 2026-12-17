import test from 'node:test';
import assert from 'node:assert/strict';
import { ringHTML } from './ring.js';

test('ring: em diameter, number size from its length, full aria-label, clockwise value', () => {
  const h = ringHTML({ value: 0.62, size: 112, big: '760', small: 'kcal left' });
  assert.match(h, /class="ring" style="--d:7\.000em;--fs:0\.230"/);
  assert.match(h, /role="img" aria-label="760 kcal left"/);
  assert.match(h, /stroke-dashoffset="107\.\d\d"/);
  assert.match(h, /<b>760<\/b><small>kcal left<\/small>/);
});
test('a long number gets a smaller share of the diameter; value is clamped', () => {
  assert.match(ringHTML({ value: 5, size: 96, big: '12,345', small: '' }), /--fs:0\.143/);
  assert.match(ringHTML({ value: -1, size: 96, big: '1', small: '' }), /stroke-dashoffset="282\.74"/);
});
