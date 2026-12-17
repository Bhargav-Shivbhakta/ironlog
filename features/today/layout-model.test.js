import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './layout-model.js';

const types = (l) => l.map((w) => w.type), sizes = (l) => l.map((w) => w.size);
test('defaults: 17 widgets per size class, unique ids, the phone default is the Balanced preset', () => {
  for (const k of ['compact', 'medium', 'expanded']) { const l = L.defaultLayout(k); assert.equal(l.length, 17); assert.equal(new Set(l.map((w) => w.id)).size, 17); }
  assert.equal(L.presetOf(L.defaultLayout('compact')), 'balanced');
  assert.deepEqual(L.defaultLayout('large'), L.defaultLayout('expanded'));
  assert.equal(L.layoutKey('large'), 'expanded');
});
test('add puts the new widget first with a fresh id (photos can be added several times)', () => {
  let l = L.defaultLayout('compact'); const a = L.add(l, 'photos', 'L'); assert.equal(a.layout[0].id, 'photos-2'); assert.equal(a.layout[0].size, 'L'); assert.equal(a.layout.length, 18);
  const b = L.add(a.layout, 'photos', 'S'); assert.equal(b.id, 'photos-3');
  assert.throws(() => L.add(l, 'diet', 'XL'));
});
test('remove, resize, move, moveOnto work by id and never change the input', () => {
  const l = L.defaultLayout('compact'), snap = JSON.stringify(l);
  assert.equal(L.remove(l, 'diet-1').length, 16);
  assert.equal(L.resize(l, 'diet-1', 'L')[0].size, 'L');
  assert.deepEqual(types(L.move(l, 'diet-1', 1)).slice(0, 2), ['water', 'diet']);
  assert.equal(L.move(l, 'diet-1', -1)[0].type, 'diet');                      // at the start: stays
  assert.deepEqual(types(L.moveOnto(l, 'todo-1', 'diet-1')).slice(0, 3), ['todo', 'diet', 'water']);
  assert.equal(JSON.stringify(l), snap);
});
test('every preset keeps every widget, sizes follow the preset, unknown types go last at their own size', () => {
  let l = L.defaultLayout('compact'); l = L.add(l, 'mystery', 'L').layout;
  for (const P of L.PRESETS) {
    const out = L.applyPreset(l, P.id);
    assert.equal(out.length, l.length); assert.deepEqual(new Set(out.map((w) => w.id)), new Set(l.map((w) => w.id)));
    assert.equal(out.at(-1).type, 'mystery'); assert.equal(out.at(-1).size, 'L');
    assert.deepEqual(types(out).slice(0, 17), P.order);
  }
  assert.equal(L.presetOf(L.applyPreset(L.defaultLayout('compact'), 'focus')), 'focus');
  assert.deepEqual(sizes(L.applyPreset(L.defaultLayout('compact'), 'compact')), Array(17).fill('S'));
  assert.equal(L.presetOf(l), '');
});
test('a preset keeps settings and ids and drops page breaks', () => {
  let l = L.setSettings(L.defaultLayout('compact'), 'todo-1', { showDone: false });
  l = L.moveToPage(l, 'diet-1', 2, [['diet-1', 'water-1'], ['todo-1'], ['training-1']]).layout;
  const out = L.applyPreset(l, 'compact'); assert.ok(out.every((w) => !w.br)); assert.deepEqual(out.find((w) => w.id === 'todo-1').settings, { showDone: false });
});
test('moveToPage: goes first on that page, later widgets reflow, page 0 has no break', () => {
  const l = [{ id: 'a', type: 'a', size: 'S' }, { id: 'b', type: 'b', size: 'S' }, { id: 'c', type: 'c', size: 'S' }, { id: 'd', type: 'd', size: 'S' }];
  const pages = [['a', 'b'], ['c', 'd']];
  let r = L.moveToPage(l, 'a', 1, pages); assert.deepEqual(r.layout.map((w) => w.id), ['b', 'a', 'c', 'd']); assert.equal(r.layout[1].br, true); assert.equal(r.layout[2].br, undefined);
  r = L.moveToPage(l, 'd', 0, pages); assert.deepEqual(r.layout.map((w) => w.id), ['d', 'a', 'b', 'c']); assert.equal(r.layout[0].br, undefined);
  r = L.moveToPage(l, 'b', 2, pages); assert.deepEqual(r.layout.map((w) => w.id), ['a', 'c', 'd', 'b']); assert.equal(r.layout[3].br, true);   // a new, empty page: goes last
  assert.equal(L.moveToPage(l, 'zz', 1, pages).pos, -1);
});
test('history: undo and redo, one step per push, redo cleared by a new change, limit', () => {
  const h = L.createHistory(3); assert.equal(h.undo({ n: 1 }), null);
  h.push({ n: 0 }); h.push({ n: 1 }); assert.deepEqual(h.undo({ n: 2 }), { n: 1 }); assert.deepEqual(h.undo({ n: 1 }), { n: 0 }); assert.equal(h.canUndo(), false);
  assert.deepEqual(h.redo({ n: 0 }), { n: 1 }); h.push({ n: 1 }); assert.equal(h.canRedo(), false);
  for (let i = 0; i < 6; i++) h.push({ i }); let c = 0; while (h.undo({})) c++; assert.equal(c, 3);
});
