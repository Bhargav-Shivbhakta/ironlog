// Steps inside steps (gap 4, rating 2026-12-23): up to 3 levels, reading order kept, ticking and deleting carry the inner steps, Undo on each change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addStep, tickStep, delStep, indentStep, outdentStep, stepDepth, STEP_DEPTH } from '../actions.js';
import { exportCSV, importCSV } from '../exchange.js';
import { normalize } from '../model.js';
import { device } from './helpers.js';

const S = (...ids) => ids.map((id) => ({ id, title: id.toUpperCase(), done: false }));
const shape = (l) => l.map((s) => s.id + (s.parent ? '<' + s.parent : '') + (s.done ? '*' : '')).join(' ');
test('indent and outdent keep the reading order and the levels', () => {
  let l = S('a', 'b', 'c', 'd');
  assert.equal(indentStep(l, 'a'), null);                       // nothing above
  l = indentStep(l, 'b'); assert.equal(shape(l), 'a b<a c d');
  l = indentStep(l, 'c'); assert.equal(shape(l), 'a b<a c<a d');      // c's step above at its own level is a, so c joins a (after b)
  l = indentStep(l, 'c'); assert.equal(shape(l), 'a b<a c<b d');
  assert.equal(stepDepth(l, l[2]), 2); assert.equal(indentStep(l, 'c'), null);   // 3 levels at most
  assert.equal(STEP_DEPTH, 3);
  l = outdentStep(l, 'b'); assert.equal(shape(l), 'a b c<b d');       // b comes out with c inside it
  assert.equal(outdentStep(l, 'a'), null);
  l = indentStep(indentStep(S('a', 'b', 'c'), 'b'), 'c'); l = indentStep(l, 'c'); assert.equal(shape(l), 'a b<a c<b');
  assert.equal(shape(outdentStep(l, 'b')), 'a b c<b');
});
test('adding inside a step goes after the steps already in it; too deep adds at the end', () => {
  let l = addStep(S('a', 'b'), 'x', 'x', 'a'); assert.equal(shape(l), 'a x<a b');
  l = addStep(l, 'y', 'y', 'a'); assert.equal(shape(l), 'a x<a y<a b');
  l = addStep(l, 'z', 'z', 'x'); assert.equal(shape(l), 'a x<a z<x y<a b');
  l = addStep(l, 'w', 'w', 'z'); assert.equal(shape(l), 'a x<a z<x y<a b w');
});
test('ticking a step ticks the steps inside it; unticking one inside unticks the steps around it; deleting takes the inner steps', () => {
  let l = indentStep(indentStep(indentStep(S('a', 'b', 'c', 'd'), 'b'), 'c'), 'c');
  l = tickStep(l, 'a'); assert.equal(shape(l), 'a* b<a* c<b* d');
  l = tickStep(l, 'c'); assert.equal(shape(l), 'a b<a c<b d');
  assert.equal(shape(delStep(l, 'b')), 'a d');
});
test('the parent survives normalize, CSV export and import; Todoist INDENT 3 is a step inside a step', () => {
  const t = normalize({ id: 't1', title: 'Move house', subtasks: [{ id: 'a', title: 'Pack', done: false }, { id: 'b', title: 'Kitchen', done: true, parent: 'a' }] });
  assert.equal(t.subtasks[1].parent, 'a'); assert.equal(normalize({ id: 't', title: 'x', subtasks: [{ id: 'a', title: 'y' }] }).subtasks[0].parent, undefined);
  const csv = exportCSV([t]); assert.match(csv, /\[ \] Pack \| \[x\] > Kitchen/);
  const back = importCSV(csv).tasks[0]; assert.deepEqual(back.subtasks.map((s) => [s.title, s.parent ? back.subtasks.find((x) => x.id === s.parent).title : null, s.done]), [['Pack', null, false], ['Kitchen', 'Pack', true]]);
  const td = 'TYPE,CONTENT,PRIORITY,INDENT\ntask,Move house,4,1\ntask,Pack,4,2\ntask,Kitchen,4,3\ntask,Plates,4,4\ntask,Book van,4,2\n';
  const m = importCSV(td).tasks[0]; assert.deepEqual(m.subtasks.map((s) => [s.title, s.parent ? m.subtasks.find((x) => x.id === s.parent).title : null]), [['Pack', null], ['Kitchen', 'Pack'], ['Plates', 'Kitchen'], ['Book van', null]]);
});
test('engine: add inside, indent and outdent with Undo', async () => {
  const { todo } = await device();
  await todo.addFull({ title: 'Move house', subtasks: [{ id: 'a', title: 'Pack', done: false }, { id: 'b', title: 'Kitchen', done: false }] });
  const id = todo.tasks()[0].id;
  const r = await todo.indentStep(id, 'b'); assert.equal(todo.byId(id).subtasks[1].parent, 'a');
  await r.undo(); assert.equal(todo.byId(id).subtasks[1].parent, undefined);
  await todo.indentStep(id, 'b'); await todo.addStep(id, 'Plates', 'b'); assert.equal(shape(todo.byId(id).subtasks).replace(/s\w+/, 'p'), 'a b<a p<b');
  assert.equal(await todo.indentStep(id, 'a'), null);
  const o = await todo.outdentStep(id, 'b'); assert.equal(todo.byId(id).subtasks[1].parent, undefined); await o.undo(); assert.equal(todo.byId(id).subtasks[1].parent, 'a');
});
