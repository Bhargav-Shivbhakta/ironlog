// site/landing/joined.js: "already on the list" from this browser's memory only (the server gives the same answer either way).
import test from 'node:test';
import assert from 'node:assert/strict';
const box = new Map(); globalThis.localStorage = { getItem: (k) => (box.has(k) ? box.get(k) : null), setItem: (k, v) => box.set(k, String(v)) };
const { sentBefore, remember, forget } = await import('../joined.js');
test('remembers a short hash per address (any case), never the address; forgets on leave; keeps 10', async () => {
  assert.equal(await sentBefore('Sam@Example.test'), false);
  await remember('Sam@Example.test'); assert.equal(await sentBefore(' sam@example.test '), true); assert.equal(await sentBefore('kim@example.test'), false);
  assert.ok(!box.get('wrenna.waitlist.sent').includes('example'), 'no address stored'); assert.match(JSON.parse(box.get('wrenna.waitlist.sent'))[0], /^[0-9a-f]{16}$/);
  await forget('sam@example.test'); assert.equal(await sentBefore('sam@example.test'), false);
  for (let i = 0; i < 15; i++) await remember(`p${i}@example.test`); assert.equal(JSON.parse(box.get('wrenna.waitlist.sent')).length, 10);
  box.set('wrenna.waitlist.sent', 'not json'); assert.equal(await sentBefore('p1@example.test'), false, 'a broken store is empty, never a throw');
});
