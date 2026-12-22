import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGroup, makeExpense, balances, transfers } from '../groups.js';
import { bankGateway } from '../services/bank-server.js';
import { importBank, autoImport } from '../services/bank-import.js';

test('groups: unequal three-way split in two currencies ends even, with the fewest payments', () => {
  const g = makeGroup({ id: 'g', name: ' Trip ', currency: 'USD', people: 'Ann, Bo, Cy, Bo' }).group;
  assert.deepEqual(g.people.map((p) => p.name), ['Ann', 'Bo', 'Cy']);
  const add = (f, id) => g.expenses.push(makeExpense(g, { among: ['p0', 'p1', 'p2'], ...f }, { id, date: '2027-01-02' }).expense);
  add({ amount: '100', payer: 'p0' }, 'a'); add({ amount: '30', currency: 'EUR', rate: '1.1', payer: 'p1' }, 'b');
  const b = balances(g); assert.equal(Object.values(b).reduce((s, v) => s + v, 0), 0);
  const t = transfers(g); assert.ok(t.length <= 2);
  for (const x of t) g.payments.push({ ...x });
  assert.deepEqual(Object.values(balances(g)), [0, 0, 0]);
  assert.ok(makeGroup({ name: 'x', people: 'One', currency: 'USD' }).error);
  assert.ok(makeExpense(g, { amount: '5', currency: 'EUR', among: ['p0'] }, { id: 'c' }).error);
  assert.ok(makeExpense(g, { amount: '5', among: [] }, { id: 'c' }).error);
});

test('bank gateway: names map to the server callables; sync reads feed rows newer than the cursor', async () => {
  const calls = [], call = async (n, b) => { calls.push([n, b]); if (n === 'bankStatus') return { enabled: true, providers: ['plaid'], regions: ['US'], connections: [{ id: 'c1', provider: 'plaid' }] }; if (n === 'bankExchange') return { itemId: 'c1' }; return {}; };
  const rows = [{ id: 'old', amountMinor: -100, date: '2027-01-01', syncedAt: 5 }, { id: 'new', amountMinor: -1250, date: '2027-01-02', name: 'Cafe', syncedAt: 20, replaces: 'old' }, { id: 'gone', removed: true, syncedAt: 30 }];
  const g = bankGateway(call, { query: async () => rows });
  assert.equal((await g('bank.config', {})).enabled, true);
  assert.equal((await g('bank.exchange', { provider: 'plaid', publicToken: 'p' })).accounts.length, 1);
  const r = await g('bank.sync', { connectionId: 'c1', cursor: '5' });
  assert.deepEqual(r.added.map((x) => [x.id, x.amount, x.pendingId]), [['new', -12.5, 'old']]);
  assert.deepEqual(r.removed, ['gone']); assert.equal(r.cursor, '30');
  await g('bank.disconnect', { connectionId: 'c1' });
  assert.deepEqual(calls.map((c) => c[0]), ['bankStatus', 'bankExchange', 'bankSyncNow', 'bankUnlink']);
  await g('receipts.read', {}); assert.equal(calls.at(-1)[0], 'receipts.read');
});

test('bank import: rows wait for review once; a deleted row never comes back; undo removes them; the quiet sync needs the switch', async () => {
  let settings = { services: {} }; const txns = []; let n = 0;
  const eng = { ids: () => 'i' + ++n, now: () => 1e9, store: {}, ref: () => ({}), settings: async (p) => (p ? Object.assign(settings, p) : settings), book: async () => ({ personal: { transactions: txns }, shared: {} }),
    mk: async (s, k, rec, id) => txns.push({ ...rec, id }), del: async (s, k, id) => { const i = txns.findIndex((t) => t.id === id), [gone] = txns.splice(i, 1); return async () => txns.push(gone); } };
  const services = { bank: { config: async () => ({ enabled: true, connections: [{ id: 'c1', state: 'ok' }] }), sync: async () => ({ ok: true, add: [{ bankId: 'b1', amount: 4, type: 'expense', date: '2027-01-02', status: 'review' }], update: [], remove: [], cursor: '9' }) } };
  assert.deepEqual(await autoImport({ eng, services }), { added: 0 });
  settings.services = { bank: true };
  const r = await autoImport({ eng, services }); assert.equal(r.added, 1); assert.equal(txns[0].status, 'review');
  assert.equal((await autoImport({ eng, services })).added, 0, 'not again within six hours');
  await r.undo(); assert.equal(txns.length, 0);
  assert.equal((await importBank({ eng, services, conn: { id: 'c1' } })).added, 0, 'undone or deleted rows stay away'); assert.equal(settings.bankCursor.c1, '9');
});
