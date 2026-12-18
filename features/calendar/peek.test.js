import test from 'node:test';
import assert from 'node:assert/strict';
import { peek, PEEK_KEY } from './peek.js';
const make = (kv, day = '2026-12-14') => { let d = null; return peek({ kv, today: () => day }, { register: (x) => { d = x; } }).then(() => d); };
test('the peek draws the saved first screen for today and a quiet placeholder otherwise', async () => {
  const store = { [PEEK_KEY]: { date: '2026-12-14', sizes: { M: { body: '<p>Lunch with Sam</p>', tools: 't', meta: 'm' } } } }, kv = { get: async (k) => store[k] };
  const d = await make(kv); assert.equal(d.type, 'calendar');
  assert.deepEqual(await d.load('M'), { body: '<p>Lunch with Sam</p>', tools: 't', meta: 'm' });
  assert.match((await d.load('S')).body, /Opening your calendar/);
  assert.match((await (await make(kv, '2026-12-15')).load('M')).body, /Opening your calendar/);
  assert.match((await (await make({ get: async () => { throw new Error('x'); } })).load('M')).body, /Opening your calendar/);
  assert.match((await (await make(null)).load('M')).body, /Opening your calendar/);
});
