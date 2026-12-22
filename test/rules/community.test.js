// The Skin community (community/*): the engine's own writes pass, and everything else is refused: other people's items, unreviewed items, going live without a
// moderator, personal-data fields, contact details and medical claims, a name that is not mine, more than five posts a day, a second review, reading who wrote what.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const fsSdk = require('firebase/firestore');
const { useRules, as, ts, getEnv } = require('./helpers');

useRules('demo-hub-community');
const who = (uid, name) => as(uid, name ? { name } : {});
const R = (o = {}) => Object.assign({ state: 'pending', title: 'Calm', by: '', am: ['Cleanser'], pm: [], other: [], at: ts() }, o);
const V = (o = {}) => Object.assign({ state: 'pending', key: 'night gel', product: 'Night gel', stars: 4, text: 'Feels light.', by: '', at: ts() }, o);
// a new item as the app writes it: item + owner record + the day's counter (+ the one-review marker)
function post(db, uid, kind, id, data, { n = 1, first = n === 1, owner = uid, start, marker = kind === 'reviews', counter = true } = {}) {
  const b = db.batch(); b.set(db.doc(`community/${kind}/items/${id}`), data); b.set(db.doc(`community/owners/items/${id}`), { uid: owner, kind });
  const lim = db.doc(`community/people/users/${uid}`);
  if (counter) { if (first) b.set(lim, { start: start || ts(), n: 1, last: id, at: ts() }); else b.update(lim, { n, last: id, at: ts() }); }
  if (marker) b.set(db.doc(`community/people/users/${uid}/reviewed/${data.key}`), { item: id });
  return b.commit();
}
const admin = (fn) => getEnv().withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));
const approve = (kind, id, state = 'live') => admin((db) => db.doc(`community/${kind}/items/${id}`).update({ state }));

test('allow: share a routine; it is mine until a moderator makes it readable; edit and delete my own', async () => {
  const a = who('A'), b = who('B');
  await assertSucceeds(post(a, 'A', 'routines', 'r1', R()));
  await assertSucceeds(a.doc('community/routines/items/r1').get());
  await assertFails(b.doc('community/routines/items/r1').get());
  await assertFails(b.collection('community/routines/items').where('state', '==', 'pending').limit(50).get());
  await approve('routines', 'r1');
  await assertSucceeds(b.doc('community/routines/items/r1').get());
  await assertSucceeds(b.collection('community/routines/items').where('state', '==', 'live').limit(50).get());
  await assertFails(b.collection('community/routines/items').where('state', '==', 'live').get());          // no unbounded list
  await assertFails(who(null).doc('community/routines/items/r1').get());
  await assertSucceeds(a.doc('community/routines/items/r1').set(R({ title: 'Calmer' })));                  // an edit waits again
  await assertFails(b.doc('community/routines/items/r1').get());
  const d = a.batch(); d.delete(a.doc('community/routines/items/r1')); d.delete(a.doc('community/owners/items/r1')); await assertSucceeds(d.commit());
});

test('deny: other people, self-approval, who wrote what, and writes without the owner record or the counter', async () => {
  const a = who('A'), b = who('B');
  await post(a, 'A', 'routines', 'r1', R()); await approve('routines', 'r1');
  await assertFails(b.doc('community/routines/items/r1').set(R()));
  await assertFails(b.doc('community/routines/items/r1').delete());
  await assertFails(b.doc('community/owners/items/r1').get());
  await assertFails(b.collection('community/owners/items').where('uid', '==', 'A').get());
  await assertFails(b.doc('community/people/users/A').get());
  await assertFails(b.doc('community/owners/items/r1').set({ uid: 'B', kind: 'routines' }));               // cannot take it over
  await assertFails(a.doc('community/routines/items/r1').update({ state: 'live' }));
  await assertFails(post(a, 'A', 'routines', 'r2', R({ state: 'live' }), { n: 2 }));
  await assertFails(post(a, 'A', 'routines', 'r3', R(), { n: 2, owner: 'B' }));
  await assertFails(post(a, 'A', 'routines', 'r4', R(), { n: 2, counter: false }));
  await assertFails(a.doc('community/routines/items/r5').set(R()));
  await assertFails(a.doc('community/people/users/A').delete());                                           // no resetting the counter
  await assertFails(a.doc('community/people/users/A').update({ n: 0, last: 'x', at: ts() }));
});

test('deny: personal data, contact details, claims, someone else’s name, extra fields; allow my own first name', async () => {
  const a = who('A', 'Alex Sample');
  // each case is named when it is wrongly allowed
  const refused = async (what, p) => { try { await assertFails(p); } catch (e) { throw new Error('allowed: ' + JSON.stringify(what) + ' (' + e.message + ')'); } };
  for (const bad of [{ email: 'x@example.com' }, { uid: 'A' }, { photo: 'p' }, { title: 'mail me at a@example.co.test' }, { title: 'This cures acne' }, { title: '' }, { title: 7 }, { am: ['call 555 123 4567'] }, { am: ['see www.example.com'] },
    { am: [1] }, { am: [true] }, { am: [{ email: 'x' }] }, { pm: ['ok', { note: 'private' }] }, { other: ['a', 'b', 3] }, { am: Array(11).fill('x').concat([12]) }, { am: ['x'.repeat(65)] }, { am: ['a|b'] }, { am: ['ok', 'x'.repeat(65)] }, { am: [null] }, { pm: [1.5] }, { am: 'Cleanser' }, { am: [] },
    { am: Array(13).fill('x') }, { by: 'Sam' }, { by: 'Alex Sample' }, { by: 1 }]) await refused(bad, post(a, 'A', 'routines', 'r1', R(bad)));
  for (const bad of [{ text: 'It healed my skin' }, { text: 'x@y.z' }, { text: 'a'.repeat(281) }, { text: 5 }, { product: 5 }, { stars: 6 }, { stars: 4.5 }, { stars: '5' }, { key: 'Night Gel!' }, { age: 30 }]) await refused(bad, post(a, 'A', 'reviews', 'v1', V(bad)));
  await assertSucceeds(post(a, 'A', 'routines', 'r0', R({ am: Array(12).fill('y'.repeat(64)), pm: Array(12).fill('z'.repeat(64)), other: Array(12).fill('w'.repeat(64)) })));      // the fullest routine passes (rules' expression limit)
  await admin((db) => db.doc('community/people/users/A').delete());
  await assertSucceeds(post(a, 'A', 'routines', 'r1', R({ by: 'Alex', am: ['Salicylic acid treatment'] })));
});

test('rate limit: five new posts a day, one item a counter write; one review a product', async () => {
  const a = who('A');
  await assertSucceeds(post(a, 'A', 'routines', 'r1', R()));
  for (let n = 2; n <= 5; n++) await assertSucceeds(post(a, 'A', 'routines', 'r' + n, R(), { n, first: false }));
  await assertFails(post(a, 'A', 'routines', 'r6', R(), { n: 6, first: false }));
  await assertFails(post(a, 'A', 'routines', 'r6', R()));                                                  // a fresh window too early
  const two = a.batch(); two.set(a.doc('community/routines/items/x1'), R()); two.set(a.doc('community/routines/items/x2'), R());
  for (const id of ['x1', 'x2']) two.set(a.doc('community/owners/items/' + id), { uid: 'A', kind: 'routines' });
  await admin((db) => db.doc('community/people/users/A').set({ start: new Date(Date.now() - 2 * 864e5), n: 5, last: 'r5', at: new Date() }));
  two.set(a.doc('community/people/users/A'), { start: ts(), n: 1, last: 'x1', at: ts() });
  await assertFails(two.commit());                                                                         // two items on one count
  await assertSucceeds(post(a, 'A', 'reviews', 'v1', V()));                                                 // yesterday's window is over
  await assertFails(post(a, 'A', 'reviews', 'v2', V(), { n: 2, first: false }));                           // the same product again
  await assertFails(post(a, 'A', 'reviews', 'v3', V({ key: 'other gel' }), { n: 2, first: false, marker: false }));
});

test('reports: one a person an item, on shared items only, readable by nobody', async () => {
  const a = who('A'), b = who('B'), rep = (o = {}) => Object.assign({ item: 'r1', kind: 'routines', reason: 'spam', by: 'B', at: ts() }, o);
  await post(a, 'A', 'routines', 'r1', R());
  await assertFails(b.doc('community/reports/items/r1_B').set(rep()));                                     // not shared yet
  await approve('routines', 'r1');
  await assertSucceeds(b.doc('community/reports/items/r1_B').set(rep()));
  await assertFails(b.doc('community/reports/items/r1_B').set(rep()));                                     // once
  await assertFails(b.doc('community/reports/items/r1_X').set(rep()));
  await assertFails(b.doc('community/reports/items/r1_B2').set(rep({ by: 'A' })));
  await assertFails(a.doc('community/reports/items/r1_B').get());
  await assertFails(b.collection('community/reports/items').get());
  await approve('routines', 'r1', 'hidden');
  await assertFails(a.doc('community/routines/items/r1').set(R()));                                         // hidden stays hidden
});

test('the app’s own port and engine work under these rules, end to end', async () => {
  const [{ createCommunity }, { createCommunityPort }] = await Promise.all([import('../../engines/skin/community.js'), import('../../data/store/firestore-backend.js')]);
  const port = (uid, name) => createCommunity({ port: createCommunityPort({ sdk: fsSdk, db: who(uid, name)._delegate, auth: { currentUser: { uid, displayName: name } } }), online: () => true });
  const a = port('A', 'Alex Sample'), b = port('B', 'Sam Sample');
  const shared = await a.shareRoutine({ title: 'Calm', template: { am: ['Cleanser'], pm: ['Night cream'], other: [] }, named: true });
  assert.equal(shared.ok, true, shared.say);
  const rev = await a.review({ product: 'Night gel', stars: 4, text: 'Light.' }); assert.equal(rev.ok, true, rev.say);
  assert.equal((await a.review({ product: 'Night gel', stars: 5, text: 'Still light.' })).changed, true);
  assert.equal((await a.mine()).items.length, 2);
  await approve('routines', shared.id); await approve('reviews', rev.id);
  assert.equal((await b.routines()).items[0].by, 'Alex');
  assert.equal((await b.reviews('night gel')).stars, 5);
  assert.equal((await b.report('reviews', rev.id, 'spam')).ok, true);
  assert.equal((await a.removeAll()).removed, 2);
  assert.equal((await b.routines()).items.length, 0);
});
