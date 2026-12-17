// Checks the adapter's own translation (field values, timestamps, queries, batches) with a stub SDK.
// It does NOT prove the real Firestore behaves like the in-memory fake: that needs the emulator (see the .emulator test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFirestoreBackend } from './firestore-backend.js';
import { fv } from './fieldops.js';

function stubSdk() {
  const log = [];
  const sdk = {
    serverTimestamp: () => ({ _t: 'ts' }), increment: (n) => ({ _t: 'inc', n }), arrayUnion: (...a) => ({ _t: 'au', a }), arrayRemove: (...a) => ({ _t: 'ar', a }), deleteField: () => ({ _t: 'del' }),
    doc: (_, p) => ({ path: p, id: p.split('/').pop() }), collection: (_, p) => ({ coll: p }),
    where: (f, o, v) => ({ w: [f, o, v] }), orderBy: (f, d) => ({ o: [f, d] }), limit: (n) => ({ l: n }), startAfter: (x) => ({ s: x }), query: (c, ...p) => ({ ...c, parts: p }),
    writeBatch: () => { const ops = []; return { set: (r, d, o) => ops.push(['set', r.path, d, o]), update: (r, d) => ops.push(['update', r.path, d]), delete: (r) => ops.push(['delete', r.path]), commit: async () => { log.push(ops); } }; },
    getDocFromCache: async () => { throw new Error('miss'); },
    getDocFromServer: async (r) => ({ exists: () => true, id: r.id, data: () => ({ at: { toMillis: () => 42 }, n: 1 }) }),
  };
  return { sdk, log };
}
test('commit translates field values and merge flags, and returns accepted/acked', async () => {
  const { sdk, log } = stubSdk(); const b = createFirestoreBackend({ sdk, db: {}, net: { online: () => true, subscribe: () => () => {} } });
  const r = b.commit([{ op: 'set', path: 'users/u/water/d', data: { t: fv.serverTime(), n: fv.increment(2), l: fv.arrayUnion('a'), nest: { x: fv.del() } }, merge: true }, { op: 'update', path: 'users/u/x/y', data: { 'a.b': 1 } }, { op: 'delete', path: 'users/u/x/z' }]);
  assert.equal(b.pendingCount(), 1); await r.accepted; await r.acked; assert.equal(b.pendingCount(), 0);
  assert.deepEqual(log[0][0], ['set', 'users/u/water/d', { t: { _t: 'ts' }, n: { _t: 'inc', n: 2 }, l: { _t: 'au', a: ['a'] }, nest: { x: { _t: 'del' } } }, { merge: true }]);
  assert.deepEqual(log[0][1], ['update', 'users/u/x/y', { 'a.b': 1 }]); assert.deepEqual(log[0][2], ['delete', 'users/u/x/z']);
});
test('get falls back to the server and turns Timestamps into milliseconds; offline answers from cache only', async () => {
  const { sdk } = stubSdk(); let on = true; const b = createFirestoreBackend({ sdk, db: {}, net: { online: () => on, subscribe: () => () => {} } });
  assert.deepEqual((await b.get('c/d')).data, { at: 42, n: 1 }); assert.equal(b.stats().reads, 1);
  on = false; assert.equal((await b.get('c/d')).exists, false);
});
