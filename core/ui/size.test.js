import test from 'node:test';
import assert from 'node:assert/strict';
import { sizeClass, gridColumns } from './size.js';

test('sizeClass: compact < 600, medium 600-1023, expanded 1024-1439, large >= 1440', () => {
  const cases = [[320, 'compact'], [390, 'compact'], [599, 'compact'], [600, 'medium'], [820, 'medium'], [1023, 'medium'],
    [1024, 'expanded'], [1280, 'expanded'], [1439, 'expanded'], [1440, 'large'], [2560, 'large']];
  for (const [w, s] of cases) assert.equal(sizeClass(w), s, `${w}px`);
});
test('gridColumns follows the grid width, not the window: 4 under 700, 8 from 700, 12 from 1100', () => {
  const cases = [[320, 4], [699, 4], [700, 8], [1099, 8], [1100, 12], [2000, 12]];
  for (const [w, c] of cases) assert.equal(gridColumns(w), c, `${w}px`);
});
test('bad input falls back to compact / 4 columns', () => {
  assert.equal(sizeClass(NaN), 'compact');
  assert.equal(sizeClass(undefined), 'compact');
  assert.equal(gridColumns(-5), 4);
});
