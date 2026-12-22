import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBought } from '../lines.js';
test('a line with nothing left open (all moved or dropped) does not count as bought', () => {
  assert.equal(isBought({ plannedQty: 2, carriedQty: 2, purchasedQty: 0 }), false);
  assert.equal(isBought({ plannedQty: 2, purchasedQty: 2 }), true);
});
