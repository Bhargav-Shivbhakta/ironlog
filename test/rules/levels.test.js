// One level per app, view only or full edit (CEO 2026-12-22): allow and deny for BOTH levels in EVERY app, including every household-shared kind.
// Owner A started the household; B joined. A second household (h2) checks what happens once the starter has left.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, stamp, upd, partnerWrite, H, TS, getEnv } = require('./helpers');

useRules('demo-hub-levels', async (db, by) => {
  await db.doc(H).set({ createdBy: 'A' }, { merge: true });
});
const admin = (fn) => getEnv().withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));
const by = (u) => ({ createdBy: u, createdAt: new Date(), updatedBy: u, updatedAt: new Date() });
const level = (uid, kinds, lvl) => admin(async (db) => { for (const k of kinds) await db.doc(`users/${uid}/shares/${k}`).set({ owner: uid, level: lvl, ...by(uid) }); });
// share doc -> the household kinds it governs (data/sharing-levels.js householdShareKey)
const HOUSE = { grocery: ['products', 'pantry', 'pantryMoves', 'shopWeeks', 'shopLines'], chores: ['chores', 'choreLog'], tasks: ['tasks'], taskLists: ['taskLists'], lists: ['lists'], listItems: ['listItems'],
  events: ['events', 'occasions', 'occasionCategories'], recipes: ['foods', 'recipes'], transactions: ['transactions'], budgetCategories: ['budgetCategories'], bills: ['bills'], recurring: ['recurring'],
  debts: ['debts'], accounts: ['accounts'], investments: ['investments'], incomeSources: ['incomeSources'], taxReturns: ['taxReturns'] };
const SETTINGS = { grocery: 'grocery', chores: 'chores', budget: 'transactions', notesHousehold: 'lists' };       // household settings record -> share doc

test('every personal app: view = the partner reads and cannot add, change or delete; edit = can', async () => {
  const { APP_KINDS, HOUSEHOLD_APPS } = await import('../../data/sharing-choice.js');
  for (const [app, kinds] of Object.entries(APP_KINDS).filter(([a]) => !HOUSEHOLD_APPS[a])) for (const kind of kinds) {
    const path = `users/A/${kind}/lv1`, pledge = kind === 'pledgeShares', patch = pledge ? { reply: 'yes', replyBy: 'B' } : { note: 'x' };
    await admin((db) => db.doc(path).set({ owner: 'A', ...(pledge ? { active: true, supporter: { uid: 'B' } } : {}), ...by('A') }));
    await level('A', [kind], 'view');
    await assertSucceeds(as('B').doc(path).get());
    if (!pledge) await assertFails(partnerWrite('B', 'A', kind, 'lv1', 'update', patch));      // the named supporter answers at view (security.test.js)
    await assertFails(partnerWrite('B', 'A', kind, 'lv1', 'softDelete', { deleted: true }));
    await assertFails(partnerWrite('B', 'A', kind, 'lv2', 'create', {}));
    await assertFails(as('B').doc(path).delete());
    await level('A', [kind], 'edit');
    await assertSucceeds(partnerWrite('B', 'A', kind, 'lv1', 'update', patch));
    if (kind !== 'pledgeShares') await assertSucceeds(partnerWrite('B', 'A', kind, 'lv3', 'create', {}));      // a pledge is only ever its owner's to start
    assert.ok(app);
  }
});

for (const [app, kinds] of Object.entries(HOUSE)) {
  test(`${app} (household): view = the one who joined reads and cannot add, tick or delete; edit = can; the starter always can`, async () => {
    for (const lvl of [null, 'view', 'none', 'edit']) {          // null: no share doc yet
      if (lvl) await level('A', [app], lvl);
      for (const kind of kinds) {
        const p = `${H}/${kind}/lv-${lvl}`;
        await assertSucceeds(as('A').doc(p).set(stamp('A', { owner: null })));                  // the starter, at any level
        await assertSucceeds(as('B').doc(p).get());
        const check = lvl === 'edit' ? assertSucceeds : assertFails;           // one at a time: each call starts when it is checked
        await check(as('B').doc(p + 'b').set(stamp('B', { owner: null })));
        await check(as('B').doc(p).update(upd('B', { done: true })));
        await check(as('B').doc(p).delete());
      }
    }
  });
}
for (const [id, key] of Object.entries(SETTINGS)) {
  test(`household settings/${id} follows the ${key} level`, async () => {
    const p = `${H}/settings/${id}`;
    await assertSucceeds(as('A').doc(p).set(stamp('A', { owner: null })));
    await assertFails(as('B').doc(p).update(upd('B', { x: 1 })));
    await level('A', [key], 'edit');
    await assertSucceeds(as('B').doc(p).update(upd('B', { x: 1 })));
  });
}
test('the file\'s table is the code\'s: every household kind has the share doc the screens use', async () => {
  const { householdShareKey } = await import('../../data/sharing-levels.js');
  for (const [key, kinds] of Object.entries(HOUSE)) for (const kind of kinds) assert.equal(householdShareKey(kind, 'x'), key, kind);
  for (const [id, key] of Object.entries(SETTINGS)) assert.equal(householdShareKey('settings', id), key, id);
  assert.equal(householdShareKey('settings', 'colour-A'), '');
});

test('the level of one household app opens nothing of the other; B\'s own level does not change what B may do', async () => {
  await level('A', ['grocery'], 'edit'); await level('B', ['grocery', 'chores'], 'edit');
  await assertSucceeds(as('B').doc(`${H}/shopLines/g1`).set(stamp('B', { owner: null })));
  await assertFails(as('B').doc(`${H}/choreLog/c1`).set(stamp('B', { owner: null })));
});

test('helper ticks: confirming is a change to Chores', async () => {
  await admin((db) => db.doc('helperTicks/t1').set({ hid: 'h1', state: 'pending' }));
  const confirm = () => as('B').doc('helperTicks/t1').update({ state: 'confirmed', decidedBy: 'B', decidedAt: TS() });
  await assertFails(confirm());
  await level('A', ['chores'], 'edit');
  await assertSucceeds(confirm());
});

test('the household share docs: each person writes their own; the partner only reads', async () => {
  for (const app of ['grocery', 'chores']) {
    await assertSucceeds(as('A').doc(`users/A/shares/${app}`).set(stamp('A', { owner: 'A', level: 'view', all: 'view' })));
    await assertSucceeds(as('A').doc(`users/A/shares/${app}`).update(upd('A', { level: 'edit' })));
    await assertSucceeds(as('B').doc(`users/A/shares/${app}`).get());
    await assertFails(as('B').doc(`users/A/shares/${app}`).update(upd('B', { level: 'edit' })));
    await assertFails(as('X').doc(`users/A/shares/${app}`).get());
  }
  await assertFails(as('A').doc('users/A/shares/foods').set(stamp('A', { owner: 'A', level: 'edit' })));
});

test('the starter has left: whoever stayed may change the household lists', async () => {
  await admin((db) => db.doc(`${H}/members/A`).delete());
  await assertSucceeds(as('B').doc(`${H}/shopLines/g2`).set(stamp('B', { owner: null })));
});

test('a task given to the one who joined: they tick it with view only, unless the starter switched that off; nothing else opens', async () => {
  const seed = (id, more = {}) => admin((db) => db.doc(`${H}/tasks/${id}`).set({ owner: null, title: 'Bins', done: false, assignees: ['B'], ...by('A'), ...more }));
  const t = as('B').doc(`${H}/tasks/g1`), tick = () => t.update(upd('B', { done: true, completedOn: '2026-12-22', doneBy: 'B' }));
  await seed('g1'); await seed('g2', { assignees: ['A'] });
  await assertSucceeds(tick());
  await assertSucceeds(t.update(upd('B', { done: false, completedOn: null, doneBy: null })));
  await assertFails(t.update(upd('B', { title: 'x' })));
  await assertFails(t.update(upd('B', { deleted: true })));
  await assertFails(as('B').doc(`${H}/tasks/g2`).update(upd('B', { done: true })));
  const next = (id, more = {}) => as('B').doc(`${H}/tasks/${id}`).set(stamp('B', { owner: null, title: 'Bins', done: false, assignees: ['B'], spawnedFrom: 'g1', ...more }));
  await assertFails(next('g3', { title: 'Something else' }));
  await assertFails(next('g3', { assignees: ['B', 'A'] }));
  await assertSucceeds(next('g4'));
  await assertSucceeds(as('B').doc(`${H}/tasks/g4`).update(upd('B', { deleted: true })));       // taking the tick back
  await admin((db) => db.doc('users/A/shares/tasks').set({ owner: 'A', level: 'view', assigneeTick: false, ...by('A') }));
  await assertFails(tick());
  await assertFails(next('g5'));
});
