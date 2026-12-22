// Launch A11 for Grocery: an item added with no network is on that phone's list at once and reaches the server, and a second phone, when the network
// returns. The app's own Grocery engine, store and Firestore adapter against the emulator and the real rules.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fsSdk = require('firebase/firestore');
const { useRules, as } = require('./helpers');
useRules('demo-hub-offline-grocery');

test('a shopping item added offline syncs on reconnect', async () => {
  const [{ createStore }, { createFirestoreBackend }, { createGrocery }, { createBus }] = await Promise.all([import('../../data/store/store.js'), import('../../data/store/firestore-backend.js'), import('../../engines/grocery/index.js'), import('../../core/bus/bus.js')]);
  const db = as('A')._delegate;
  let online = true, n = 0;
  const bus = createBus({ strict: false }), store = createStore({ backend: createFirestoreBackend({ sdk: fsSdk, db, net: { online: () => online, subscribe: () => () => {} } }), bus, ids: () => 'off' + ++n });
  store.plug({ session: () => ({ uid: 'A', hid: 'h1' }), permit: () => false });
  const g = createGrocery({ store, bus, today: () => '2027-01-05', now: () => Date.parse('2027-01-05T10:00:00Z') + n, rand: () => 0.3 });
  await g.saveSettings({ startDate: '2027-01-02', activeWeek: 1 }); await g.ensureWeek(1);
  const other = as('A', { ent: { b: 4102444800, d: 4102444800, h: 4102444800 }, device: 2 })._delegate;          // the same person on a second phone
  const server = async () => (await fsSdk.getDocsFromServer(fsSdk.collection(other, 'households/h1/shopLines'))).docs.map((d) => d.data().name);

  await fsSdk.disableNetwork(db); online = false;
  const r = await g.lineApi.add({ name: 'Offline bananas', week: 1 });
  assert.ok(!r.error, r.error);
  assert.ok((await g.linesOf(1)).some((x) => x.name === 'Offline bananas'), 'on the list while offline');
  assert.ok(!(await server()).includes('Offline bananas'), 'not on the server yet');

  await fsSdk.enableNetwork(db); online = true;
  await fsSdk.waitForPendingWrites(db);
  assert.ok((await server()).includes('Offline bananas'));
});
