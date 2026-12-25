// A recipe handed over from Grocery's Paprika import (lead 2026-12-25): packed into the address, unpacked by Diet's Import a recipe; untrusted, cut to size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packPaste, unpackPaste, PASTE_MARK, parseText } from '../recipe-import.js';

test('round trip: name, servings and the lines; broken or empty is nothing', () => {
  const r = unpackPaste('#diet-recipes?' + PASTE_MARK + packPaste({ name: 'Dal <b>', servings: '4 people', ingredients: ['200 g red lentils', '1 onion', 'Spices:'] }));
  assert.deepEqual(r, { name: 'Dal b', servings: 4, text: '200 g red lentils\n1 onion\nSpices:' }); assert.equal(parseText(r.text)[0].qty, 200);
  assert.equal(unpackPaste('#diet-recipes?paste=!!!'), null); assert.equal(unpackPaste('#x'), null); assert.equal(unpackPaste(PASTE_MARK + packPaste({ name: 'X', ingredients: [] })), null);
  assert.equal(unpackPaste(PASTE_MARK + packPaste({ name: 'X', servings: '900', ingredients: ['a'] })).servings, 50);
});
