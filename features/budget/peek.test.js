import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peekBudget, peekKey } from './peek.js';
test('peek: shows this person\'s last body, never another person\'s, a plain line when there is none', async () => {
  const store = { [peekKey('ann', 'M', 'precision')]: '<b>$120 left</b>', [peekKey('bob', 'M', 'precision')]: '<b>$999 left</b>' };
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const defs = []; const reg = { register: (d) => defs.push(d) };
  await peekBudget({ uid: () => 'ann' }, reg, {}); assert.equal(defs[0].type, 'budget');
  assert.equal((await defs[0].load('M')).body, '<b>$120 left</b>'); assert.match((await defs[0].load('L')).body, /Opening/);
  const d2 = []; await peekBudget({}, { register: (d) => d2.push(d) }, {}); assert.match((await d2[0].load('M')).body, /Opening/, 'no known person: nothing from the cache');
  delete globalThis.localStorage;
});
