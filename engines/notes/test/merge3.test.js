// Gap 8 (Notes rating 2026-12-24): two people editing one note at once: a block-by-block three-way merge instead of "the later save wins".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocks, merge3 } from '../merge3.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { device } from './helpers.js';

const D = (...l) => l.map((x) => (x.startsWith('<') ? x : '<div>' + x + '</div>')).join('');
test('blocks: whole top-level elements and text between them', () => {
  assert.deepEqual(blocks('x<div>a<b>z</b></div><br><ul><li>1</li><li>2</li></ul>tail'), ['x', '<div>a<b>z</b></div>', '<br>', '<ul><li>1</li><li>2</li></ul>', 'tail']);
  assert.deepEqual(blocks('<div>open'), ['<div>open']); assert.deepEqual(blocks(''), []);
});
test('edits to different lines both stay; the same line changed twice keeps both versions', () => {
  const base = D('a', 'b', 'c');
  assert.deepEqual(merge3(base, D('a!', 'b', 'c'), D('a', 'b', 'c?')), { html: D('a!', 'b', 'c?'), conflicts: 0 });
  assert.deepEqual(merge3(base, D('a', 'b', 'c', 'mine'), D('theirs', 'a', 'b', 'c')), { html: D('theirs', 'a', 'b', 'c', 'mine'), conflicts: 0 });
  assert.deepEqual(merge3(base, D('a', 'c'), D('a', 'b', 'c', 'd')), { html: D('a', 'c', 'd'), conflicts: 0 });     // a line I deleted stays deleted
  assert.deepEqual(merge3(base, D('a!', 'b', 'c'), D('a?', 'b', 'c')), { html: D('a?', 'a!', 'b', 'c'), conflicts: 1 });
  assert.deepEqual(merge3(base, D('a!', 'b', 'c'), D('a!', 'b', 'c')), { html: D('a!', 'b', 'c'), conflicts: 0 });
  assert.equal(merge3(base, base, D('x')).html, D('x')); assert.equal(merge3(base, D('y'), base).html, D('y'));
});
test('a list or a table is one block: two people adding to one list keep both lists', () => {
  const base = D('Shopping', '<ul><li>milk</li></ul>');
  const r = merge3(base, D('Shopping', '<ul><li>milk</li><li>eggs</li></ul>'), D('Shopping', '<ul><li>milk</li><li>bread</li></ul>'));
  assert.equal(r.conflicts, 1); assert.match(r.html, /bread/); assert.match(r.html, /eggs/);
});
test('engine: two phones edit one shared note at once; nothing typed is lost and both end with the same text', async () => {
  const server = createMemoryServer({}), bk = [0, 1].map(() => createMemoryBackend({ server }));
  const A = await device({ server, uid: 'alex', backend: bk[0] }), B = await device({ server, uid: 'sam', backend: bk[1] });
  const id = (await A.notes.newList({ title: 'Trip', type: 'note', html: D('Day one', 'Day two') })).ids.find((x) => A.notes.headOf(x)); await A.notes.share(id, 'household');
  await B.notes.load(); const base = B.notes.headOf(id).html; assert.equal(base, D('Day one', 'Day two'));
  await A.notes.setHtml(id, D('Day one: beach', 'Day two'), { base }); await B.notes.load();       // Sam's phone hears Alex's save while Sam is typing
  await B.notes.setHtml(id, D('Day one', 'Day two: hike'), { base });
  assert.equal(B.notes.takeJoined(id).html, D('Day one: beach', 'Day two: hike')); assert.equal(B.notes.headOf(id).html, D('Day one: beach', 'Day two: hike'));
  await A.notes.load(); assert.equal(A.notes.headOf(id).html, D('Day one: beach', 'Day two: hike'));
  assert.equal(B.notes.takeJoined(id), null);                                                       // handed out once
});
