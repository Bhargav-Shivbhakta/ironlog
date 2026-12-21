// SCH-085 / SCH-104 port: Schedule edits, moves and deletes a To-Do task through the adapter, and one Undo takes each back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHousehold } from './harness.js';

test('todo adapter: get, edit (name, day, time, priority, notes), remove, each with one Undo; a task moved to a later day leaves today’s block', async () => {
  const h = await makeHousehold({ seed: false }), a = await h.adapter('todo'), td = await h.engine('todo');
  const today = h.today(), later = '2099-01-01';
  const { id } = await a.add({ title: 'Renew passport', due: today });
  await td.block(id, { blockId: 'b1' });
  const before = await a.get(id);
  assert.equal((await a.forBlock(today, 'b1')).length, 1);
  const r = await a.edit(id, { title: 'Renew passport online', due: later, dueTime: '09:30', priority: 3, est: 45, notes: 'bring photos' });
  assert.equal(r.ok, true);
  const after = await a.get(id);
  assert.deepEqual([after.title, after.due, after.dueTime, after.priority, after.est, after.notes], ['Renew passport online', later, '09:30', 3, 45, 'bring photos']);
  assert.equal((await a.forBlock(today, 'b1')).length, 0, 'not shown today once it is due later');
  await r.undo();
  assert.deepEqual(await a.get(id), before);
  assert.equal((await a.edit(id, { title: '   ' })).ok, false, 'an empty name is refused');
  const d = await a.remove(id);
  assert.equal(d.ok, true); assert.equal(await a.get(id), null);
  await d.undo(); assert.deepEqual(await a.get(id), before);
  h.stop();
});
