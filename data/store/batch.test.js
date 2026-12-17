import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitBatches, MAX_OWN, MAX_LOOKUPS } from './batch.js';

const own = (i) => ({ lookups: 0, docs: 1, i });
const hh = (i) => ({ lookups: 1, docs: 1, i });
const partner = (i) => ({ lookups: 11, docs: 2, alone: true, i });
const pair = (i) => ({ lookups: 2, docs: 2, i });

test('own records split by 100', () => {
  const g = splitBatches(Array.from({ length: 250 }, (_, i) => own(i)));
  assert.deepEqual(g.map((b) => b.length), [100, 100, 50]); assert.equal(MAX_OWN, 100);
});
test('household records split by 20 (one rule lookup each)', () => {
  const g = splitBatches(Array.from({ length: 45 }, (_, i) => hh(i)));
  assert.deepEqual(g.map((b) => b.length), [20, 20, 5]); assert.equal(MAX_LOOKUPS, 20);
});
test('own and household records may share a batch; a partner pair is always alone', () => {
  const g = splitBatches([own(1), hh(2), partner(3), own(4), partner(5)]);
  assert.deepEqual(g.map((b) => b.map((o) => o.i)), [[1, 2], [3], [4], [5]]);
});
test('pantry pairs: 10 per batch', () => {
  const g = splitBatches(Array.from({ length: 25 }, (_, i) => pair(i)));
  assert.deepEqual(g.map((b) => b.length), [10, 10, 5]);
});
test('order is kept and nothing is lost', () => {
  const ops = Array.from({ length: 57 }, (_, i) => (i % 5 === 0 ? partner(i) : i % 2 ? hh(i) : own(i)));
  assert.deepEqual(splitBatches(ops).flat().map((o) => o.i), ops.map((o) => o.i));
});
