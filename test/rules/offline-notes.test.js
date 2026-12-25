// Launch A11b, Notes: with no network, making a list, adding and ticking items, editing a note and deleting one show at once and reach the server,
// and a second device, on reconnect. The Notes engine on the app's own store and Firestore adapter, against the emulator and the real rules.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fsSdk = require('firebase/firestore');
const { useRules, as } = require('./helpers');
useRules('demo-hub-offline-notes');

test('Notes changes made offline sync on reconnect', async () => {
  const [{ createStore }, { createFirestoreBackend }, { createNotes }] = await Promise.all([import('../../data/store/store.js'), import('../../data/store/firestore-backend.js'), import('../../engines/notes/index.js')]);
  const db = as('A')._delegate; let online = true;
  const store = createStore({ backend: createFirestoreBackend({ sdk: fsSdk, db, net: { online: () => online, subscribe: () => () => {} } }) });
  store.plug({ session: () => ({ uid: 'A', hid: 'h1' }), permit: () => false });
  const notes = createNotes({ store, today: () => '2027-01-05', nowMin: () => 600, me: 'A', people: () => [{ id: 'A', name: 'Alex' }], tz: 'UTC', iter: 1000 });
  await notes.load();
  const head = (r) => r.ids.find((x) => notes.headOf(x));
  const trip = head(await notes.newList({ title: 'Trip', items: ['Passport'] })), idea = head(await notes.newList({ title: 'Idea', type: 'note', html: '<div>first</div>' })), old = head(await notes.newList({ title: 'Old', type: 'note', html: '<div>x</div>' }));
  await fsSdk.waitForPendingWrites(db);
  const other = as('A', { device: 2 })._delegate, server = async (path) => { const s = await fsSdk.getDocFromServer(fsSdk.doc(other, path)); return s.exists() ? s.data() : undefined; };

  await fsSdk.disableNetwork(db); online = false;
  const made = head(await notes.newList({ title: 'Made offline', items: ['Rug'] }));
  assert.ok(await notes.addItems(trip, 'Charger'), 'item added offline');
  const passport = notes.itemsOf(trip).find((i) => i.t === 'Passport').id, charger = notes.itemsOf(trip).find((i) => i.t === 'Charger').id;
  assert.ok(await notes.tick(trip, passport)); assert.ok(await notes.setHtml(idea, '<h2>Plan</h2><div>second</div>')); assert.ok(await notes.remove(old));
  assert.equal(notes.itemsOf(trip).find((i) => i.id === passport).done, true, 'shown on the device while offline');
  assert.equal((await server('users/A/lists/' + idea)).html, '<div>first</div>', 'not on the server yet'); assert.equal(await server('users/A/lists/' + made), undefined);

  await fsSdk.enableNetwork(db); online = true;
  await fsSdk.waitForPendingWrites(db);
  assert.equal((await server('users/A/lists/' + made)).title, 'Made offline');
  assert.equal((await server('users/A/lists/' + idea)).html, '<h2>Plan</h2><div>second</div>');
  assert.equal((await server('users/A/listItems/' + passport)).done, true);
  assert.equal((await server('users/A/listItems/' + charger)).t, 'Charger');
  assert.equal((await server('users/A/lists/' + old)).deleted, true);
});
