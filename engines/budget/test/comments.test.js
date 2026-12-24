// Comments on shared transactions (rating gap 8). Made-up money.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createBudget } from '../engine.js';

function setup() {
  const bus = createBus({ now: () => 1 }), server = createMemoryServer({ clock: () => 1000 }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: () => false });
  let k = 0; return createBudget({ store, bus, today: () => '2026-12-17', now: () => 5000, me: 'ann', partner: 'sam', ids: () => 'r' + ++k });
}
test('a comment is kept with who and when, an edit keeps it, an empty one is refused, Undo takes it back', async () => {
  const b = setup(); const cats = (await b.book()).shared.categories; const a = await b.addTxn({ amount: '40', scope: 'shared', type: 'expense', categoryId: cats[0] && cats[0].id, who: 'ann', note: 'Shop' });
  const id = (await b.book()).shared.transactions[0].id;
  assert.equal((await b.commentTxn('shared', id, '   ')).error, 'Write a comment');
  const r = await b.commentTxn('shared', id, 'Split the receipt later'); assert.equal(r.ok, true);
  let t = (await b.book()).shared.transactions[0]; assert.deepEqual(t.comments, [{ by: 'ann', at: 5000, text: 'Split the receipt later' }]);
  await b.editTxn('shared', id, { amount: '40', scope: 'shared', type: 'expense', categoryId: t.categoryId, who: 'ann', note: 'Market' });
  t = (await b.book()).shared.transactions[0]; assert.equal(t.note, 'Market'); assert.equal(t.comments.length, 1);
  await r.undo(); assert.ok(!((await b.book()).shared.transactions[0].comments || []).length); assert.ok(a);
});
