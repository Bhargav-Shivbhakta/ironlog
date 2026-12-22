// Launch A11 for Water and Skin: a drink and a skin change made with no network show at once, are not on the server, and reach it (and a second device) on reconnect.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fsSdk = require('firebase/firestore');
const { useRules, as } = require('./helpers');
useRules('demo-hub-offline-water-skin');

test('a drink, a skin product and a night check-in made offline sync on reconnect', async () => {
  const [{ createStore }, { createFirestoreBackend }, { createWater }, { createSkin, tableFrom, memoryStorage, memoryKeystore }] = await Promise.all([
    import('../../data/store/store.js'), import('../../data/store/firestore-backend.js'), import('../../engines/water/engine.js'), import('../../engines/skin/index.js')]);
  const db = as('A')._delegate;
  let online = true;
  const store = createStore({ backend: createFirestoreBackend({ sdk: fsSdk, db, net: { online: () => online, subscribe: () => () => {} } }) });
  store.plug({ session: () => ({ uid: 'A', hid: 'h1' }), permit: () => false });
  const today = () => '2027-01-05';
  const water = createWater({ store, today, nowMin: () => 600 });
  const skin = createSkin({ store, today, uid: () => 'A', table: tableFrom(require('../../reference/skin-clash.json')), keystore: memoryKeystore(), storage: memoryStorage() });
  await water.load(); await skin.settings();                     // read once while online, as the app does at start
  const other = as('A', { ent: { b: 4102444800, d: 4102444800, h: 4102444800 }, device: 2 })._delegate;

  await fsSdk.disableNetwork(db); online = false;
  await water.add(250);
  const added = await skin.addProduct({ name: 'Sample cream' });
  await skin.patchNight(today(), { feel: 'better' });
  assert.equal(water.total(), 250, 'shown on the device while offline');
  assert.equal((await skin.products()).length, 1);
  const paths = ['users/A/water/2027-01-05', 'users/A/skinProducts/' + added.product.id, 'users/A/skinTracking/2027-01-05'];
  assert.equal((await fsSdk.getDocFromServer(fsSdk.doc(other, paths[1]))).exists(), false, 'not on the server yet');

  await fsSdk.enableNetwork(db); online = true;
  await fsSdk.waitForPendingWrites(db);
  for (const p of paths) assert.equal((await fsSdk.getDocFromServer(fsSdk.doc(other, p))).exists(), true, 'synced: ' + p);
});
