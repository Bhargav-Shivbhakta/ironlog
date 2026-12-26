// Edit history with bulk undo, and reactions (rating gap 8). Made-up money.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createBudget } from '../engine.js';
import { push, MAX } from '../changelog.js';

function setup(server = createMemoryServer({ clock: () => 1000 })) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: () => false });
  let k = 0; return { server, b: createBudget({ store, bus, today: () => '2026-12-17', now: () => 5000 + k, me: 'ann', partner: 'sam', ids: () => 'r' + ++k }) };
}
const txs = async (b) => (await b.book()).personal.transactions.map((t) => t.note + ':' + t.amount).sort();
test('every add, change and delete is in the history; undo back to a point undoes them newest first, and that is undone in one step', async () => {
  const { b, server } = setup(), cat = ((await b.book()).personal.categories[0] || {}).id || '', f = (amount, note) => ({ amount, scope: 'personal', type: 'expense', categoryId: cat, note });
  await b.addTxn(f('10', 'Lunch')); await b.addTxn(f('20', 'Taxi'));
  const taxi = (await b.book()).personal.transactions.find((t) => t.note === 'Taxi'), lunch = (await b.book()).personal.transactions.find((t) => t.note === 'Lunch');
  await b.editTxn('personal', taxi.id, f('25', 'Taxi')); await b.deleteTxn('personal', lunch.id);
  const h = await b.history(); assert.deepEqual(h.map((e) => e.label), ['Lunch deleted', 'Taxi changed', 'Taxi added', 'Lunch added']);
  assert.deepEqual(await txs(b), ['Taxi:25']);
  const r = await b.undoTo(h[2].id); assert.equal(r.n, 3); assert.deepEqual(await txs(b), ['Lunch:10']); assert.deepEqual((await b.history()).map((e) => e.label), ['Lunch added']);
  await r.undo(); assert.deepEqual(await txs(b), ['Taxi:25']); assert.equal((await b.history()).length, 4);
  assert.equal((await setup(server).b.history()).length, 4);                     // kept in the account, not only in memory
  assert.equal((await b.undoTo('nope')).ok, false);
});
test('the history keeps the newest 50; reactions are one per person and toggle, with Undo', async () => {
  let l = []; for (let i = 0; i < 60; i++) l = push(l, { id: 'e' + i }); assert.equal(l.length, MAX); assert.equal(l[0].id, 'e59');
  const { b } = setup(), cat = (await b.book()).shared.categories[0]; await b.addTxn({ amount: '40', scope: 'shared', type: 'expense', categoryId: cat && cat.id, who: 'ann', note: 'Shop' });
  const id = (await b.book()).shared.transactions[0].id;
  const r = await b.reactTxn('shared', id, 'thanks'); assert.equal(r.on, true); assert.deepEqual((await b.book()).shared.transactions[0].reactions, { ann: 'thanks' });
  assert.equal((await b.reactTxn('shared', id, 'thanks')).on, false); assert.deepEqual((await b.book()).shared.transactions[0].reactions || {}, {}, 'only my key is removed (review L4)');
  assert.equal((await b.reactTxn('shared', id, 'nope')).ok, false);
});
