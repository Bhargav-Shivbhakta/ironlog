// Launch A11 for Clock, Pledge and Chores: a change made with no network shows at once, is not on the server, and reaches it (and a second device) on reconnect.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fsSdk = require('firebase/firestore');
const { useRules, as } = require('./helpers');
useRules('demo-hub-offline-apps');

test('a reminder, a pledge and a chore tick made offline sync on reconnect', async () => {
  const [{ createStore }, { createFirestoreBackend }] = await Promise.all([import('../../data/store/store.js'), import('../../data/store/firestore-backend.js')]);
  const db = as('A')._delegate;
  let online = true;
  const store = createStore({ backend: createFirestoreBackend({ sdk: fsSdk, db, net: { online: () => online, subscribe: () => () => {} } }) });
  store.plug({ session: () => ({ uid: 'A', hid: 'h1' }), permit: () => false });
  const other = as('A', { ent: { b: 4102444800, d: 4102444800, h: 4102444800 }, device: 2 })._delegate;

  await fsSdk.disableNetwork(db); online = false;
  await store.create('alarms', { time: '07:00', label: 'Wake up', days: [1], on: true }, { id: 'off-a1' });
  await store.create('pledges', { title: 'Read', start: '2027-01-05', length: 30 }, { id: 'off-p1' });
  await store.create('choreLog', { choreId: 'c1', date: '2027-01-05', by: 'A' }, { id: 'off-l1' });
  const paths = { alarms: 'users/A/alarms/off-a1', pledges: 'users/A/pledges/off-p1', choreLog: 'households/h1/choreLog/off-l1' };
  assert.equal((await store.get({ kind: 'alarms', id: 'off-a1' })).time, '07:00', 'shown on the device while offline');
  for (const p of Object.values(paths)) assert.equal((await fsSdk.getDocFromServer(fsSdk.doc(other, p))).exists(), false, 'not on the server yet: ' + p);

  await fsSdk.enableNetwork(db); online = true;
  await fsSdk.waitForPendingWrites(db);
  for (const p of Object.values(paths)) assert.equal((await fsSdk.getDocFromServer(fsSdk.doc(other, p))).exists(), true, 'synced: ' + p);
});
