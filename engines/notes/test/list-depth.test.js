// Gap 10 (Notes rating 2026-12-24): a third level in a checklist (an item inside a sub-item). Two-level lists stay as the live app (golden-list.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../list.js';
import { device } from './helpers.js';

const I = (id, parent = null, done = false) => ({ id, t: id.toUpperCase(), done, parent });
const shape = (l) => l.map((x) => x.id + (x.parent ? '<' + x.parent : '') + (x.done ? '*' : '')).join(' ');
const base = () => [I('trip'), I('bag', 'trip'), I('toiletries', 'trip'), I('food')];

test('Tab on a sub-item puts it inside the sub-item above; not deeper than three levels; Shift+Tab takes it out', () => {
  let l = L.indent(base(), 'toiletries'); assert.equal(shape(l), 'trip bag<trip toiletries<bag food');
  assert.equal(L.depthOf(l, l[2]), 2); assert.equal(L.indent(l, 'toiletries'), null);
  assert.equal(L.indent(base(), 'bag'), null);                                 // no sub-item above it
  assert.equal(L.indent(L.indent(base(), 'toiletries'), 'bag'), null);         // it has an item inside: no fourth level
  l = L.outdent(l, 'toiletries'); assert.equal(shape(l), 'trip bag<trip toiletries<trip food');
});
test('ticks, progress, rows and delete go through all three levels', () => {
  let l = [I('trip'), I('bag', 'trip'), I('socks', 'bag'), I('shirts', 'bag'), I('map', 'trip')];
  assert.deepEqual(L.units(l).map((x) => x.id), ['socks', 'shirts', 'map']);
  l = L.toggle(l, 'bag').items; assert.equal(shape(l), 'trip bag<trip* socks<bag* shirts<bag* map<trip');
  assert.equal(L.prog(l).pct, 67); l = L.toggle(l, 'map').items; assert.equal(l[0].done, true);       // the top is done when everything inside is
  l = L.toggle(l, 'socks').items; assert.equal(shape(l), 'trip bag<trip socks<bag shirts<bag* map<trip*');
  assert.deepEqual(L.rows(l, 'keep').map((r) => [r.it.id, r.depth || (r.sub ? 1 : 0)]), [['trip', 0], ['bag', 1], ['socks', 2], ['shirts', 2], ['map', 1]]);
  assert.equal(shape(L.delItem(l, 'bag')), 'trip map<trip*');
  assert.equal(shape(L.regroup([I('socks', 'bag'), I('trip'), I('bag', 'trip')])), 'trip bag<trip socks<bag');
});
test('move earlier / later keeps the items inside with their parent', () => {
  const l = [I('trip'), I('bag', 'trip'), I('socks', 'bag'), I('map', 'trip'), I('food')];
  assert.equal(shape(L.move(l, 'map', -1)), 'trip map<trip bag<trip socks<bag food');
  assert.equal(shape(L.move(l, 'trip', 1)), 'food trip bag<trip socks<bag map<trip');
});
test('engine: indent into a sub-item and back, each with Undo', async () => {
  const { notes: E } = await device();
  const id = (await E.newList({ title: 'Trip', items: ['Trip', 'Bag', 'Toiletries'] })).ids.find((x) => E.headOf(x)), it = (t) => E.itemsOf(id).find((x) => x.t === t).id;
  await E.indent(id, it('Bag')); await E.indent(id, it('Toiletries')); const r = await E.indent(id, it('Toiletries'));
  assert.equal(E.itemsOf(id).find((x) => x.t === 'Toiletries').parent, it('Bag')); await r.undo(); assert.equal(E.itemsOf(id).find((x) => x.t === 'Toiletries').parent, it('Trip'));
});
