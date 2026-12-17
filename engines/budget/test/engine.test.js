// The Budget engine on the real store (in-memory backend) and bus: records, events, undo of every write, Mine vs Shared, reads under the budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createBudget } from '../engine.js';

function setup(today = '2026-12-17') {
  const bus = createBus({ now: () => 1 }), server = createMemoryServer({ clock: () => 1000 }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'i' + ++n });
  store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: () => false });
  const ev = []; for (const t of ['tx.added', 'bill.paid', 'bill.unpaid', 'budget.exceeded']) bus.on(t, (e) => ev.push([e.type, e.data]));
  let k = 0; const b = createBudget({ store, bus, today: () => today, now: () => 5000, me: 'ann', partner: 'sam', ids: () => 'r' + ++k });
  return { b, store, server, bus, ev, backend };
}
const settle = () => new Promise((r) => setTimeout(r, 5));
test('add, edit, delete, add again: each is one record, each has an Undo', async () => {
  const { b, server, ev } = setup();
  await b.put('categories', 'personal', { name: 'Groceries', budget: 100, color: '#111' }, 'cat1');
  const a = await b.addTxn({ amount: '40', scope: 'personal', type: 'expense', categoryId: 'cat1', note: 'shop' }); assert.ok(a.ok);
  const doc = server.read('users/ann/transactions/' + a.id); assert.equal(doc.amount, 40); assert.equal(doc.madeAt, 5000); assert.equal(doc.date, '2026-12-17');
  await b.addTxn({ amount: '70', scope: 'personal', type: 'expense', categoryId: 'cat1' }); await settle();
  assert.deepEqual(ev.map((e) => e[0]), ['tx.added', 'tx.added', 'budget.exceeded'], 'crossing the category limit says so once');
  const e = await b.editTxn('personal', a.id, { amount: '45', scope: 'personal', type: 'expense', categoryId: 'cat1', note: 'shop', date: '2026-12-16' }); assert.equal(server.read('users/ann/transactions/' + a.id).amount, 45);
  await e.undo(); assert.equal(server.read('users/ann/transactions/' + a.id).amount, 40);
  const d = await b.deleteTxn('personal', a.id); assert.equal((await b.book()).personal.transactions.length, 1); await d.undo(); assert.equal((await b.book()).personal.transactions.length, 2);
  const g = await b.againTxn('personal', a.id); assert.equal((await b.book()).personal.transactions.length, 3); await g.undo(); assert.equal((await b.book()).personal.transactions.length, 2);
  assert.equal((await b.addTxn({ amount: '0', scope: 'personal' })).error, 'Enter an amount');
});
test('Mine is in your space, Shared in the household; settle and undo', async () => {
  const { b, server } = setup();
  const a = await b.addTxn({ amount: '60', scope: 'shared', type: 'expense', categoryId: 'x', who: 'ann', note: 'dinner' });
  const doc = server.read('households/h1/transactions/' + a.id); assert.equal(doc.owedAmount, 30); assert.equal(doc.settled, false); assert.equal(server.list('users/ann/transactions').length, 0);
  const s = await b.settleUp(); assert.equal(server.read('households/h1/transactions/' + a.id).settled, true); await s.undo(); assert.equal(server.read('households/h1/transactions/' + a.id).settled, false);
  assert.equal((await b.settleUp(['nope'])).ok, false);
});
test('pay a bill: expense logged, marked paid, Undo puts both back; Unpay; shared bill splits half', async () => {
  const { b, server, ev } = setup();
  await b.put('bills', 'personal', { name: 'Internet', amount: 40, categoryId: 'u', dueDay: 16, freq: 'monthly', nextDue: null, lastLoggedMonth: null }, 'bill1');
  await b.put('bills', 'shared', { name: 'Rent', amount: 800, categoryId: 'u', dueDay: 28, freq: 'monthly', nextDue: null, lastLoggedMonth: null }, 'bill2');
  const p = await b.payBill('personal', 'bill1'); assert.equal(server.read('users/ann/bills/bill1').lastLoggedMonth, '2026-12'); assert.equal((await b.book()).personal.transactions[0].billId, 'bill1');
  await p.undo(); assert.equal(server.read('users/ann/bills/bill1').lastLoggedMonth, null); assert.equal((await b.book()).personal.transactions.length, 0);
  const r = await b.payBill('shared', 'bill2'); const t = (await b.book()).shared.transactions[0]; assert.deepEqual([t.owedAmount, t.who, t.settled], [400, 'ann', false]);
  const u = await b.unpayBill('shared', 'bill2'); assert.equal((await b.book()).shared.transactions.length, 0); assert.equal(server.read('households/h1/bills/bill2').lastLoggedMonth, null); await u.undo(); assert.equal((await b.book()).shared.transactions.length, 1);
  assert.deepEqual(ev.map((e) => e[0]).filter((x) => x.startsWith('bill')), ['bill.paid', 'bill.unpaid', 'bill.paid', 'bill.unpaid']);
  await b.put('bills', 'personal', { name: 'Insurance', amount: 90, categoryId: 'u', dueDay: 5, freq: 'quarterly', nextDue: '2026-12-05' }, 'bill3'); await b.payBill('personal', 'bill3'); assert.equal(server.read('users/ann/bills/bill3').nextDue, '2027-03-05');
});
test('repeat: a series logs what is due, once, and Undo removes it; auto-pay bills log themselves', async () => {
  const { b, server } = setup();
  const a = await b.addTxn({ amount: '15', scope: 'personal', type: 'expense', categoryId: 'x', note: 'gym', date: '2026-10-05', repeat: 'monthly' });
  const txns = (await b.book()).personal.transactions; assert.equal(txns.length, 3); assert.deepEqual(txns.map((t) => t.date).sort(), ['2026-10-05', '2026-11-05', '2026-12-05']);
  assert.equal((await b.runMaterialize()).made, 0, 'running again adds nothing');
  await a.undo(); assert.equal((await b.book()).personal.transactions.length, 0); assert.equal((await b.book()).personal.recurring.length, 0);
  await b.put('bills', 'personal', { name: 'Phone', amount: 30, categoryId: 'u', dueDay: 10, freq: 'monthly', auto: true, lastLoggedMonth: null }, 'ph');
  const m = await b.runMaterialize(); assert.equal(m.made, 1); assert.equal(server.read('users/ann/bills/ph').lastLoggedMonth, '2026-12'); await m.undo(); assert.equal((await b.book()).personal.transactions.length, 0); assert.equal(server.read('users/ann/bills/ph').lastLoggedMonth, null);
});
test('derived widget numbers and the read budget', async () => {
  const { b, store, server, backend } = setup();
  await b.put('categories', 'personal', { name: 'Groceries', budget: 600, color: '#111' }, 'g'); await b.put('categories', 'personal', { name: 'Eating out', budget: 200, color: '#111' }, 'e');
  await b.addTxn({ amount: '300', scope: 'personal', type: 'expense', categoryId: 'g', date: '2026-12-02' }); await b.addTxn({ amount: '100', scope: 'shared', type: 'expense', categoryId: 'g', who: 'sam', date: '2026-12-03' });
  await b.put('accounts', 'personal', { name: 'Checking', type: 'Checking', balance: 1840 }, 'a1');
  await b.put('bills', 'personal', { name: 'Electricity', amount: 64, categoryId: 'g', dueDay: 18, freq: 'monthly', lastLoggedMonth: null }, 'b1');
  await b.put('income', 'personal', { name: 'Payday', amount: 2100, frequency: 'Monthly', nextDate: '2026-12-31' }, 'i1');
  const d = await b.derived();
  assert.equal(d.month.limit, 800); assert.equal(d.month.spent, 350, 'a shared expense counts only your half'); assert.equal(d.month.left, 450);
  assert.deepEqual(d.needs.map((x) => x.kind), ['bill', 'settle']); assert.equal(d.needs[1].balance, -50);
  assert.equal(d.proj.pts.length, 31); assert.equal(d.proj.start, 1840); assert.ok(d.coming.some((c) => c.kind === 'pay' && c.amount === 2100));
  assert.ok(d.recent.length === 2 && d.recent[0].date >= d.recent[1].date);
  const before = backend.stats().reads; await b.book(); const used = backend.stats().reads - before; assert.ok(used <= 20, 'reads to open: ' + used);
});
