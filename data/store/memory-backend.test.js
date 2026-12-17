import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryServer, createMemoryBackend } from './memory-backend.js';
import { fv } from './fieldops.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
function world(n = 1) {
  const server = createMemoryServer({ clock: () => 5000 });
  return { server, devs: Array.from({ length: n }, () => createMemoryBackend({ server, clock: () => 5000 })) };
}

test('fieldops: merge keeps other fields; update uses dotted paths; increment/arrayUnion/serverTime', async () => {
  const { server, devs: [a] } = world();
  a.commit([{ op: 'set', path: 'c/d', data: { n: 1, m: { x: 1 }, list: ['a'] }, merge: true }]);
  a.commit([{ op: 'set', path: 'c/d', data: { m: { y: 2 } }, merge: true }]);
  a.commit([{ op: 'update', path: 'c/d', data: { 'm.z': 3, n: fv.increment(4), list: fv.arrayUnion('a', 'b'), t: fv.serverTime() } }]);
  await tick(); await tick();
  const d = server.read('c/d');
  assert.deepEqual([d.n, d.m, d.list, typeof d.t], [5, { x: 1, y: 2, z: 3 }, ['a', 'b'], 'number']);
});
test('writes are accepted locally at once and visible in the cache before the server has them', async () => {
  const { server, devs: [a] } = world(); await a.setOnline(false);
  const w = a.commit([{ op: 'set', path: 'c/x', data: { v: 1 } }]); await w.accepted;
  assert.equal((await a.get('c/x')).data.v, 1); assert.equal(server.read('c/x'), undefined); assert.equal(a.pendingCount(), 1);
  await a.setOnline(true); await w.acked;
  assert.equal(server.read('c/x').v, 1); assert.equal(a.pendingCount(), 0);
});
test('offline queue keeps order; two devices merge field-level writes to the same fixed-id record', async () => {
  const { server, devs: [a, b] } = world(2);
  await a.setOnline(false); await b.setOnline(false);
  a.commit([{ op: 'set', path: 'u/w/day1', data: { steps: { s1: true } }, merge: true }]);
  b.commit([{ op: 'set', path: 'u/w/day1', data: { steps: { s2: true } }, merge: true }]);
  await a.setOnline(true); await b.setOnline(true); await tick();
  assert.deepEqual(server.read('u/w/day1').steps, { s1: true, s2: true });
});
test('watch: first snapshot from cache, then server; other device changes arrive live; removed on delete', async () => {
  const { server, devs: [a, b] } = world(2);
  b.commit([{ op: 'set', path: 'c/1', data: { k: 1, updatedAt: 1 } }]); await tick(); await tick();
  const snaps = []; a.watch('c', { where: [['updatedAt', '>', 0]] }, (s) => snaps.push(s)); await tick(); await tick();
  assert.equal(snaps[0].fromCache, true); assert.equal(snaps.at(-1).fromCache, false); assert.equal(snaps.at(-1).docs.length, 1);
  b.commit([{ op: 'set', path: 'c/2', data: { k: 2, updatedAt: 2 } }]); await tick(); await tick();
  assert.equal(snaps.at(-1).docs.length, 2);
  assert.equal(snaps.at(-1).changes[0].origin, 'server');
  b.commit([{ op: 'delete', path: 'c/1' }]); await tick(); await tick();
  assert.equal(snaps.at(-1).changes[0].type, 'removed');
});
test('own writes: local origin first, then ack origin when the server stamp differs', async () => {
  const server = createMemoryServer({ clock: () => 9000 }); const a = createMemoryBackend({ server, clock: () => 5000 }); const origins = [];
  a.watch('c', {}, (s) => s.changes.forEach((c) => origins.push(c.origin))); await tick();
  const w = a.commit([{ op: 'set', path: 'c/1', data: { a: 1, t: fv.serverTime() } }]); await w.acked; await tick();
  assert.deepEqual(origins, ['local', 'ack']);
});
test('refused write rejects acked and rolls the cache back', async () => {
  const { server, devs: [a] } = world(); server.deny = (o) => (o.path.startsWith('locked') ? 'permission-denied' : null);
  const w = a.commit([{ op: 'set', path: 'locked/x', data: { v: 1 } }]);
  assert.equal((await a.get('locked/x')).data.v, 1, 'shown at once');
  await assert.rejects(w.acked, /permission-denied/);
  assert.equal((await a.get('locked/x')).exists, false, 'rolled back');
});
test('temporary server errors keep the write queued; retry sends it', async () => {
  const { server, devs: [a] } = world(); server.failNext('unavailable');
  const w = a.commit([{ op: 'set', path: 'c/x', data: { v: 1 } }]); await tick();
  assert.equal(a.pendingCount(), 1); await a.retry(); await w.acked; assert.equal(a.pendingCount(), 0);
});
test('batch is all-or-nothing on the server', async () => {
  const { server, devs: [a] } = world(); server.deny = (o) => (o.path === 'c/bad' ? 'permission-denied' : null);
  const w = a.commit([{ op: 'set', path: 'c/ok', data: { v: 1 } }, { op: 'set', path: 'c/bad', data: { v: 1 } }]);
  await assert.rejects(w.acked); assert.equal(server.read('c/ok'), undefined); assert.equal((await a.get('c/ok')).exists, false);
});
test('query: where, orderBy, limit, cursor', async () => {
  const { devs: [a] } = world();
  a.commit(['a', 'b', 'c', 'd'].map((id, i) => ({ op: 'set', path: `c/${id}`, data: { n: i, tag: i % 2 ? ['odd'] : [] } })));
  assert.deepEqual((await a.query('c', { where: [['n', '>=', 1]], orderBy: [['n', 'desc']], limit: 2 })).map((d) => d.id), ['d', 'c']);
  assert.deepEqual((await a.query('c', { orderBy: [['n', 'asc']], limit: 2, after: 'b' })).map((d) => d.id), ['c', 'd']);
  assert.deepEqual((await a.query('c', { where: [['tag', 'array-contains', 'odd']] })).map((d) => d.id), ['b', 'd']);
});
