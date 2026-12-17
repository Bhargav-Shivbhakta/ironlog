import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateGridWidth } from './grid-cols.js';
import { gridColumns } from '../../core/ui/size.js';
test('the kit steps the grid at 640 and 1100', () => { assert.deepEqual([320, 639, 640, 1099, 1100].map(gridColumns), [4, 4, 8, 8, 12]); });
test('the phone is 4 columns, the 820 tablet 8, the 1440 laptop 8 with the panel and 12 without', () => {
  const c = (w, o) => gridColumns(estimateGridWidth(w, o));
  assert.equal(c(390), 4); assert.equal(c(820), 8); assert.equal(c(1440, { panelOn: true }), 8); assert.equal(c(1440, { panelOn: false }), 12);
});
