import test from 'node:test';
import assert from 'node:assert/strict';
import { typingIn, whenNotTyping } from './typing.js';
const field = { matches: () => true }, button = { matches: () => false }, body = {};
const doc = { activeElement: body, body }; const box = { ownerDocument: doc, contains: (x) => x === field || x === button };

test('typingIn: a focused text field inside, nothing else', () => {
  for (const [a, want] of [[body, false], [button, false], [field, true], [{ matches: () => true }, false]]) { doc.activeElement = a; assert.equal(typingIn(box), want); }
  assert.equal(typingIn(null), false);
});
test('a redraw waits until the field is left, and only the last one asked for runs', async () => {
  const ran = []; doc.activeElement = body; whenNotTyping('a', () => box, () => ran.push(1), 5); assert.deepEqual(ran, [1], 'nobody typing: at once');
  doc.activeElement = field; whenNotTyping('a', () => box, () => ran.push(2), 5); whenNotTyping('a', () => box, () => ran.push(3), 5);
  await new Promise((r) => setTimeout(r, 30)); assert.deepEqual(ran, [1]);
  doc.activeElement = body; await new Promise((r) => setTimeout(r, 30)); assert.deepEqual(ran, [1, 3]);
});
