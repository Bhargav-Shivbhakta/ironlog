// The chores and routine ports answer offline from the local cache, within 200 ms, even when the server read never settles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createChoresAdapter } from './adapters/chores.js';
import { createScheduleAdapter } from './adapters/schedule.js';
import { quick } from './adapters/offline.js';

const never = () => new Promise(() => {});
const rows = { chores: [{ id: 'c1', name: 'Bins', freqType: 'daily', assigned: ['me'] }, { id: 'c2', name: 'Gone', deleted: true }], routines: [{ id: 'Monday', blocks: [{ id: 'b1', activity: 'Gym', start: '07:00', end: '08:00' }] }] };
const store = (online) => ({ online: () => online, query: async (kind, w, o = {}) => (o.source === 'cache' ? rows[kind] || [] : never()), get: async (r, o = {}) => (o.source === 'cache' ? null : never()) });
const timed = async (f) => { const t = performance.now(), v = await f(); return [v, performance.now() - t]; };

for (const online of [false, true]) {
  const when = online ? 'the browser still says online' : 'offline';
  test(`chores.list answers from the cache within 200 ms (${when})`, async () => {
    const h = { engine: async () => ({ store: store(online), load: never }), me: () => 'me', today: () => '2026-12-21' };
    const [list, ms] = await timed(() => createChoresAdapter(h).list());
    assert.deepEqual(list.map((c) => c.name), ['Bins']); assert.ok(ms < 200, `${ms} ms`);
  });
  test(`schedule.blocks answers from the cached routine within 200 ms (${when})`, async () => {
    const h = { engine: async () => ({ store: store(online), day: never }), me: () => 'me', today: () => '2026-12-21' };
    const [blocks, ms] = await timed(() => createScheduleAdapter(h).blocks('2026-12-21'));
    assert.deepEqual(blocks.map((b) => [b.label, b.start, b.end]), [['Gym', '07:00', '08:00']]); assert.ok(ms < 200, `${ms} ms`);
  });
}
test('a fresh answer that comes at once wins over the cache', async () => { assert.deepEqual(await quick(async () => ['new'], async () => ['old']), ['new']); });
test('an empty cache waits for a slow server rather than saying there is nothing', async () => { assert.deepEqual(await quick(() => new Promise((k) => setTimeout(() => k(['server']), 300)), async () => []), ['server']); });
