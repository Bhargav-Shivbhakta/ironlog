// Launch A11: what is written with no network is shown at once on that device and reaches the server, and a second device, when the network returns.
// The app's own store and Firestore adapter run against the emulator and the real rules.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fsSdk = require('firebase/firestore');
const { useRules, as } = require('./helpers');
useRules('demo-hub-offline');

test('a Budget spend and a Schedule tick made offline sync on reconnect', async () => {
  const [{ createStore }, { createFirestoreBackend }] = await Promise.all([import('../../data/store/store.js'), import('../../data/store/firestore-backend.js')]);
  const db = as('A')._delegate;
  let online = true;
  const store = createStore({ backend: createFirestoreBackend({ sdk: fsSdk, db, net: { online: () => online, subscribe: () => () => {} } }) });
  store.plug({ session: () => ({ uid: 'A', hid: 'h1' }), permit: () => false });
  const other = as('A', { ent: { b: 4102444800, d: 4102444800, h: 4102444800 }, device: 2 })._delegate;          // the same person on a second device

  await fsSdk.disableNetwork(db); online = false;
  await store.create('transactions', { amount: 12.5, type: 'expense', date: '2027-01-05', categoryId: '' }, { id: 'off-t1' });
  await store.create('blockDone', { date: '2027-01-05', blockId: 'b1', done: true }, { id: '2027-01-05_b1' });
  assert.equal((await store.get({ kind: 'transactions', id: 'off-t1' })).amount, 12.5, 'shown on the device while offline');
  assert.equal((await fsSdk.getDocFromServer(fsSdk.doc(other, 'users/A/transactions/off-t1'))).exists(), false, 'not on the server yet');

  await fsSdk.enableNetwork(db); online = true;
  await fsSdk.waitForPendingWrites(db);
  const tx = await fsSdk.getDocFromServer(fsSdk.doc(other, 'users/A/transactions/off-t1'));
  const tick = await fsSdk.getDocFromServer(fsSdk.doc(other, 'users/A/blockDone/2027-01-05_b1'));
  assert.equal(tx.data().amount, 12.5); assert.equal(tick.data().done, true);
});
