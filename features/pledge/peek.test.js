import test from 'node:test';
import assert from 'node:assert/strict';
import { peek, PEEK_KEY } from './peek.js';
const make = async (kv, day = '2026-12-13') => { const d = {}; await peek({ kv, today: () => day }, { register: (x) => { d[x.type] = x; } }); return d; };
test('Pledge is private (CEO 2026-12-18): the peek draws a quiet placeholder and never a kept body', async () => {
  let reads = 0; const store = { [PEEK_KEY]: { date: '2026-12-13', sizes: { 'pledge:M': { body: '<p>Read</p>', tools: 't', meta: 'm' } } } }, kv = { get: async (k) => { reads++; return store[k]; } };
  const d = await make(kv); assert.deepEqual(Object.keys(d).sort(), ['pledge', 'pledge-one']);
  for (const t of ['pledge', 'pledge-one']) for (const s of ['S', 'M', 'L']) assert.match((await d[t].load(s)).body, /Opening your pledges/);
  assert.equal(reads, 0); assert.match((await (await make(null)).pledge.load('M')).body, /Opening/);
});
