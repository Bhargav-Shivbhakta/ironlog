import test from 'node:test';
import assert from 'node:assert/strict';
import { peek, PEEK_KEY } from './peek.js';
const make = async (kv, day = '2026-12-13') => { const d = {}; await peek({ kv, today: () => day }, { register: (x) => { d[x.type] = x; } }); return d; };
test('the peek draws the saved first screen for today and a quiet placeholder otherwise', async () => {
  const store = { [PEEK_KEY]: { date: '2026-12-13', sizes: { 'pledge:M': { body: '<p>Read</p>', tools: 't', meta: 'm' } } } }, kv = { get: async (k) => store[k] };
  const d = await make(kv); assert.deepEqual(Object.keys(d).sort(), ['pledge', 'pledge-one']); assert.deepEqual(await d.pledge.load('M'), { body: '<p>Read</p>', tools: 't', meta: 'm' });
  assert.match((await d.pledge.load('S')).body, /Opening your pledges/); assert.match((await (await make(kv, '2026-12-14')).pledge.load('M')).body, /Opening/);
  assert.match((await (await make({ get: async () => { throw new Error('x'); } })).pledge.load('M')).body, /Opening/); assert.match((await (await make(null)).pledge.load('M')).body, /Opening/);
});
