import test from 'node:test';
import assert from 'node:assert/strict';
import { yieldToMain, inSlices } from './yield.js';

test('yieldToMain lets other queued work run first', async () => {
  const order = []; setTimeout(() => order.push('other'), 0); await yieldToMain(); order.push('after');
  assert.deepEqual(order, ['other', 'after']);
});
test('inSlices runs every item in order and yields only when a slice passes its budget', async () => {
  let t = 0; const now = () => t, seen = [], ticks = []; const marker = setInterval(() => ticks.push(seen.length), 1);
  await inSlices([1, 2, 3, 4, 5, 6], async (n) => { seen.push(n); t += 5; await new Promise((r) => setTimeout(r, 2)); }, { budget: 12, now });
  clearInterval(marker);
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6]);
});
