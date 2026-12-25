// Security review 2026-12-18 fixes (docs/reviews/security-2026-12-18.md): paid plans in the rules (M5), pledge sharing (M1), the partner's answer fields on
// pledgeShares (L9). Owner A (all bundles, helpers.js), household partner B, free person F (no claim), lapsed L, Body-only Y, pledge grantees K (coach) and V (viewer).
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, upd, partnerWrite, getEnv, H, FAR } = require('./helpers');   // stamp: free/paid creates below

const PAST = Math.floor(Date.now() / 1000) - 86400;
const FREE = { ent: {} }, LAPSED = { ent: { b: PAST, d: PAST, h: PAST } }, BODY = { ent: { b: FAR, d: 0, h: 0 } }, DAY = { ent: { b: 0, d: FAR, h: 0 } }, FORGED = { ent: { b: 'forever', h: true } };
const admin = (fn) => getEnv().withSecurityRulesDisabled(async (ctx) => fn(ctx.firestore()));
useRules('demo-hub-security', async (db, by) => {
  const t = new Date(), g = (grantee, kind, role) => db.doc(`users/A/grants/${grantee}__${kind}`).set({ owner: 'A', grantee, kind, role, level: 'view', createdBy: 'fn', createdAt: t, updatedBy: 'fn', updatedAt: t });
  await db.doc('users/A/shares/pledgeShares').set(Object.assign({ owner: 'A', level: 'edit' }, by('A')));
  await db.doc('users/A/pledgeShares/p1').set(Object.assign({ owner: 'A', active: true, status: 'on', title: 'A pledge', supporter: { uid: 'B' }, reply: null, claimReply: null, claim: 'awaiting' }, by('A')));
  await db.doc('users/A/pledges/p1').set(Object.assign({ owner: 'A', title: 'Private title', notes: 'private' }, by('A')));
  await g('K', 'pledgeShares', 'coach'); await g('V', 'pledgeShares', 'viewer'); await g('K', 'pledges', 'coach');   // the last one should never exist: it must still open nothing
  for (const u of ['F', 'L', 'Y', 'K', 'V']) await db.doc('users/' + u).set({ displayName: u, householdId: 'h_' + u });   // each in a household of their own: past the sign-up gate (signup-gate.test.js)
  await db.doc('circles/c1').set({ app: 'todo', name: 'Trip', ownerUid: 'Y', maxMembers: 5, state: 'active', createdAt: t });
  for (const u of ['F', 'Y']) await db.doc(`circles/c1/members/${u}`).set({ uid: u, role: 'editor', joinedAt: t });
  await db.doc('users/F/workouts/w1').set(Object.assign({ owner: 'F', date: '2027-01-01' }, by('F')));
});

// ---------- M5: paid kinds need the bundle ----------
test('M5 own data: a free or lapsed person writes free kinds only; reads and deletes stay open; the claim must be a live end time', async () => {
  for (const c of [FREE, LAPSED, FORGED]) {
    await assertFails(as('F', c).doc('users/F/workouts/w2').set(stamp('F', { owner: 'F' })));               // Body
    await assertFails(as('F', c).doc('users/F/transactions/t1').set(stamp('F', { owner: 'F', amount: 1 }))); // Home
    await assertFails(as('F', c).doc('users/F/routines/r1').set(stamp('F', { owner: 'F' })));               // Day
    await assertFails(as('F', c).doc('users/F/workouts/w1').update(upd('F', { date: 'x' })));               // update of a paid kind
  }
  await assertSucceeds(as('F', FREE).doc('users/F/dailyScores/2027-01-01').set(stamp('F', { owner: 'F', score: 3 })));   // free kinds
  await assertSucceeds(as('F', FREE).doc('users/F/reminders/r1').set(stamp('F', { owner: 'F', state: 'pending' })));
  await assertSucceeds(as('F', FREE).doc('users/F/settings/appearance').set(stamp('F', { owner: 'F', mode: 'dark' })));
  await assertSucceeds(as('F', FREE).doc('users/F/workouts/w1').get()); await assertSucceeds(as('F', FREE).collection('users/F/workouts').get());   // own data is always readable
  await assertSucceeds(as('F', FREE).doc('users/F/workouts/w1').delete());                                                                     // and deletable
});
test('M5 one bundle opens its own kinds only', async () => {
  await assertSucceeds(as('Y', BODY).doc('users/Y/workouts/w1').set(stamp('Y', { owner: 'Y' })));
  await assertSucceeds(as('Y', BODY).doc('users/Y/goals/targets').set(stamp('Y', { owner: 'Y', kcal: 2000 })));
  await assertFails(as('Y', BODY).doc('users/Y/transactions/t1').set(stamp('Y', { owner: 'Y' })));
  await assertFails(as('Y', BODY).doc('users/Y/routines/r1').set(stamp('Y', { owner: 'Y' })));
  await assertSucceeds(as('Y', DAY).doc('users/Y/routines/r1').set(stamp('Y', { owner: 'Y' })));
  await assertFails(as('Y', DAY).doc('users/Y/notes/n1').set(stamp('Y', { owner: 'Y' })));                     // Notes and lists are Home
});
test('CEO bundles: Calendar (events, occasions) and Clock (alarms, focus sessions) are free; Notes and lists need Home', async () => {
  for (const k of ['events', 'alarms', 'focusSessions', 'dailyScores']) await assertSucceeds(as('F', FREE).doc(`users/F/${k}/x1`).set(stamp('F', { owner: 'F' })));
  for (const k of ['notes', 'lists', 'listItems']) { await assertFails(as('F', FREE).doc(`users/F/${k}/x1`).set(stamp('F', { owner: 'F' }))); await assertSucceeds(as('Y', { ent: { h: FAR } }).doc(`users/Y/${k}/x1`).set(stamp('Y', { owner: 'Y' }))); }
});
test('M5 tasks are basic: free without paid fields; repeat or reminderRule needs Day', async () => {
  await assertSucceeds(as('F', FREE).doc('users/F/tasks/t1').set(stamp('F', { owner: 'F', title: 'x', repeat: null })));
  await assertFails(as('F', FREE).doc('users/F/tasks/t2').set(stamp('F', { owner: 'F', title: 'x', repeat: { freq: 'daily', every: 1 } })));
  await assertFails(as('F', FREE).doc('users/F/tasks/t1').update(upd('F', { reminderRule: { before: 10 } })));
  await assertSucceeds(as('Y', DAY).doc('users/Y/tasks/t2').set(stamp('Y', { owner: 'Y', title: 'x', repeat: { freq: 'daily', every: 1 } })));
});
test('M5 a partner write follows the data owner\'s plan (entitlements/{owner}), not the writer\'s claim', async () => {
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'y' }));
  await admin((db) => db.doc('entitlements/A').set({ effective: { b: PAST, d: PAST, h: PAST } }));
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'z' }));
  await assertSucceeds(as('B').doc('users/A/workouts/w1').get());                                                // reading is never gated
  await admin((db) => db.doc('entitlements/A').delete());
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'z' }));                          // no record = free
});
test('M5 household records follow households/{hid}.ent', async () => {
  await assertSucceeds(as('A').doc(H + '/chores/c9').set(stamp('A', { owner: null, name: 'Dust' })));
  await admin((db) => db.doc(H).set({ name: 'Home', ent: { b: FAR, d: FAR, h: PAST } }));
  await assertFails(as('A').doc(H + '/chores/c8').set(stamp('A', { owner: null, name: 'Mop' })));               // Home lapsed
  await assertFails(as('B').doc(H + '/chores/c1').update(upd('B', { name: 'Bins out' })));
  await assertSucceeds(as('A').doc(H + '/tasks/t1').set(stamp('A', { owner: null, title: 'x', repeat: null })));  // basic kind, no paid field
  await assertSucceeds(as('A').doc(H + '/settings/grocery').set(stamp('A', { owner: null })));                  // free kind
  await assertSucceeds(as('B').doc(H + '/chores/c1').delete());                                                // deleting is never gated
  await admin((db) => db.doc(H).set({ name: 'Home' }));
  await assertFails(as('A').doc(H + '/pantry/p0').update(upd('A', { onHand: 4 })));                          // no ent = free
});

// ---------- the named supporter or referee answers with view only (lead decision 2026-12-22) ----------
test('pledge answer at view: the named partner writes reply and claimReply on that pledge only; nothing else, no other pledge', async () => {
  const level = (l) => admin((db) => db.doc('users/A/shares/pledgeShares').update({ level: l }));
  await admin(async (db) => {
    const base = (await db.doc('users/A/pledgeShares/p1').get()).data();
    await db.doc('users/A/pledgeShares/mine').set(Object.assign({}, base, { supporter: { uid: 'B', role: 'referee' }, reply: null, claimReply: null }));
    await db.doc('users/A/pledgeShares/other').set(Object.assign({}, base, { supporter: { uid: 'Z', role: 'referee' } }));
    await db.doc('users/A/pledgeShares/nobody').set(Object.assign({}, base, { supporter: null }));
    await db.doc('users/A/pledgeShares/ended').set(Object.assign({}, base, { active: false }));
  });
  const write = (id, data, u = 'B') => partnerWrite(u, 'A', 'pledgeShares', id, 'update', data);
  await level('view');
  await assertSucceeds(write('mine', { reply: 'yes', replyBy: 'B' }));
  await assertSucceeds(write('mine', { claimReply: 'ok', claimReplyBy: 'B' }));
  await assertSucceeds(write('mine', { claimReply: null, claimReplyBy: null }));
  for (const d of [{ status: 'done' }, { title: 'Renamed', reply: 'yes' }, { supporter: { uid: 'B', role: 'supporter' } }, { active: false }, { claimReply: 'maybe' }]) await assertFails(write('mine', d));
  for (const id of ['other', 'nobody', 'ended']) await assertFails(write(id, { reply: 'yes', replyBy: 'B' }));
  await assertFails(write('mine', { reply: 'no', replyBy: 'Z' }));                               // signed as someone else
  await assertFails(write('mine', { replyBy: null }));                                           // the name cannot be taken off an answer
  await assertSucceeds(write('mine', { reply: 'no' }));                                          // the stored name is the writer's: that signs it (lead 2026-12-23)
  await assertSucceeds(write('mine', { reply: null, replyBy: null }));                           // both emptied
  await assertFails(write('mine', { reply: 'no' }));                                             // unsigned: no name stored and none sent
  await admin((db) => db.doc('users/A/pledgeShares/mine').update({ reply: 'yes', replyBy: 'Z' })); // someone else's answer is stored
  await assertFails(write('mine', { reply: 'no' }));                                             // B's unsigned answer over Z's name
  await admin((db) => db.doc('users/A/pledgeShares/mine').update({ reply: null, replyBy: null }));
  // edit sharing does not let an unnamed partner answer either
  await level('edit');
  for (const id of ['other', 'nobody', 'ended']) { await assertFails(write(id, { reply: 'yes', replyBy: 'B' })); await assertFails(write(id, { claimReply: 'ok', claimReplyBy: 'B' })); }
  await assertSucceeds(write('mine', { reply: null }));
  await level('view');
  await assertFails(write('mine', { reply: 'no' }, 'K'));                                       // a coach grant is not a household partner
  await assertFails(partnerWrite('B', 'A', 'pledgeShares', 'new', 'create', { supporter: { uid: 'B' } }));
  await assertFails(partnerWrite('B', 'A', 'pledgeShares', 'mine', 'softDelete', { deleted: true }));
  await assertFails(partnerWrite('B', 'A', 'pledgeShares', 'mine', 'update', { reply: 'no' }, { noLog: true }));
  await level('none'); await assertFails(write('mine', { reply: 'no' }));
  await level('edit');
});

// ---------- M1: pledge sharing is pledgeShares only ----------
test('M1 a pledge coach or viewer reads pledgeShares, never pledges (even with a forged pledges grant)', async () => {
  for (const u of ['K', 'V']) { await assertSucceeds(as(u).doc('users/A/pledgeShares/p1').get()); await assertFails(as(u).doc('users/A/pledges/p1').get()); await assertFails(as(u).collection('users/A/pledges').get()); }
  await assertFails(partnerWrite('K', 'A', 'pledgeShares', 'p1', 'update', { reply: 'yes' }));                 // view grants never write
  await assertFails(as('B').doc('users/A/pledges/p1').get());                                                  // the household partner neither
});

// ---------- L9: the partner writes only their answer on pledgeShares ----------
test('L9 the partner writes reply and claimReply only, with known values; never creates a pledgeShares record', async () => {
  await assertSucceeds(partnerWrite('B', 'A', 'pledgeShares', 'p1', 'update', { reply: 'yes', replyBy: 'B' }));
  await assertSucceeds(partnerWrite('B', 'A', 'pledgeShares', 'p1', 'update', { claimReply: 'ok', claimReplyBy: 'B' }));
  await assertSucceeds(partnerWrite('B', 'A', 'pledgeShares', 'p1', 'update', { reply: null }));
  await assertFails(partnerWrite('B', 'A', 'pledgeShares', 'p1', 'update', { status: 'done' }));
  await assertFails(partnerWrite('B', 'A', 'pledgeShares', 'p1', 'update', { title: 'Renamed', reply: 'yes' }));
  await assertFails(partnerWrite('B', 'A', 'pledgeShares', 'p1', 'update', { reply: 'maybe' }));
  await assertFails(partnerWrite('B', 'A', 'pledgeShares', 'p2', 'create', { active: true }));
  await assertSucceeds(as('A').doc('users/A/pledgeShares/p1').update(upd('A', { status: 'done', title: 'Mine' })));   // the owner writes any field
});

// ---------- R-9 (CEO 2026-12-18): view by default, edit per app, revocable ----------
const share = (kind, level, extra) => admin((db) => db.doc('users/A/shares/' + kind).set(Object.assign({ owner: 'A', kind, level, createdBy: 'A', createdAt: new Date(), updatedBy: 'A', updatedAt: new Date() }, extra)));
test('R-9 the default view share lets the partner read but not write; the owner\'s per-app edit switch opens writes; switching back ends them at once', async () => {
  const TRAINING = ['workouts', 'cardio', 'checkins', 'body', 'trainingPlan'];
  for (const k of TRAINING) await share(k, 'view');                                                             // what joinHousehold writes now
  await assertSucceeds(as('B').doc('users/A/workouts/w1').get());
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'x' })); await assertFails(partnerWrite('B', 'A', 'trainingPlan', 'main', 'update', { x: 1 }));
  for (const k of TRAINING) await assertSucceeds(as('A').doc('users/A/shares/' + k).update(upd('A', { level: 'edit', app: 'training' })));   // the switch, as the owner
  await assertSucceeds(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'y' }));
  await share('diary', 'view'); await assertFails(partnerWrite('B', 'A', 'diary', 'd1', 'update', { name: 'x' }));   // another app (Diet) stays view
  await assertSucceeds(as('A').doc('users/A/shares/workouts').update(upd('A', { level: 'view' })));          // switched off
  await assertFails(partnerWrite('B', 'A', 'workouts', 'w1', 'update', { date: 'z' }));
  await assertSucceeds(as('B').doc('users/A/workouts/w1').get());                                              // still view
  await assertFails(as('B').doc('users/A/shares/workouts').update(upd('B', { level: 'edit' })));             // the partner can never give themselves edit
});

// ---------- circles: a write follows the WRITER's own bundle (CEO 2026-12-18) ----------
test('circles: an editor writes a paid kind only with their own bundle; free kinds and basic tasks need none; reading is never gated', async () => {
  const C = 'circles/c1/';
  await assertFails(as('F', FREE).doc(C + 'chores/x1').set(stamp('F', { owner: null, name: 'Bins' })));           // Home, writer has none
  await assertFails(as('F', FREE).doc(C + 'notes/x1').set(stamp('F', { owner: null })));
  await assertSucceeds(as('Y', { ent: { h: FAR } }).doc(C + 'chores/x1').set(stamp('Y', { owner: null, name: 'Bins' })));
  await assertFails(as('F', FREE).doc(C + 'chores/x1').update(upd('F', { name: 'Bins out' })));
  await assertSucceeds(as('F', FREE).doc(C + 'events/e1').set(stamp('F', { owner: null, title: 'Dinner' })));      // Calendar is free
  await assertSucceeds(as('F', FREE).doc(C + 'tasks/t1').set(stamp('F', { owner: null, title: 'x', repeat: null })));
  await assertFails(as('F', FREE).doc(C + 'tasks/t2').set(stamp('F', { owner: null, title: 'x', repeat: { freq: 'daily' } })));
  await assertSucceeds(as('Y', DAY).doc(C + 'tasks/t2').set(stamp('Y', { owner: null, title: 'x', repeat: { freq: 'daily' } })));
  await assertSucceeds(as('F', FREE).doc(C + 'chores/x1').get());
});
