// Friends: what a group is told (percent and goal hit only) and the poke limit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createFriends, POKES_A_DAY } from '../friends.js';

test('household pokes stop at the daily limit', async () => {
  const server = createMemoryServer({ clock: () => 1 }), store = createStore({ backend: createMemoryBackend({ server, clock: () => 1 }) });
  store.plug({ session: () => ({ uid: 'alex', hid: 'h1' }), permit: () => true });
  const f = createFriends({ store, today: () => '2027-01-05', me: () => 'alex', meName: () => 'Alex', members: () => [{ uid: 'sam', name: 'Sam' }], goal: () => 2000, port: null, client: null });
  const results = []; for (let i = 0; i <= POKES_A_DAY; i++) results.push(await f.poke('sam'));
  assert.equal(results.filter((r) => r.ok !== false).length, POKES_A_DAY);
});
