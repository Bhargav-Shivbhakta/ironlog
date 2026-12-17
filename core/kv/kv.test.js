import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kvContract } from './kv-contract.js';
import { idbKv } from './idb-kv.js';
import { memoryKv } from '../../data/sync/kv.js';

test('memory kv meets the contract', async () => { assert.deepEqual(await kvContract(() => memoryKv()), []); });
test('idb kv without IndexedDB falls back to memory, says so, and still meets the contract', async () => {
  let kv; const bad = await kvContract(() => (kv = idbKv({ idb: null })));
  assert.deepEqual(bad, []); assert.equal(kv.degraded, true);
});
test('idb kv whose open fails falls back instead of throwing', async () => {
  const idb = { open() { const r = {}; queueMicrotask(() => r.onerror && r.onerror()); return r; } };
  const kv = idbKv({ idb }); await kv.set('a', 1); assert.equal(await kv.get('a'), 1); assert.equal(kv.degraded, true);
});
