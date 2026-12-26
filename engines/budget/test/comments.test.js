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

// security review L4: each person writes only their own comment and reaction, one entry at a time (firestore.rules commentsChangeOk / reactionsChangeOk)
function pair() {
  const server = createMemoryServer({ clock: () => 1000 }), mk = (uid, other, at) => { const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 });
    let n = 0; const store = createStore({ backend, bus, ids: () => uid + 'i' + ++n }); store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => false });
    let k = 0; return createBudget({ store, bus, today: () => '2026-12-17', now: () => at, me: uid, partner: other, ids: () => uid + 'r' + ++k }); };
  return { server, ann: mk('ann', 'sam', 5000), sam: mk('sam', 'ann', 6000) };
}
const writes = (server) => { const out = []; const commit = server.commit; server.commit = (ops, ...a) => { out.push(...ops); return commit.call(server, ops, ...a); }; return out; };
test('L4: comments are added one by one (arrayUnion), so two people never lose each other\'s; Undo and remove take back only your own', async () => {
  const { server, ann, sam } = pair(); const cats = (await ann.book()).shared.categories; await ann.addTxn({ amount: '40', scope: 'shared', type: 'expense', categoryId: cats[0] && cats[0].id, who: 'ann', note: 'Shop' });
  const id = (await ann.book()).shared.transactions[0].id, sent = writes(server), doc = () => server.read('households/h1/transactions/' + id);
  const a = await ann.commentTxn('shared', id, 'Mine'); const s1 = await sam.commentTxn('shared', id, 'Thanks');
  const ops = sent.filter((o) => o.path && o.path.includes('/transactions/'));
  assert.ok(ops.length >= 2 && ops.every((o) => !Array.isArray((o.data || {}).comments)), 'never a whole array written');
  let t = doc(); assert.deepEqual(t.comments.map((c) => c.by + ':' + c.text), ['ann:Mine', 'sam:Thanks']);
  await a.undo(); t = doc(); assert.deepEqual(t.comments.map((c) => c.by + ':' + c.text), ['sam:Thanks'], 'Undo took back only my comment');
  assert.equal((await ann.uncommentTxn('shared', id, 6000)).error, 'Not your comment', 'ann cannot remove sam\'s');
  const ch = await sam.uncommentTxn('shared', id, 6000, 'Thanks a lot'); assert.equal(ch.ok, true);
  t = doc(); assert.deepEqual(t.comments.map((c) => c.text), ['Thanks a lot']);
  await ch.undo(); const rm = await sam.uncommentTxn('shared', id, 6000); assert.equal(rm.ok, true); assert.deepEqual(doc().comments, []);
  await rm.undo(); assert.equal(doc().comments.length, 1);
});
test('L4: a reaction writes only your own key; the other person\'s stays; "again for today" and a move to personal carry no one\'s notes', async () => {
  const { server, ann, sam } = pair(); const cats = (await ann.book()).shared.categories; await ann.addTxn({ amount: '40', scope: 'shared', type: 'expense', categoryId: cats[0] && cats[0].id, who: 'ann', note: 'Shop' });
  const id = (await ann.book()).shared.transactions[0].id, sent = writes(server), doc = () => server.read('households/h1/transactions/' + id);
  await ann.reactTxn('shared', id, 'ok'); const r = await sam.reactTxn('shared', id, 'thanks');
  assert.ok(sent.filter((o) => o.path && o.path.includes('/transactions/')).every((o) => !('reactions' in (o.data || {}))), 'never the whole map');
  assert.deepEqual(doc().reactions, { ann: 'ok', sam: 'thanks' });
  await r.undo(); assert.deepEqual(doc().reactions, { ann: 'ok' });
  await ann.commentTxn('shared', id, 'Hi'); assert.equal(doc().comments.length, 1); const again = await ann.againTxn('shared', id), copy = server.read('households/h1/transactions/' + again.id);
  assert.equal(copy.amount, doc().amount, 'the copy was made');
  assert.equal(copy.comments, undefined); assert.equal(copy.reactions, undefined);
});
test('C-3: an edit never writes the comments or reactions this device read; a refused edit is said plainly ("Someone changed this. Reload and try again.")', async () => {
  const { server, ann, sam } = pair(); const cats = (await ann.book()).shared.categories; await ann.addTxn({ amount: '40', scope: 'shared', type: 'expense', categoryId: cats[0] && cats[0].id, who: 'ann', note: 'Shop' });
  const id = (await ann.book()).shared.transactions[0].id, doc = () => server.read('households/h1/transactions/' + id);
  await ann.commentTxn('shared', id, 'Mine'); const t = (await ann.book()).shared.transactions.find((x) => x.id === id);
  await sam.commentTxn('shared', id, 'Newer, from Sam');                                             // ann's copy is now stale
  const sent = writes(server); await ann.editTxn('shared', id, { amount: '41', scope: 'shared', type: 'expense', categoryId: t.categoryId, who: 'ann', note: 'Market' });
  assert.ok(sent.every((o) => !('comments' in (o.data || {})) && !('reactions' in (o.data || {}))), 'the edit leaves the comment list alone');
  assert.deepEqual(doc().comments.map((c) => c.by), ['ann', 'sam'], 'Sam\'s newer comment survives ann\'s edit'); assert.equal(doc().note, 'Market');
  const said = []; ann.onRefused((m) => said.push(m));
  server.deny = (o) => (o.path.includes('/transactions/') ? 'permission-denied' : null);
  await ann.editTxn('shared', id, { amount: '42', scope: 'shared', type: 'expense', categoryId: t.categoryId, who: 'ann', note: 'Again' }); await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(said, ['Someone changed this. Reload and try again.']); assert.equal(ann.REFUSED, said[0]);
  server.deny = null; await ann.commentTxn('shared', id, 'x'); await new Promise((r) => setTimeout(r, 20));
  assert.equal(said.length, 1, 'a write that goes through says nothing');
});
