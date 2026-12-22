// Grocery helper links: what a member, a guest with the link and everyone else can do (firestore.rules `groceryLinks`).
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, TS, H, firebase, stamp } = require('./helpers');

const KID = 'k'.repeat(40), SHOP = 's'.repeat(40), OLD = 'o'.repeat(40), STOP = 'x'.repeat(40);
const T = (ms) => firebase.firestore.Timestamp.fromMillis(ms);
const link = (kind, extra) => Object.assign({ hid: 'h1', kind, label: kind, createdBy: 'A', createdAt: new Date(), week: 1, expiresAt: T(Date.now() + 3600e3), revoked: false,
  ids: kind === 'shopper' ? ['l1'] : [], items: kind === 'shopper' ? [{ id: 'l1', name: 'Milk', qty: 1 }] : [] }, extra);
useRules('demo-hub-grocery-links', async (db) => {
  await db.doc('groceryLinks/' + KID).set(link('kid'));
  await db.doc('groceryLinks/' + SHOP).set(link('shopper'));
  await db.doc('groceryLinks/' + OLD).set(link('kid', { expiresAt: T(Date.now() - 1000) }));
  await db.doc('groceryLinks/' + STOP).set(link('kid', { revoked: true }));
  await db.doc(H + '/shopLines/l1').set({ owner: null, week: 1, name: 'Milk' });
  await db.doc('groceryLinks/' + KID + '/inbox/s00').set({ type: 'ask', text: 'Cereal', qty: 1, at: new Date() });
});
const guest = () => as(null);
const make = (uid, extra, id) => as(uid).doc('groceryLinks/' + (id || 'n'.repeat(40))).set(Object.assign(link('kid'), { createdBy: uid, createdAt: TS() }, extra));
const send = (db, id, slot, data) => db.doc('groceryLinks/' + id + '/inbox/' + slot).set(Object.assign({ at: TS() }, data));
const ASK = { type: 'ask', text: 'Choco cereal', qty: 1 };

test('a member makes a link; a guest or a stranger cannot; limits on kind, id, owner and end time', async () => {
  await assertSucceeds(make('A'));
  await assertSucceeds(make('B', { kind: 'shopper', ids: ['l1'], items: [{ id: 'l1', name: 'Milk', qty: 1 }] }, 'm'.repeat(40)));
  await assertFails(make('X', {}, 'a'.repeat(40)));
  await assertFails(guest().doc('groceryLinks/' + 'b'.repeat(40)).set(link('kid', { createdAt: TS() })));
  await assertFails(make('A', {}, 'short'));
  await assertFails(make('A', { createdBy: 'B' }, 'c'.repeat(40)));
  await assertFails(make('A', { expiresAt: T(Date.now() + 40 * 86400e3) }, 'd'.repeat(40)));
  await assertFails(make('A', { kind: 'shopper', expiresAt: T(Date.now() + 3 * 86400e3) }, 'e'.repeat(40)));
  await assertFails(make('A', { kind: 'admin' }, 'f'.repeat(40)));
  await assertFails(make('A', { items: [{ id: 'l1', name: 'Milk', qty: 1 }] }, 'g'.repeat(40)));        // a kid link carries no list
  await assertFails(make('A', { prices: [1] }, 'h'.repeat(40)));
});
test('a live link can be read by whoever holds it, one at a time; never listed; ended and stopped links are closed', async () => {
  await assertSucceeds(guest().doc('groceryLinks/' + KID).get());
  await assertSucceeds(guest().doc('groceryLinks/' + SHOP).get());
  await assertFails(guest().doc('groceryLinks/' + OLD).get());
  await assertFails(guest().doc('groceryLinks/' + STOP).get());
  await assertFails(guest().collection('groceryLinks').get());
  await assertFails(guest().collection('groceryLinks').where('hid', '==', 'h1').get());
  await assertFails(as('X').collection('groceryLinks').where('hid', '==', 'h1').get());
  await assertSucceeds(as('B').collection('groceryLinks').where('hid', '==', 'h1').get());
});
test('a link opens nothing else of the household', async () => {
  for (const p of [H, H + '/shopLines/l1', H + '/pantry/p1', H + '/members/A', H + '/people/p3', 'users/A', 'users/A/tasks/t1']) await assertFails(guest().doc(p).get());
  await assertFails(guest().collection(H + '/shopLines').get());
  await assertFails(guest().doc(H + '/shopLines/l1').update({ name: 'x' }));
  await assertFails(guest().doc(H + '/shopLines/z').set(stamp('A', { owner: null })));
});
test('a kid link can only ask: fixed fields, 30 slots, no overwrite, no reading back', async () => {
  await assertSucceeds(send(guest(), KID, 's01', ASK));
  await assertSucceeds(send(guest(), KID, 's29', ASK));
  await assertFails(send(guest(), KID, 's30', ASK));
  await assertFails(send(guest(), KID, 'zz', ASK));
  await assertFails(send(guest(), KID, 's00', ASK));                                   // taken: an update, refused
  await assertFails(send(guest(), KID, 's02', { type: 'tick', itemId: 'l1' }));
  await assertFails(send(guest(), KID, 's03', { type: 'note', text: 'hi' }));
  await assertFails(send(guest(), KID, 's04', { type: 'ask', text: 'x'.repeat(61), qty: 1 }));
  await assertFails(send(guest(), KID, 's05', { type: 'ask', text: 'Gum', qty: 99 }));
  await assertFails(send(guest(), KID, 's06', Object.assign({ price: 1 }, ASK)));
  await assertFails(guest().doc('groceryLinks/' + KID + '/inbox/s07').set(Object.assign({ at: new Date(0) }, ASK)));
  await assertFails(guest().doc('groceryLinks/' + KID + '/inbox/s00').get());
  await assertFails(guest().collection('groceryLinks/' + KID + '/inbox').get());
  await assertFails(guest().doc('groceryLinks/' + KID + '/inbox/s00').delete());
});
test('a shopper link ticks only the lines on it and leaves short notes', async () => {
  await assertSucceeds(send(guest(), SHOP, 's01', { type: 'tick', itemId: 'l1' }));
  await assertSucceeds(send(guest(), SHOP, 's02', { type: 'note', text: 'No oat milk, got soy' }));
  await assertFails(send(guest(), SHOP, 's03', { type: 'tick', itemId: 'l2' }));
  await assertFails(send(guest(), SHOP, 's04', ASK));
  await assertFails(send(guest(), SHOP, 's05', { type: 'note', text: 'x'.repeat(121) }));
});
test('ended and stopped links take nothing; only members stop, read the inbox and delete; stopping is final', async () => {
  await assertFails(send(guest(), OLD, 's01', ASK));
  await assertFails(send(guest(), STOP, 's01', ASK));
  await assertFails(guest().doc('groceryLinks/' + KID).update({ revoked: true }));
  await assertFails(as('X').doc('groceryLinks/' + KID).update({ revoked: true }));
  await assertFails(as('X').doc('groceryLinks/' + KID + '/inbox/s00').get());
  await assertFails(as('A').doc('groceryLinks/' + KID).update({ expiresAt: T(Date.now() + 86400e3) }));
  await assertFails(as('A').doc('groceryLinks/' + SHOP).update({ items: [] }));
  await assertSucceeds(as('B').collection('groceryLinks/' + KID + '/inbox').get());
  await assertSucceeds(as('B').doc('groceryLinks/' + KID + '/inbox/s00').delete());
  await assertSucceeds(as('A').doc('groceryLinks/' + KID).update({ revoked: true }));
  await assertFails(send(guest(), KID, 's09', ASK));
  await assertFails(as('A').doc('groceryLinks/' + KID).update({ revoked: false }));
  await assertSucceeds(as('A').doc('groceryLinks/' + KID).delete());
});
