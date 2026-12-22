// Launch A11, To-Do: with no network, adding, ticking, moving and deleting a task show at once and reach the server, and a second device, on reconnect.
// The To-Do engine on the app's own store and Firestore adapter, against the emulator and the real rules.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fsSdk = require('firebase/firestore');
const { useRules, as } = require('./helpers');
useRules('demo-hub-offline-todo');

test('To-Do changes made offline sync on reconnect', async () => {
  const [{ createStore }, { createFirestoreBackend }, { createTodo }] = await Promise.all([import('../../data/store/store.js'), import('../../data/store/firestore-backend.js'), import('../../engines/todo/index.js')]);
  const db = as('A')._delegate; let online = true;
  const store = createStore({ backend: createFirestoreBackend({ sdk: fsSdk, db, net: { online: () => online, subscribe: () => () => {} } }) });
  store.plug({ session: () => ({ uid: 'A', hid: 'h1' }), permit: () => false });
  const todo = createTodo({ store, today: () => '2027-01-05', nowMin: () => 600, me: 'A', people: () => [{ id: 'A', name: 'Alex' }], tz: 'UTC' });
  await todo.load();
  await todo.add('Water the plants today'); await todo.add('Old idea');
  await fsSdk.waitForPendingWrites(db);
  const id = (title) => todo.tasks().find((t) => t.title === title).id, keep = id('Water the plants'), gone = id('Old idea');
  const other = as('A', { device: 2 })._delegate, server = async (tid) => (await fsSdk.getDocFromServer(fsSdk.doc(other, 'users/A/tasks/' + tid))).data();

  await fsSdk.disableNetwork(db); online = false;
  assert.ok(await todo.add('Buy rice tomorrow'), 'added offline');
  const rice = id('Buy rice');
  assert.ok(await todo.tick(keep)); assert.ok(await todo.move(rice, '2027-01-09')); assert.ok(await todo.remove(gone));
  assert.equal(todo.byId(keep).done, true, 'shown on the device while offline');
  assert.equal((await server(keep)).done, false, 'not on the server yet'); assert.equal(await server(rice), undefined);

  await fsSdk.enableNetwork(db); online = true;
  await fsSdk.waitForPendingWrites(db);
  assert.equal((await server(keep)).done, true);
  assert.equal((await server(rice)).due, '2027-01-09');
  assert.equal((await server(gone)).deleted, true);
});
