// User doc, invites, household records, old-model paths.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, upd, partnerWrite, H, firebase } = require('./helpers');
useRules('demo-hub-household');

// ================= user doc, invites, membership =================
test('user doc: only the person; householdId and new fields can\'t change; no client create', async () => {
  await assertSucceeds(as('A').doc('users/A').update({ displayName: 'Me' }));
  await assertFails(as('A').doc('users/A').update({ householdId: 'h2' }));
  await assertFails(as('A').doc('users/A').update({ isAdmin: true }));
  await assertFails(as('B').doc('users/A').get());
  await assertFails(as('X').doc('users/X2').set({ householdId: 'h1' }));
});
test('invites and membership: no client access (Cloud Functions only)', async () => {
  for (const u of ['A', 'X']) {
    await assertFails(as(u).doc('invites/abc').get());
    await assertFails(as(u).collection('invites').get());
    await assertFails(as(u).doc('invites/new').set({ hid: 'h1' }));
    await assertFails(as(u).doc(H + '/members/' + u).set({ uid: u }));
  }
  await assertFails(as('A').doc(H + '/members/B').delete());
  await assertFails(as('A').doc(H).update({ name: 'x' }));
  await assertFails(as('A').doc(H + '/people/p4').set({ name: 'x' }));
});

// ================= household =================
test('household: members read; non-member and signed-out denied', async () => {
  await assertSucceeds(as('B').doc(H + '/chores/c1').get());
  await assertSucceeds(as('B').collection(H + '/chores').get());
  await assertSucceeds(as('A').doc(H).get());
  for (const db of [as('X'), as(null)]) {
    await assertFails(db.doc(H + '/chores/c1').get());
    await assertFails(db.collection(H + '/chores').get());
    await assertFails(db.doc(H + '/chores/c2').set(stamp('X', { owner: null })));
  }
});
test('household: owner is null or a household person, present, and never changes', async () => {
  await assertSucceeds(as('A').doc(H + '/chores/c2').set(stamp('A', { owner: null })));
  await assertSucceeds(as('A').doc(H + '/chores/c3').set(stamp('A', { owner: 'p3' })));
  await assertSucceeds(as('A').doc(H + '/tasks/h1').set(stamp('A', { owner: null, assignees: ['B'], title: 'for B' })));  // TODO-063
  await assertFails(as('A').doc(H + '/chores/c4').set(stamp('A', { owner: 'A' })));
  await assertFails(as('A').doc(H + '/chores/c5').set(stamp('A', { name: 'no owner' })));
  await assertSucceeds(as('B').doc(H + '/chores/c1').update(upd('B', { name: 'Bins out' })));
  await assertFails(as('B').doc(H + '/chores/c1').update(upd('B', { owner: 'p3' })));
  await assertFails(as('A').doc(H + '/foods/legacy').update(upd('A', { owner: null })));
  await assertFails(as('A').doc(H + '/foods/legacy').delete());
  await assertFails(as('A').doc(H + '/workouts/w1').set(stamp('A', { owner: null })));
});
test('household: stamps, size and late create for keyed records', async () => {
  const ref = as('A').doc(H + '/chores/s1');
  await assertFails(ref.set({ owner: null }));
  await assertFails(ref.set(stamp('B', { owner: null })));
  await assertFails(ref.set(Object.assign(stamp('A', { owner: null }), { createdAt: new Date(0) })));
  await assertSucceeds(ref.set(stamp('A', { owner: null })));
  await assertFails(as('B').doc(H + '/chores/c1').update(upd('B', { createdBy: 'B' })));
  await assertFails(as('B').doc(H + '/chores/c1').set(stamp('B', { owner: null }), { merge: true })); // not a keyed kind
  await assertSucceeds(as('A').doc(H + '/pantry/egg').set(stamp('A', { owner: null, onHand: 1 })));
  await assertSucceeds(as('B').doc(H + '/pantry/egg').set(stamp('B', { owner: null, onHand: firebase.firestore.FieldValue.increment(1) }), { merge: true }));
  const big = stamp('A', { owner: null }); for (let i = 0; i < 60; i++) big['f' + i] = i;
  await assertFails(as('A').doc(H + '/chores/big').set(big));
});

test('largest allowed household batch: 10 product pairs (stock change + pantry move); 11+ is split by the app', async () => {
  // Each pair = 2 rule calls (one `members` check per write), so 10 pairs = 20, the batch limit.
  const db = as('B'), b = db.batch();
  for (let i = 0; i < 10; i++) {
    b.update(db.doc(H + '/pantry/p' + i), upd('B', { onHand: firebase.firestore.FieldValue.increment(-1) }));
    b.set(db.doc(H + '/pantryMoves/d1_p' + i), stamp('B', { owner: null, productId: 'p' + i, delta: -1, reason: 'meal', sourceKind: 'diary', sourceId: 'd1' }));
  }
  await assertSucceeds(b.commit());
  // A resend of the same pantry move (deterministic id) is an update of an existing record with new creation
  // stamps: denied, and data/ treats it as already done (DATA-MODEL §3.5, resend vs refusal).
  await assertFails(db.doc(H + '/pantryMoves/d1_p0').set(stamp('B', { owner: null, productId: 'p0', delta: -1 })));
});
test('resending a served-to-you message (deterministic id) is denied harmlessly', async () => {
  const msg = stamp('B', { owner: 'A', from: 'B', type: 'served', status: 'new' });
  await assertSucceeds(as('B').doc('users/A/inbox/d7_served').set(msg));
  await assertFails(as('B').doc('users/A/inbox/d7_served').set(stamp('B', { owner: 'A', from: 'B', type: 'served', status: 'new' })));
});

// ================= old-model data =================
// CEO 2026-12-18: the old Hub stays the fallback while apps are released one by one, so its paths stay writable for their
// owner (as today's live rule). Was "readable, not writable" before that decision. Full replay: legacy.test.js.
test('old-model paths are read and written by their owner only', async () => {
  await assertSucceeds(as('A').doc('users/A/apps/hub/data/theme').get());
  await assertSucceeds(as('A').doc('users/A/apps/hub/data/theme').set({ json: '{"x":1}' }));
  await assertSucceeds(as('A').doc('users/A/profiles/alex').set({ x: 1 }));
  await assertFails(as('B').doc('users/A/apps/hub/data/theme').get());
  await assertFails(as('B').doc('users/A/apps/hub/data/theme').set({ json: '{}' }));
});

// ================= focus together (Clock, engines/clock/rooms.js) =================
test('focusPresence: each member writes only their own record, at any share level; nobody changes or removes another\'s; a non-member reads nothing', async () => {
  const P = (u, room = 'ROOM1') => H + '/focusPresence/' + room + '_' + u, rec = (u, o = {}) => stamp(u, { owner: null, room: 'ROOM1', uid: u, name: u, state: 'work', at: 1, ...o });
  await assertSucceeds(as('A').doc(P('A')).set(rec('A')));
  await assertSucceeds(as('B').doc(P('B')).set(rec('B')));                                   // B joins (household records are view-only for B by default: presence still works)
  await assertSucceeds(as('B').collection(H + '/focusPresence').where('room', '==', 'ROOM1').get());
  await assertFails(as('B').doc(P('A')).set(rec('A')));                                      // writing A's record
  await assertFails(as('B').doc(P('A')).set(rec('B')));                                      // A's id with B's uid
  await assertFails(as('B').doc(P('B')).set(rec('A')));                                      // B's id, claiming to be A
  await assertFails(as('B').doc(P('A')).update(upd('B', { state: 'idle' })));
  await assertFails(as('B').doc(P('A')).delete());
  await assertSucceeds(as('A').doc(P('A')).update(upd('A', { state: 'break', at: 2 })));
  for (const db of [as('X'), as(null)]) { await assertFails(db.doc(P('A')).get()); await assertFails(db.collection(H + '/focusPresence').get()); await assertFails(db.doc(P('X')).set(rec('X'))); }
  await assertSucceeds(as('A').doc(P('A')).delete());
});

// ================= Budget: comment entries and reactions (security review L4) =================
// Comment entries [{by, at, text}] and reactions {uid: kind} on a shared transaction: each member adds, changes or removes only their own.
test('L4 Budget: a member adds, edits or deletes only their own comment and reaction; another member\'s are refused', async () => {
  const T = H + '/transactions/t1', FV = firebase.firestore.FieldValue, c = (by, text, at = 1) => ({ by, at, text });
  await assertSucceeds(as('A').doc(T).set(stamp('A', { owner: null, amount: 12, date: '2027-01-02' })));
  // adding: your own, signed with your uid
  await assertSucceeds(as('A').doc(T).update(upd('A', { comments: FV.arrayUnion(c('A', 'Lunch with Sam')) })));
  await assertSucceeds(as('B').doc(T).update(upd('B', { comments: FV.arrayUnion(c('B', 'Thanks', 2)) })));
  await assertFails(as('B').doc(T).update(upd('B', { comments: FV.arrayUnion(c('A', 'Written as A', 3)) })));       // B posing as A
  await assertFails(as('B').doc(T).update(upd('B', { comments: FV.arrayUnion(c('B', 'x'.repeat(281), 3)) })));     // too long
  await assertFails(as('B').doc(T).update(upd('B', { comments: FV.arrayUnion({ by: 'B', at: 3, text: 'hi', extra: 1 }) })));
  // editing: B may not rewrite A's comment, may rewrite B's own
  await assertFails(as('B').doc(T).update(upd('B', { comments: [c('A', 'Changed by B'), c('B', 'Thanks', 2)] })));
  await assertSucceeds(as('B').doc(T).update(upd('B', { comments: [c('A', 'Lunch with Sam'), c('B', 'Thanks a lot', 2)] })));
  // deleting: B may not remove A's comment (alone, or swapped for one of B's), may remove B's own
  await assertFails(as('B').doc(T).update(upd('B', { comments: FV.arrayRemove(c('A', 'Lunch with Sam')) })));
  await assertFails(as('B').doc(T).update(upd('B', { comments: [c('B', 'Thanks a lot', 2), c('B', 'Another', 3)] })));
  await assertFails(as('B').doc(T).update(upd('B', { comments: null })));
  await assertSucceeds(as('B').doc(T).update(upd('B', { comments: FV.arrayRemove(c('B', 'Thanks a lot', 2)) })));
  await assertSucceeds(as('A').doc(T).update(upd('A', { comments: FV.arrayRemove(c('A', 'Lunch with Sam')) })));
  // reactions: only your own key
  await assertSucceeds(as('A').doc(T).update(upd('A', { 'reactions.A': 'ok' })));
  await assertSucceeds(as('B').doc(T).update(upd('B', { 'reactions.B': 'thanks' })));
  await assertFails(as('B').doc(T).update(upd('B', { 'reactions.A': 'ask' })));                                     // B changing A's
  await assertFails(as('B').doc(T).update(upd('B', { 'reactions.A': FV.delete() })));                               // B removing A's
  await assertFails(as('B').doc(T).update(upd('B', { reactions: { B: 'ok' } })));                                   // rewriting the map drops A's
  await assertFails(as('B').doc(T).update(upd('B', { 'reactions.B': 'love' })));                                    // not a reaction
  await assertSucceeds(as('B').doc(T).update(upd('B', { 'reactions.B': FV.delete() })));
  // other edits of the transaction leave the comment list alone and still work; a new transaction starts with none but your own
  await assertSucceeds(as('B').doc(T).update(upd('B', { amount: 13 })));
  await assertFails(as('B').doc(H + '/transactions/t2').set(stamp('B', { owner: null, amount: 1, comments: [c('A', 'Forged')] })));
  await assertFails(as('B').doc(H + '/transactions/t2').set(stamp('B', { owner: null, amount: 1, reactions: { A: 'ok' } })));
  await assertSucceeds(as('B').doc(H + '/transactions/t2').set(stamp('B', { owner: null, amount: 1, comments: [c('B', 'Mine')], reactions: { B: 'ok' } })));
});

// ================= focusPresence fields (security review L6) =================
// each bad value goes to a fresh record (a create), next to a good one for the same room that succeeds, so the refusal is the field's
test('L6 focusPresence: only the fields the app writes, each small and of a fixed shape', async () => {
  const P = (u, room) => H + '/focusPresence/' + room + '_' + u, rec = (u, room, o = {}) => stamp(u, { owner: null, room, uid: u, name: u, state: 'work', at: 1, minutes: 25, label: 'Essay', host: true, ...o });
  await assertSucceeds(as('A').doc(P('A', 'ROOM1')).set(rec('A', 'ROOM1')));
  await assertSucceeds(as('A').doc(P('A', 'ROOM1')).update(upd('A', { state: 'left', at: 2 })));                     // leaving
  await assertSucceeds(as('A').doc(P('A', 'ROOM1')).update(upd('A', { state: 'work', minutes: 30, label: 'x'.repeat(40) })));
  await assertFails(as('A').doc(P('A', 'ROOM1')).update(upd('A', { label: 'x'.repeat(41) })));
  await assertFails(as('A').doc(P('A', 'ROOM1')).update(upd('A', { state: 'asleep' })));
  const bad = [{ label: 'x'.repeat(41) }, { name: 'x'.repeat(61) }, { state: 'sleeping' }, { minutes: 5000 }, { minutes: -1 }, { at: 'now' }, { host: 'yes' }, { note: 'extra' }, { label: 'x'.repeat(200000) }];
  for (let i = 0; i < bad.length; i++) {
    const room = 'BAD' + String.fromCharCode(65 + i);
    await assertFails(as('A').doc(P('A', room)).set(rec('A', room, bad[i])), JSON.stringify(bad[i]).slice(0, 40));
    await assertSucceeds(as('B').doc(P('B', room)).set(rec('B', room)));                                         // the same room with good fields: fine
  }
  await assertFails(as('A').doc(P('A', 'ab')).set(rec('A', 'ab')));                                                // room code shape
  await assertFails(as('A').doc(P('A', 'R00M-1')).set(rec('A', 'R00M-1')));
  await assertFails(as('A').doc(P('A', 'ABCDEFGHI')).set(rec('A', 'ABCDEFGHI')));                                  // 9 characters
});

// Verifier round (L6): the real heartbeat and leave are store.create on the member's own record: a merge-set with fresh create stamps.
test('L6 focusPresence heartbeat and leave, as the store writes them (merge-set, fresh create stamps), pass for your own record only', async () => {
  const P = (u) => H + '/focusPresence/ROOM1_' + u, rec = (u, o = {}) => stamp(u, { owner: null, room: 'ROOM1', uid: u, name: u, state: 'work', at: 1, minutes: 5, label: '', ...o }), merge = { merge: true };
  await assertSucceeds(as('A').doc(P('A')).set(rec('A', { host: true }), merge));                                              // create
  await assertSucceeds(as('A').doc(P('A')).set(rec('A', { at: 2, minutes: 6 }), merge));                                      // heartbeat
  await assertSucceeds(as('A').doc(P('A')).set(stamp('A', { owner: null, room: 'ROOM1', uid: 'A', state: 'left', at: 3 }), merge));   // leave
  await assertSucceeds(as('B').doc(P('B')).set(rec('B'), merge));
  await assertFails(as('B').doc(P('A')).set(rec('B'), merge));                                                                 // not someone else's
  await assertFails(as('B').doc(P('A')).set(stamp('B', { owner: null, room: 'ROOM1', uid: 'A', state: 'left', at: 4 }), merge));
  await assertFails(as('A').doc(P('A')).set(rec('A', { label: 'x'.repeat(41) }), merge));                                     // the field checks still hold
});
