import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device } from './helpers.js';

const idOf = (r, n) => r.ids.find((x) => n.headOf(x));
test('household list: both people edit it; a private list stays private; Undo of sharing moves it back', async () => {
  const a = await device({ uid: 'alex' }), b = await device({ server: a.server, uid: 'sam' });
  const mine = idOf(await a.notes.newList({ title: 'Private' }), a.notes), shared = idOf(await a.notes.newList({ title: 'Household shop', items: ['milk'] }), a.notes);
  const r = await a.notes.share(shared, 'household'); assert.ok(r); await b.notes.load(); assert.deepEqual(b.notes.heads().map((h) => h.title), ['Household shop']); assert.equal(b.notes.headOf(mine), null);
  await b.notes.addItems(shared, 'eggs'); await a.notes.load(); assert.equal(a.notes.itemsOf(shared).length, 2); assert.match(a.notes.sharingText(shared), /household/i);
  await r.undo(); await b.notes.load(); assert.equal(b.notes.heads().length, 0); assert.equal(a.notes.itemsOf(shared).length, 2);
});
test('circle: editor can change, viewer cannot; the circle port gets the writes', async () => {
  const store = new Map(), circles = { write: async (cid, ops) => { for (const o of ops) { if (o.op === 'create') store.set(o.id, { ...o.data, id: o.id, __k: o.kind }); else if (o.op === 'update') Object.assign(store.get(o.id) || {}, o.fields); else if (o.op === 'hardDelete') store.delete(o.id); else if (o.op === 'softDelete') Object.assign(store.get(o.id) || {}, { deleted: true }); } }, read: async (cid, w, o = {}) => [...store.values()].filter((x) => x.__k === o.kind), watch: () => () => {} };
  const a = await device({ extra: { circles: () => circles } }); a.notes.state().circles = [{ cid: 'c1', name: 'Book club', role: 'editor' }, { cid: 'c2', name: 'Team', role: 'viewer' }];
  const id = idOf(await a.notes.newList({ title: 'Reading', items: ['one'] }), a.notes); assert.ok(await a.notes.share(id, 'circle:c1')); assert.equal([...store.values()].filter((x) => x.type !== 'hist').length, 2); assert.equal(a.notes.headOf(id).space, 'circle:c1'); assert.deepEqual([...store.values()].filter((x) => x.type === 'item').map((x) => x.__k), ['listItems']); assert.ok([...store.values()].filter((x) => x.type === 'list').every((x) => x.__k === 'lists'));
  assert.ok(await a.notes.addItems(id, 'two')); assert.equal([...store.values()].filter((x) => x.type !== 'hist').length, 3); assert.equal(await a.notes.share(id, 'circle:c2'), null); assert.match(a.notes.lastWhy(), /only look/);
  a.notes.state().circles[0].role = 'viewer'; assert.equal(await a.notes.addItems(id, 'three'), null); assert.match(a.notes.lastWhy(), /look at this list/); assert.match(a.notes.sharingText(id), /Book club/);
});
