import test from 'node:test';
import assert from 'node:assert/strict';
import { allowed, viewOnly, notice } from './view-only.js';
import { destsFor } from './today/quick-add.js';

test('looking is allowed, every change is not (a new control is off until listed)', () => {
  for (const a of ['td.view|due', 'td.sheet.close', 'nt.pick|1', 'nt.sheet|all', 'un.open|todo', 'view.back', 'sheet.close', 'td.filter.clear|L']) assert.ok(allowed(a), a);
  for (const a of ['td.add|L', 'td.new|L', 'td.tick|1', 'td.del|1', 'td.rowmenu|1', 'td.sheet|exchange', 'nt.tick|1|2', 'nt.new', 'nt.del|1', 'nt.taskgo', 'un.do|x', 'td.something.new']) assert.ok(!allowed(a), a);
});
test('view-only is per app, from what the partner gave', () => {
  const may = (k) => k === 'tasks';
  assert.equal(viewOnly('todo', may), false); assert.equal(viewOnly('notes', may), true); assert.equal(viewOnly('schedule', may), false);
  assert.equal(notice('Sam', 'notes'), 'You can only view Sam’s Notes.');
});
test('quick add offers only what can be changed, and nothing at all for a view-only partner', () => {
  assert.deepEqual(destsFor(), ['To-Do', 'Grocery', 'Schedule', 'Notes']);
  assert.deepEqual(destsFor({ may: () => false }), []);
  assert.deepEqual(destsFor({ may: (k) => k === 'routines' }), ['Grocery', 'Schedule']);
});
