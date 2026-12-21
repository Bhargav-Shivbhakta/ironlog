'use strict';
// Release review H2: the owner's new-app account IS the shared old Home Hub login, so account deletion (Delete now, the 14-day run, a
// console deletion through the auth trigger) must never erase users/{uid} while the old Hub's data is there. Made-up data only.
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, req } = require('./support/ctx');
const D = require('../data-rights/deletion');
const { LEGACY_TOP } = require('../config/legacy');

const DAY = 86400000;
function seed(c, uid, oldPath) {
  const db = c._.db; db.seed(`users/${uid}`, { householdId: '' }); db.seed(`users/${uid}/meals/m1`, { name: 'Oats' });
  if (oldPath) db.seed(`users/${uid}/${oldPath}`, { json: '{}' });
}
const all = (c, uid) => c._.db.paths(`users/${uid}`).sort();

test('Delete account is refused while the old Hub holds data under the login (a parent with only subcollections counts too)', async () => {
  const c = testCtx(); seed(c, 'ua', 'apps/hub/data/theme');                      // apps/hub itself is a "missing" document
  const before = all(c, 'ua');
  await assert.rejects(D.requestDeletion(c, req('ua')), (e) => e.code === 'deletion.oldHubInUse');
  const fresh = req('ua', { immediate: true }); fresh.auth.token.auth_time = Math.floor(c._.clock.t / 1000) - 60;
  await assert.rejects(D.requestDeletion(c, fresh), (e) => e.code === 'deletion.oldHubInUse', 'Delete now too');
  assert.deepEqual(all(c, 'ua'), before); assert.equal(c._.enq.length, 0, 'nothing scheduled'); assert.equal(c._.db.read('deletions/ua'), undefined);
});

test('every old top-level collection blocks it, at any depth', async () => {
  const deep = { apps: 'apps/nourish-diet-v2/data/state', profiles: 'profiles/alex/workoutLogs/2027-01-04:regular:mon', 'todo-shared': 'todo-shared/tasks', 'budget-shared': 'budget-shared/transactions' };
  for (const top of LEGACY_TOP) {
    const c = testCtx(); seed(c, 'ua', deep[top] || `${top}/Alex/data/x`);
    await assert.rejects(D.requestDeletion(c, req('ua')), (e) => e.code === 'deletion.oldHubInUse', top);
  }
});

test('a deletion already scheduled (before the guard) is kept back, not run: nothing is erased, the account stays', async () => {
  const deleted = []; const c = testCtx({ deleted }); seed(c, 'ua', 'profiles/alex');
  const runAt = c._.clock.t; c._.db.seed('deletions/ua', { status: 'pending', runAt, requestedAt: runAt });
  const before = all(c, 'ua');
  assert.deepEqual(await D.runDeletion(c, { uid: 'ua', runAt }), { blocked: true });
  assert.deepEqual(all(c, 'ua'), before); assert.deepEqual(deleted, []); assert.equal(c._.db.read('deletions/ua').status, 'blocked');
});

test('the console deletes the login (auth trigger): every document stays, the refusal is logged', async () => {
  const c = testCtx(); seed(c, 'ua', 'hub-profiles/Alex/data/water');
  const before = all(c, 'ua');
  assert.deepEqual(await D.onUserDeleted(c, { uid: 'ua' }), { blocked: true });
  assert.deepEqual(all(c, 'ua'), before);
  assert.ok(c._.logs.some((l) => l[0] === 'E' && l[1] === 'deletion.authTriggerKept'));
});

test('without old data, or after "Retire the old Hub" (config/flags.oldHubRetired), deletion works as before', async () => {
  const c = testCtx(); seed(c, 'ua', null);
  const r = await D.requestDeletion(c, req('ua')); c._.clock.t += 14 * DAY + 1;
  assert.deepEqual(await D.runDeletion(c, { uid: 'ua', runAt: r.runAt }), { done: true }); assert.deepEqual(all(c, 'ua'), []);
  const c2 = testCtx({ flags: { oldHubRetired: true } }); seed(c2, 'ub', 'apps/hub/data/theme');
  await D.onUserDeleted(c2, { uid: 'ub' }); assert.deepEqual(all(c2, 'ub'), []);
});

test('fails closed: if the check cannot read, it counts as "in use"', async () => {
  const c = testCtx(); seed(c, 'ua', null);
  const real = c.db.doc.bind(c.db); c.db.doc = (p) => { const r = real(p); if (p === 'users/ua') r.listCollections = async () => { throw new Error('unavailable'); }; return r; };
  assert.equal(await D.oldHubInUse(c, 'ua'), true);
});

test('N2: a deletion the guard blocked can be asked for again once the old Hub is retired, and then runs', async () => {
  const deleted = []; const c = testCtx({ deleted }); seed(c, 'ua', 'profiles/alex');
  const runAt = c._.clock.t; c._.db.seed('deletions/ua', { status: 'pending', runAt, requestedAt: runAt });
  assert.deepEqual(await D.runDeletion(c, { uid: 'ua', runAt }), { blocked: true });
  const c2 = testCtx({ db: c._.db, deleted, flags: { oldHubRetired: true } }); c2._.clock.t = c._.clock.t;
  const r = await D.requestDeletion(c2, req('ua')); assert.equal(c2._.db.read('deletions/ua').status, 'pending');
  c2._.clock.t += 14 * DAY + 1; assert.deepEqual(await D.runDeletion(c2, { uid: 'ua', runAt: r.runAt }), { done: true });
  assert.deepEqual(all(c2, 'ua'), []); assert.deepEqual(deleted, ['ua']);
});
