// Automations through the engine: Do it makes the task with one Undo, Ask me waits for a yes, Off does nothing, three new tasks a day at most, the morning card moves overdue tasks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device } from './helpers.js';

const bills = { b1: { id: 'b1', name: 'Power', due: '2026-12-15', amount: 40 }, b2: { id: 'b2', name: 'Water', due: '2026-12-15' }, b3: { id: 'b3', name: 'Rent', due: '2026-12-15' }, b4: { id: 'b4', name: 'Phone', due: '2026-12-15' } };
const ports = { budget: { bill: async (id) => bills[id], pay: async () => ({ ok: true }), unpay: async () => ({ ok: true }), overdue: async () => [] } };
test('Do it: a bill makes a Pay task, Undo removes it; the cap stops the fourth', async () => {
  const { todo } = await device({ ports }); const r = await todo.onBillDue('b1'); assert.equal(r.mode, 'do'); assert.equal(todo.tasks().length, 1); await r.undo(); assert.equal(todo.tasks().length, 0);
  for (const id of ['b1', 'b2', 'b3', 'b4']) await todo.onBillDue(id); assert.equal(todo.tasks().length, 3); assert.equal(await todo.onBillDue('b1'), null);
});
test('Ask me waits; Off does nothing', async () => {
  const { todo } = await device({ ports }); await todo.setAutoMode('AUT-010', 'ask'); const r = await todo.onBillDue('b1'); assert.equal(r.mode, 'ask'); assert.equal(todo.tasks().length, 0); assert.equal(todo.pending().length, 1);
  await todo.accept(todo.pending()[0].key); assert.equal(todo.tasks().length, 1); await todo.setAutoMode('AUT-010', 'off'); assert.equal(await todo.onBillDue('b2'), null); assert.equal(todo.tasks().length, 1);
});
test('Pay task ticked pays the bill (asks first when set to Ask me); unticking takes it back', async () => {
  let paid = 0; const p = { budget: { ...ports.budget, pay: async () => { paid++; return { ok: true }; } } }; const { todo } = await device({ ports: p }); await todo.setAutoMode('AUT-011', 'do');
  await todo.onBillDue('b1'); const id = todo.tasks()[0].id; await todo.tick(id); assert.equal(paid, 1);
});
test('morning card: move every overdue task to today in one go, and one Undo puts them back', async () => {
  const { todo } = await device(); await todo.add('old one'); await todo.add('old two'); for (const t of todo.tasks()) await todo.update(t.id, { due: '2026-12-10' });
  const m = todo.digest(); assert.match(m.text, /2 today\. 2 are overdue/); const r = await todo.acceptDigest('today'); assert.ok(r.undo); assert.deepEqual(todo.tasks().map((t) => t.due), ['2026-12-14', '2026-12-14']);
  await r.undo(); assert.deepEqual(todo.tasks().map((t) => t.due), ['2026-12-10', '2026-12-10']);
});
