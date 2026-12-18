import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peekBudget, peekKey } from './peek.js';
test('peek: Budget is private (CEO 2026-12-18): a plain line only, never a kept body, for any person', async () => {
  const store = { [peekKey('ann', 'M', 'precision')]: '<b>$120 left</b>' }; let reads = 0;
  globalThis.localStorage = { getItem: (k) => { reads++; return store[k] ?? null; }, setItem: (k, v) => { store[k] = v; } };
  const defs = []; const reg = { register: (d) => defs.push(d) };
  await peekBudget({ uid: () => 'ann' }, reg, {}); assert.equal(defs[0].type, 'budget');
  for (const s of ['S', 'M', 'L']) { const b = (await defs[0].load(s)).body; assert.match(b, /Opening/); assert.doesNotMatch(b, /\$/); }
  assert.equal(reads, 0, 'the device copy is never read');
  delete globalThis.localStorage;
});
