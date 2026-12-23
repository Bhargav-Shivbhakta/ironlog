'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, req, grant } = require('./support/ctx');
const { requestExport, runExport } = require('../data-rights/export');
const D = require('../data-rights/deletion');
const { reportItem, blockUser, unblockUser, isBlocked } = require('../data-rights/safety');
const { purge } = require('../data-rights/purge');

const DAY = 86400000;
function store() { const put = {}; const del = []; return { put, del, s: { put: async (p, b) => { put[p] = b; }, signedUrl: async (p, ttl) => `https://signed.example/${p}?ttl=${ttl}`, deletePrefix: async (p) => { del.push(p); }, list: async (p) => [`${p}pic1.jpg`] } }; }
function seedPerson(c, uid) {
  const db = c._.db;
  db.seed(`users/${uid}`, { householdId: 'h1', name: 'Test A' });
  db.seed(`users/${uid}/meals/m1`, { name: 'Oats' }); db.seed(`users/${uid}/meals/m1/notes/n1`, { t: 'x' });
  db.seed(`users/${uid}/pushSubscriptions/p1`, { token: 'SECRET-DEVICE-TOKEN' });
  db.seed(`users/${uid}/account/byok`, { status: 'on' });
  db.seed(`userSecrets/${uid}`, { k: 'enc' }); db.seed(`limits/${uid}`, { n: 1 }); db.seed(`blocks/${uid}`, { list: {} });
  db.seed(`bankItems/bi1`, { uid, enc: 'x' }); db.seed(`bankItems/bi2`, { uid: 'other' });
  db.seed(`healthTokens/t1`, { uid }); db.seed(`billingLinks/paddle_s1`, { uid }); db.seed(`jobs/j1`, { uid });
  db.seed(`entitlements/${uid}`, { subs: { paddle_s1: { provider: 'paddle', status: 'active' } }, grants: {}, effective: { b: 9e9, d: 9e9, h: 9e9 } });
}

test('export: queued, walks the tree, signed 7-day link, mail by uid only, no device tokens', async () => {
  const st = store(); const c = testCtx({ storage: st.s }); seedPerson(c, 'ua');
  const r = await requestExport(c, req('ua')); assert.equal(r.status, 'queued'); assert.equal(c._.enq.length, 1);
  const out = await runExport(c, { jobId: r.jobId }); assert.equal(out.done, true);
  const file = JSON.parse(Object.values(st.put)[0]);
  assert.ok(file.documents['users/ua/meals/m1'] && file.documents['users/ua/meals/m1/notes/n1']);
  assert.ok(!JSON.stringify(file).includes('SECRET-DEVICE-TOKEN'));
  assert.deepEqual(file.images, ['users/ua/pic1.jpg']);
  assert.match(c._.mails[0].url, /ttl=604800/); assert.equal(c._.mails[0].uid, 'ua'); assert.ok(!('to' in c._.mails[0]));
  assert.equal(c._.db.read('users/ua/account/export').status, 'ready'); assert.match(c._.db.read('users/ua/account/export').url, /ttl=604800/);
  assert.deepEqual(await runExport(c, { jobId: r.jobId }), { skipped: true });      // a repeat does nothing
});
test('export: 2 per week, needs sign-in and app check, deferred at degrade step 3', async () => {
  const st = store(); const c = testCtx({ storage: st.s }); seedPerson(c, 'ua');
  await requestExport(c, req('ua')); await requestExport(c, req('ua'));
  await assert.rejects(requestExport(c, req('ua')), (e) => e.code === 'rate.limited');
  await assert.rejects(requestExport(c, req('ub', {}, { noApp: true })), (e) => e.code === 'appcheck.required');
  const c2 = testCtx({ storage: st.s, flags: { degradeStep: 3 } }); seedPerson(c2, 'ua');
  const r = await requestExport(c2, req('ua')); assert.deepEqual(await runExport(c2, { jobId: r.jobId }), { deferred: true }); assert.equal(st.put.length, undefined);
});
test('deletion: 14-day wait, task named per run, subscription warning, cancel works', async () => {
  const c = testCtx(); seedPerson(c, 'ua');
  const r = await D.requestDeletion(c, req('ua')); assert.equal(r.runAt, c._.clock.t + 14 * DAY); assert.equal(r.activeSubscription, true);
  assert.equal(c._.enq[0].queue, 'data-rights'); assert.equal(c._.db.read('users/ua/account/deletion').status, 'pending');
  assert.deepEqual(await D.runDeletion(c, { uid: 'ua', runAt: r.runAt }), { skipped: true });   // too early
  assert.deepEqual(await D.cancelDeletion(c, req('ua')), { status: 'cancelled' });
  c._.clock.t += 15 * DAY; assert.deepEqual(await D.runDeletion(c, { uid: 'ua', runAt: r.runAt }), { skipped: true });   // cancelled
  assert.ok(c._.db.read('users/ua/meals/m1'));
  await assert.rejects(D.cancelDeletion(c, req('ua')), (e) => e.code === 'not.found');
});
test('deletion: nothing remains afterwards; other people untouched; auth user deleted last', async () => {
  const deleted = []; const st = store(); const c = testCtx({ storage: st.s, deleted }); seedPerson(c, 'ua');
  const db = c._.db; db.seed('users/ub', { householdId: 'h1' }); db.seed('users/ub/meals/m9', { name: 'Keep' });
  db.seed('households/h1', { ent: { b: 1 } }); db.seed('households/h1/members/ua', {}); db.seed('households/h1/members/ub', {});
  db.seed('entitlements/ub', { subs: {}, grants: { household: { b: 9e9, d: 9e9, h: 9e9, source: 'household' } }, effective: { b: 9e9, d: 9e9, h: 9e9 } });
  const r = await D.requestDeletion(c, req('ua')); c._.clock.t += 14 * DAY + 1;
  assert.deepEqual(await D.runDeletion(c, { uid: 'ua', runAt: r.runAt }), { done: true });
  const left = db.paths('').filter((p) => p.includes('ua') || p.includes('bi1') || p.startsWith('healthTokens') || p.startsWith('billingLinks') || p === 'jobs/j1');
  assert.deepEqual(left, ['deletions/ua']); assert.deepEqual(db.read('deletions/ua').status, 'done'); assert.ok(!('uid' in db.read('deletions/ua')));
  assert.ok(db.read('bankItems/bi2') && db.read('users/ub/meals/m9') && db.read('households/h1/members/ub'));
  assert.equal(db.read('households/h1/members/ua'), undefined);
  assert.equal(db.read('entitlements/ub').grants.household, undefined);      // the partner's plan from us ends
  assert.equal(c._.claims.ub.ent.b, 0 );
  assert.deepEqual(deleted, ['ua']); assert.ok(st.del.includes('users/ua/') && st.del.includes('exports/ua/'));
  assert.deepEqual(await D.runDeletion(c, { uid: 'ua', runAt: r.runAt }), { skipped: true });   // re-run is a no-op
});
test('deletion: last member removes the household; immediate needs a fresh login', async () => {
  const c = testCtx(); seedPerson(c, 'ua'); c._.db.seed('households/h1', {}); c._.db.seed('households/h1/members/ua', {});
  await assert.rejects(D.requestDeletion(c, req('ua', { immediate: true })), (e) => e.code === 'auth.recentLogin');
  const fresh = req('ua', { immediate: true }); fresh.auth.token.auth_time = Math.floor(c._.clock.t / 1000) - 60;
  const r = await D.requestDeletion(c, fresh); assert.equal(r.runAt, c._.clock.t);
  await D.runDeletion(c, { uid: 'ua', runAt: r.runAt }); assert.equal(c._.db.paths('households/').length, 0);
});
test('deletion: auth-trigger safety net erases without waiting', async () => {
  const c = testCtx(); seedPerson(c, 'ua'); await D.onUserDeleted(c, { uid: 'ua' });
  assert.deepEqual(c._.db.paths('users/ua'), []); assert.equal(c._.db.read('userSecrets/ua'), undefined);
});
test('report: validated, stored for support, rate limited, note never logged', async () => {
  const c = testCtx(); const r = await reportItem(c, req('ua', { kind: 'item', targetId: 'rec1', reason: 'abuse', note: 'private words here', itemKind: 'recipes' }));
  assert.equal(c._.db.read(`reports/${r.id}`).status, 'open');
  assert.ok(!JSON.stringify(c._.logs).includes('private words'));
  await assert.rejects(reportItem(c, req('ua', { kind: 'person', targetId: 'ua', reason: 'abuse' })), (e) => e.code === 'input.invalid');
  await assert.rejects(reportItem(c, req('ua', { kind: 'item', targetId: 'a/b', reason: 'abuse' })), (e) => e.code === 'input.invalid');
  await assert.rejects(reportItem(c, req('ua', { kind: 'item', targetId: 'x', reason: 'nope' })), (e) => e.code === 'input.invalid');
  for (let i = 0; i < 6; i++) await reportItem(c, req('ua', { kind: 'item', targetId: 'x', reason: 'spam' }));
  await assert.rejects(reportItem(c, req('ua', { kind: 'item', targetId: 'x', reason: 'spam' })), (e) => e.code === 'rate.limited');
});
test('block: add, check both ways, unblock, not yourself', async () => {
  const c = testCtx(); await blockUser(c, req('ua', { targetUid: 'ub' }));
  assert.equal(await isBlocked(c, 'ua', 'ub'), true); assert.equal(await isBlocked(c, 'ub', 'ua'), true); assert.equal(await isBlocked(c, 'ua', 'uc'), false);
  assert.equal(c._.db.read('users/ua/account/blocks').count, 1);
  await assert.rejects(blockUser(c, req('ua', { targetUid: 'ua' })), (e) => e.code === 'input.invalid');
  await unblockUser(c, req('ua', { targetUid: 'ub' })); assert.equal(await isBlocked(c, 'ua', 'ub'), false);
});
test('purge: removes old soft-deleted records, old changes/inbox; keeps fresh and live ones', async () => {
  const c = testCtx(); const db = c._.db; const old = c._.clock.t - 31 * DAY; const fresh = c._.clock.t - 2 * DAY;
  const kind = require('../lib/catalog').lists.BODY[0];
  db.seed(`users/ua/${kind}/old`, { deleted: true, updatedAt: old }); db.seed(`users/ua/${kind}/new`, { deleted: true, updatedAt: fresh }); db.seed(`users/ua/${kind}/live`, { deleted: false, updatedAt: old });
  db.seed('users/ua/changes/c1', { at: old }); db.seed('users/ua/changes/c2', { at: fresh }); db.seed('users/ua/inbox/i1', { createdAt: old });
  const n = await purge(c);
  assert.deepEqual(db.paths('users/ua').sort(), [`users/ua/${kind}/live`, `users/ua/${kind}/new`, 'users/ua/changes/c2'].sort()); assert.ok(n.changes === 1 && n.inbox === 1 && n[kind] === 1);
});
test('export (launch audit B5): documents under a parent document with no fields are exported (listDocuments, not get)', async () => {
  const st = store(); const c = testCtx({ storage: st.s }); seedPerson(c, 'ua'); const db = c._.db;
  db.seed('users/ua/diet/days/items/d1', { kcal: 1 });                         // "diet/days" has no fields of its own (Firestore keeps no doc there)
  db.seed('users/ua/apps/hub/data/plan', { x: 1 }); db.seed('users/ua/profiles/p/workoutLogs/w1', { sets: 3 });   // the old Hub's nesting
  const r = await requestExport(c, req('ua')); await runExport(c, { jobId: r.jobId });
  const docs = JSON.parse(Object.values(st.put)[0]).documents;
  for (const p of ['users/ua/diet/days/items/d1', 'users/ua/apps/hub/data/plan', 'users/ua/profiles/p/workoutLogs/w1', 'users/ua/meals/m1/notes/n1']) assert.ok(docs[p], p);
  assert.ok(!('users/ua/diet/days' in docs) && !('users/ua/apps/hub' in docs), 'a parent with no fields is walked through, not written as an empty document');
});
test('export and file downloads (launch audit B6): a refused signing (IAM signBlob) fails with a clear error, never a silent broken link', async () => {
  const refused = Object.assign(new Error('Permission \'iam.serviceAccounts.signBlob\' denied on resource (or it may not exist).'), { code: 403 });
  const st = store(); st.s.signedUrl = async () => { throw refused; };
  const c = testCtx({ storage: st.s }); seedPerson(c, 'ua');
  const r = await requestExport(c, req('ua'));
  await assert.rejects(runExport(c, { jobId: r.jobId }), (e) => e.code === 'storage.signingRefused' && /serviceAccountTokenCreator/.test(e.message));
  assert.equal(c._.db.read('users/ua/account/export').status, 'failed', 'the app shows the export failed'); assert.equal(c._.db.read('users/ua/account/export').code, 'storage.signingRefused');
  assert.equal(c._.mails.length, 0, 'no mail with a missing link');
  assert.ok(c._.logs.some((l) => l[0] === 'E' && l[1] === 'storage.signingRefused'), 'logged as an error for the ops alert');
  const { signedUrl } = require('../lib/signing');
  const ctx2 = testCtx({ storage: st.s });
  await assert.rejects(signedUrl(ctx2, 'users/ua/files/a.txt', 60), (e) => e.code === 'storage.signingRefused');
  st.s.signedUrl = async () => { throw new Error('network down'); };
  await assert.rejects(signedUrl(ctx2, 'x', 60), (e) => e.message === 'network down', 'other errors pass through unchanged');
});
