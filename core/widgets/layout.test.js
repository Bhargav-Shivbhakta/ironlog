import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZES, spanFor, place, rowFit, sizesFor, normalize } from './layout.js';

test('size table: S 2x2, M 4x2, L 4x4, Wide 8x4, Tall 4x8', () => {
  assert.deepEqual(SIZES, { S: [2, 2], M: [4, 2], L: [4, 4], W: [8, 4], T: [4, 8] });
});
test('spanFor: on 4 columns (phone) Wide and Tall are drawn as Large; tablet and laptop keep 8x4 and 4x8', () => {
  assert.deepEqual(spanFor('W', 4), [4, 4]);
  assert.deepEqual(spanFor('W', 8), [8, 4]);
  assert.deepEqual(spanFor('W', 12), [8, 4]);
  assert.deepEqual(spanFor('T', 4), [4, 4]);
  assert.deepEqual(spanFor('T', 8), [4, 8]);
  assert.deepEqual(spanFor('T', 12), [4, 8]);
  assert.deepEqual(spanFor('L', 4), [4, 4]);
  assert.deepEqual(spanFor('S', 4), [2, 2]);
  assert.throws(() => spanFor('X', 4));
});
test('phone offers S, M, L only; tablet and laptop add Wide and Tall', () => {
  assert.deepEqual(sizesFor(4), ['S', 'M', 'L']);
  assert.deepEqual(sizesFor(8), ['S', 'M', 'L', 'W', 'T']);
  assert.deepEqual(sizesFor(12), ['S', 'M', 'L', 'W', 'T']);
});
test('place packs like grid-auto-flow: dense, in saved order', () => {
  // 4 columns: S S | M below | L
  const p = place([{ id: 'a', size: 'S' }, { id: 'b', size: 'S' }, { id: 'c', size: 'M' }, { id: 'd', size: 'L' }], 4);
  assert.deepEqual(p.map(x => [x.id, x.col, x.row]), [['a', 0, 0], ['b', 2, 0], ['c', 0, 2], ['d', 0, 4]]);
  assert.equal(p.rows, 8);
});
test('place fills the hole an earlier, wider item left (dense)', () => {
  // 8 columns: Tall(4x8) then Wide(8x4) cannot sit beside it, so it goes below; a Small then fills beside the Tall
  const p = place([{ id: 't', size: 'T' }, { id: 'w', size: 'W' }, { id: 's', size: 'S' }], 8);
  assert.deepEqual(p.map(x => [x.id, x.col, x.row]), [['t', 0, 0], ['w', 0, 8], ['s', 4, 0]]);
});
test('place on 12 columns puts Tall, Wide-less L and M side by side', () => {
  const p = place([{ id: 't', size: 'T' }, { id: 'l', size: 'L' }, { id: 'm', size: 'M' }, { id: 's', size: 'S' }], 12);
  assert.deepEqual(p.map(x => [x.id, x.col, x.row]), [['t', 0, 0], ['l', 4, 0], ['m', 8, 0], ['s', 8, 2]]);
});
test('place never overlaps and never exceeds the columns, for any mix', () => {
  const kinds = ['S', 'M', 'L', 'W', 'T'];
  for (const cols of [4, 8, 12]) for (let seed = 1; seed < 40; seed++) {
    const items = Array.from({ length: 9 }, (_, i) => ({ id: 'i' + i, size: kinds[(seed * (i + 3) + i * i) % 5] }));
    const taken = new Set();
    for (const it of place(items, cols)) {
      const [c, r] = spanFor(it.size, cols);
      assert.ok(it.col + c <= cols, 'inside the columns');
      for (let y = it.row; y < it.row + r; y++) for (let x = it.col; x < it.col + c; x++) { const k = x + ',' + y; assert.ok(!taken.has(k), 'overlap at ' + k); taken.add(k); }
    }
  }
});
test('rowFit: the h-class that shows a row once the widget is tall enough (10 px steps, 100..700)', () => {
  assert.equal(rowFit(60), ' h100');
  assert.equal(rowFit(100), ' h100');
  assert.equal(rowFit(152), ' h160');
  assert.equal(rowFit(300), ' h300');
  assert.equal(rowFit(9999), ' h700');
  assert.equal(rowFit(0, true), '');
});
test('normalize keeps valid items, drops unknown sizes, adds a default id', () => {
  const out = normalize([{ id: 'x', type: 'diet', size: 'M' }, { type: 'todo', size: 'Q' }, { type: 'clock' }]);
  assert.deepEqual(out.map(o => [o.id, o.type, o.size]), [['x', 'diet', 'M'], ['clock-2', 'clock', 'M']]);
});
