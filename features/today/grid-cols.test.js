import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gridCols, estimateGridWidth } from './grid-cols.js';
test('4 / 8 / 12 columns at 640 and 1100', () => { assert.deepEqual([320, 639, 640, 1099, 1100].map(gridCols), [4, 4, 8, 8, 12]); });
test('the phone is 4 columns, the 820 tablet 8, the 1440 laptop 8 with the panel and 12 without', () => {
  assert.equal(gridCols(estimateGridWidth(390)), 4); assert.equal(gridCols(estimateGridWidth(820)), 8);
  assert.equal(gridCols(estimateGridWidth(1440, { panelOn: true })), 8); assert.equal(gridCols(estimateGridWidth(1440, { panelOn: false })), 12);
});
