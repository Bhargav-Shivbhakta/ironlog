import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { viewStore, readSwitch, writeSwitch } from './settings-switch.js';

const make = () => {
  const server = createMemoryServer({ clock: () => 1000 }), store = createStore({ backend: createMemoryBackend({ server, clock: () => 1000 }) });
  store.plug({ session: () => ({ uid: 'me', hid: 'h' }), permit: () => true, historyEntry: () => ({}) });
  return store;
};
test('looking at them: their records are read and written, household ones stay, private ones stay closed', async () => {
  const s = make(); await s.create('tasks', { title: 'mine' }, { id: 'a' }); await s.create('tasks', { title: 'theirs' }, { id: 'b', owner: 'sam' });
  await s.create('settings', { x: 1 }, { id: 'todo' });
  const v = viewStore(s, 'sam');
  assert.equal(v.me(), 'sam');
  assert.deepEqual((await v.query('tasks')).map((t) => t.title), ['theirs']);
  await v.update({ kind: 'tasks', id: 'b' }, { title: 'changed' });
  assert.equal((await s.get({ kind: 'tasks', id: 'b', owner: 'sam' })).title, 'changed');
  assert.equal((await s.get({ kind: 'tasks', id: 'a' })).title, 'mine');
  assert.equal(await v.get({ kind: 'settings', id: 'todo' }), null);
  await assert.rejects(v.create('settings', { x: 2 }, { id: 'todo' }), /private/);
});
test('the switch is off until the household turns it on', async () => {
  const s = make(); assert.equal(await readSwitch(s), false);
  await writeSwitch(s, true); assert.equal(await readSwitch(s), true);
  assert.equal((await s.get({ kind: 'settings', id: 'switchPerson', owner: null })).on, true);
  await writeSwitch(s, false); assert.equal(await readSwitch(s), false);
});
