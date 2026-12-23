import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passes } from '../views.js';
import { device } from './helpers.js';

// Gap 4 (rating 2026-12-23): areas above lists. A list is in one area or none; the area filter shows the tasks of every list in it; Undo on each change.
test('areas: make one, put lists in it, filter by it, remove it; each with Undo', async () => {
  const { todo } = await device();
  await todo.addList('Clients'); await todo.addList('Admin'); await todo.addList('Garden');
  const id = (n) => todo.lists().find((l) => l.name === n).id;
  const a = await todo.addArea(' Work '); assert.equal(a.msg, 'Made the area "Work"'); assert.deepEqual(todo.areas().map((x) => x.name), ['Work']);
  assert.equal(await todo.addArea('work'), null);
  await todo.setListArea(id('Clients'), 'Work'); const b = await todo.setListArea(id('Admin'), 'Work'); await todo.setListArea(id('Garden'), 'Home');
  assert.deepEqual(todo.areas().map((x) => [x.name, x.lists.length]), [['Home', 1], ['Work', 2]]);
  await b.undo(); assert.equal(todo.lists().find((l) => l.name === 'Admin').area, null); await todo.setListArea(id('Admin'), 'Work');
  await todo.addFull({ title: 'Invoice', listId: id('Clients') }); await todo.addFull({ title: 'Mow', listId: id('Garden') });
  const f = { lists: todo.areas().find((x) => x.name === 'Work').lists };
  assert.deepEqual(todo.tasks().filter((t) => passes(t, f)).map((t) => t.title), ['Invoice']); assert.equal(todo.areas().find((x) => x.name === 'Work').open, 1);
  assert.equal(await todo.setListArea(id('Clients'), 'work'), null);    // same area, any case: nothing to do
  const rm = await todo.removeArea('Work'); assert.deepEqual(todo.areas().map((x) => x.name), ['Home']); assert.equal(todo.lists().find((l) => l.name === 'Clients').area, null);
  await rm.undo(); assert.deepEqual(todo.areas().map((x) => [x.name, x.lists.length]), [['Home', 1], ['Work', 2]]);
  await a.undo(); assert.deepEqual(todo.areas().map((x) => x.name), ['Home', 'Work']);   // Work still has lists, so it stays
});
