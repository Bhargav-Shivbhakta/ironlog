import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quickDest, DESTS } from './quick.js';
test('the old Ask bar rules pick the destination', () => {
  assert.equal(quickDest('buy milk'), 'Grocery'); assert.equal(quickDest('Need eggs'), 'Grocery'); assert.equal(quickDest('note: wifi code'), 'Notes');
  assert.equal(quickDest('call Sam 6pm'), 'Schedule'); assert.equal(quickDest('lunch 12:30'), 'Schedule'); assert.equal(quickDest('pay the water bill'), 'To-Do'); assert.equal(quickDest(''), 'To-Do');
  for (const q of ['buy x', 'note x', 'call 6pm', 'x']) assert.ok(DESTS.includes(quickDest(q)));
});
