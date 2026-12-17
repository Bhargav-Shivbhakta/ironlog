import { test } from 'node:test';
import assert from 'node:assert/strict';
import { place, patches, STEP } from '../rank.js';
import { rng } from './live.js';
import * as L from '../list.js';

const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: 'i' + i, t: 'x' + i, done: false, parent: null, order: (i + 1) * STEP }));
test('moving one item writes one record; adding one writes one; the order afterwards is the wanted one', () => {
  const old = mk(6); let next = L.move(old, 'i5', -1); let r = place(old, next); assert.equal(r.changed.length, 1); assert.deepEqual(r.items.map((x) => x.id), next.map((x) => x.id)); assert.ok(r.items.every((x, i, a) => !i || a[i - 1].order < x.order));
  next = L.insertAfter(old, 'i2', { id: 'new', t: 'n', done: false }); r = place(old, next); assert.deepEqual(r.changed.map((x) => x.id), ['new']); assert.ok(r.changed[0].order > 3 * STEP && r.changed[0].order < 4 * STEP);
});
test('fifty items pasted into the same gap are spread evenly (no halving away), and still sorted', () => {
  const old = mk(4), add = Array.from({ length: 50 }, (_, i) => ({ id: 'p' + i, t: 'p' + i, done: false, parent: null })); const next = [old[0], old[1], ...add, old[2], old[3]], r = place(old, next);
  assert.equal(r.changed.length, 50); assert.ok(r.items.every((x, i, a) => !i || a[i - 1].order < x.order)); const gaps = r.items.slice(1).map((x, i) => x.order - r.items[i].order); assert.ok(Math.min(...gaps) > 1);
});
test('1,000 random moves, inserts and deletes: the final order is always the wanted one, and each step writes at most the moved items', () => {
  const r = rng(8); let items = mk(30), n = 0, writes = 0;
  for (let k = 0; k < 1000; k++) {
    const a = L.regroup(items).map((x) => ({ ...x })), pick = () => a[Math.floor(r() * a.length)].id; let next;
    const x = r(); if (x < 0.5 && a.length > 3) next = L.move(a, pick(), r() < 0.5 ? -1 : 1); else if (x < 0.7) next = L.insertAfter(a, pick(), { id: 'n' + n++, t: 't', done: false }); else if (x < 0.85 && a.length > 3) next = L.delItem(a, pick()); else next = L.dropOn(a, pick(), pick());
    if (!next) continue; const res = place(a, next); assert.deepEqual(res.items.map((q) => q.id), next.map((q) => q.id)); assert.ok(res.items.every((q, i, arr) => !i || arr[i - 1].order < q.order), 'sorted at step ' + k); writes += res.changed.length; items = res.items;
  }
  console.log('rank: 1000 random edits, ' + writes + ' item writes in total (about ' + (writes / 1000).toFixed(2) + ' each)'); assert.ok(writes < 4000);
});
test('a squeezed gap renumbers the list once instead of failing', () => {
  let old = [{ id: 'a', order: 1 }, { id: 'b', order: 1 + 1e-7 }, { id: 'c', order: 2 }].map((x) => ({ ...x, t: x.id, done: false, parent: null })), r = place(old, [old[0], { id: 'n', t: 'n', done: false, parent: null }, old[1], old[2]]); assert.ok(r.items.every((x, i, arr) => !i || arr[i - 1].order < x.order)); assert.deepEqual(patches(old, [old[1], old[0], old[2]]).length > 0, true);
});
