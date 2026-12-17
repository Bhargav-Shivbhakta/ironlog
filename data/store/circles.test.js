import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStore } from './store.js';
import { createMemoryServer, createMemoryBackend } from './memory-backend.js';
import { createBus } from '../../core/bus/bus.js';
import { createCirclePort, CIRCLE_KINDS } from './circles.js';

function device(server, uid, roles = { c1: 'editor' }) {
  const bus = createBus({ strict: true }), backend = createMemoryBackend({ server }), store = createStore({ backend, bus });
  store.plug({ session: () => ({ uid, hid: 'h1' }), permit: () => false });
  return { bus, store, port: createCirclePort({ store, bus, roleOf: (c) => roles[c] || null }) };
}
const settle = () => new Promise((r) => setTimeout(r, 10));

test('the kinds a circle may hold are exactly circleKind() in firestore.rules', () => {
  const rules = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const m = rules.match(/function circleKind\(k\) \{\s*return k in \[([^\]]*)\]/)[1];
  assert.deepEqual([...m.matchAll(/'([A-Za-z]+)'/g)].map((x) => x[1]).sort(), [...CIRCLE_KINDS].sort());
});
test('write: a record gets the five stamps with owner null and one history entry; read returns it; the path is circles/{cid}/lists/{id}', async () => {
  const server = createMemoryServer(), a = device(server, 'A');
  await a.port.write('c1', [{ op: 'create', id: 'n1', data: { type: 'list', title: 'Trip' } }]);
  const doc = server.read('circles/c1/lists/n1');
  assert.equal(doc.owner, null); assert.equal(doc.createdBy, 'A'); assert.equal(doc.deleted, false); assert.ok(doc.createdAt && doc.updatedAt && doc.v === 1);
  const ch = server.list('circles/c1/changes'); assert.equal(ch.length, 1); assert.deepEqual([ch[0].data.kind, ch[0].data.docId, ch[0].data.op, ch[0].data.owner], ['lists', 'n1', 'create', null]);
  const got = await a.port.read('c1'); assert.deepEqual(got.map((r) => [r.id, r.title]), [['n1', 'Trip']]);
});
test('update, softDelete, restore, hardDelete; deleted records are hidden unless asked for; other kinds use their own path', async () => {
  const server = createMemoryServer(), a = device(server, 'A');
  await a.port.write('c1', [{ op: 'create', id: 'n1', data: { title: 'x' } }, { op: 'create', kind: 'listItems', id: 'i1', data: { listId: 'n1', t: 'milk', done: false } }]);
  await a.port.write('c1', [{ op: 'update', kind: 'listItems', id: 'i1', fields: { done: true } }]);
  assert.equal((await a.port.read('c1', [['listId', '==', 'n1']], { kind: 'listItems' }))[0].done, true);
  await a.port.write('c1', [{ op: 'softDelete', id: 'n1' }]);
  assert.equal((await a.port.read('c1')).length, 0); assert.equal((await a.port.read('c1', [], { includeDeleted: true })).length, 1);
  await a.port.write('c1', [{ op: 'restore', id: 'n1' }]); assert.equal((await a.port.read('c1')).length, 1);
  assert.deepEqual(server.list('circles/c1/changes').map((c) => c.data.op).sort(), ['create', 'create', 'restored', 'softDelete', 'update']);
  await a.port.write('c1', [{ op: 'hardDelete', id: 'n1' }]); assert.equal(server.read('circles/c1/lists/n1'), undefined);
  assert.equal(server.list('circles/c1/changes').length, 5, 'a hard delete leaves no entry');
});
test('watch: a second device sees the first one write, in the store.watch shape; stop() ends it', async () => {
  const server = createMemoryServer(), a = device(server, 'A'), b = device(server, 'B');
  const seen = []; const off = b.port.watch('c1', (r) => seen.push(r)); await settle();
  await a.port.write('c1', [{ op: 'create', id: 'n1', data: { title: 'Shared' } }]); await settle();
  const last = seen[seen.length - 1]; assert.deepEqual(last.records.map((r) => r.title), ['Shared']); assert.equal(last.changes[0].type, 'added'); assert.equal(last.changes[0].record.id, 'n1');
  off(); const n = seen.length; await a.port.write('c1', [{ op: 'update', id: 'n1', fields: { title: 'Again' } }]); await settle(); assert.equal(seen.length, n);
});
test('a viewer, a stranger, a kind that cannot live in a circle, a bad id and the 11th listener are refused before anything is sent', async () => {
  const server = createMemoryServer(), v = device(server, 'V', { c1: 'viewer' }), s = device(server, 'S', {});
  await assert.rejects(v.port.write('c1', [{ op: 'create', data: { a: 1 } }]), /permission-denied/);
  await assert.rejects(s.port.write('c1', [{ op: 'create', data: { a: 1 } }]), /permission-denied/);
  const a = device(server, 'A');
  await assert.rejects(a.port.write('c1', [{ op: 'create', kind: 'workouts', data: {} }]), /cannot live in a circle/);
  await assert.rejects(a.port.write('a/b', [{ op: 'create', data: {} }]), /circle id/);
  await assert.rejects(a.port.write('c1', [{ op: 'create', data: { owner: 'A' } }]), /reserved/);
  const offs = []; for (let i = 0; i < 10; i++) offs.push(a.port.watch('c1', () => {}, { where: [['n', '==', i]] }));
  assert.throws(() => a.port.watch('c1', () => {}), /listener/); offs.forEach((f) => f());
  assert.equal(server.list('circles/c1/lists').length, 0);
});
test('one write of 300 records is split so a record and its history entry never part; the bus hears <kind>.changed in groups of 10', async () => {
  const server = createMemoryServer(), a = device(server, 'A'), heard = []; a.bus.on('listItems.changed', (e) => heard.push(e.data.refs.length));
  await a.port.write('c1', Array.from({ length: 300 }, (_, i) => ({ op: 'create', kind: 'listItems', id: 'i' + i, data: { t: 'x' + i } }))); await a.bus.idle();
  assert.equal(server.list('circles/c1/listItems').length, 300); assert.equal(server.list('circles/c1/changes').length, 300); assert.equal(heard.length, 30);
});
