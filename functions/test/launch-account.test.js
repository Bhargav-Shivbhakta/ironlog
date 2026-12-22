'use strict';
// Launch platform (docs/LAUNCH-READINESS.md AC-1, AC-7, LG-5, LG-6, LG-13, LG-14): sign-up age and consents, AI consent, sign out
// everywhere, export and deletion for unverified accounts (fresh sign-in), and deletion cancelling the Paddle plan (against a stub).
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, req, grant, YEAR } = require('./support/ctx');
const A = require('../account/account');
const { requestExport, runExport } = require('../data-rights/export');
const D = require('../data-rights/deletion');
const P = require('../billing/paddle');
const { requireEntitled } = require('../lib/entitled');

const NOW = Date.UTC(2026, 11, 17, 12, 0, 0); const DAY = 86400000;
const code = async (p) => { try { await p; return 'ok'; } catch (e) { return e.code; } };
const ALL = { terms: true, privacy: true, notMedical: true, healthData: true };
// a request whose token says when the person signed in (auth_time) and whether the email is verified
const fresh = (uid, data = {}, { verified = false, signedInAgoMs = 60000 } = {}) => { const r = req(uid, data, { verified, iat: NOW - signedInAgoMs }); r.auth.token.auth_time = Math.floor((NOW - signedInAgoMs) / 1000); return r; };

test('age: whole years on the UTC date, impossible and future dates refused, bands match the AI door', () => {
  assert.equal(A.ageOn('2008-12-17', NOW), 18); assert.equal(A.ageOn('2008-12-18', NOW), 17); assert.equal(A.ageOn('2014-01-01', NOW), 12);
  for (const bad of ['2001-02-30', '2030-01-01', '17/12/2000', '', null, '1800-01-01']) assert.equal(A.ageOn(bad, NOW), null, String(bad));
  assert.deepEqual([17, 18, 29, 30, 44, 45, 59, 60, 99].map(A.bandOf), ['under18', '18-29', '18-29', '30-44', '30-44', '45-59', '45-59', '60+', '60+']);
});

test('completeSignup: 18+ only (under 13 never), every consent needed, age band and birth year only, consent record with version', async () => {
  const c = testCtx({ t: NOW });
  assert.equal(await code(A.completeSignup(c, req('kid', { birthDate: '2015-06-01', accept: ALL }, { verified: false }))), 'account.tooYoung');
  assert.equal(await code(A.completeSignup(c, req('teen', { birthDate: '2009-06-01', accept: ALL }, { verified: false }))), 'account.tooYoung');
  assert.equal(c._.db.read('users/kid'), undefined); assert.equal(c._.db.read('users/teen'), undefined);           // nothing stored about them
  assert.equal(await code(A.completeSignup(c, req('u1', { birthDate: '1990-03-04', accept: { ...ALL, healthData: false } }))), 'input.invalid');
  assert.equal(await code(A.completeSignup(c, req('u1', { birthDate: 'soon', accept: ALL }))), 'input.invalid');
  const r = await A.completeSignup(c, req('u1', { birthDate: '1990-03-04', accept: ALL }, { verified: false }));   // no verified email needed
  assert.equal(r.ageBand, '30-44');
  const u = c._.db.read('users/u1'); assert.equal(u.ageBand, '30-44'); assert.equal(u.birthYear, 1990); assert.ok(!JSON.stringify(u).includes('03-04'), 'no full date of birth');
  assert.ok(u.displayName && u.color, 'profile made the same way as the auth trigger');
  const k = c._.db.read('users/u1/account/consent'); for (const x of A.CONSENTS) assert.equal(k[x].version, A.LEGAL_VERSION);
  assert.equal(k.log.length, 4);
  // the band is set once: a later call (new terms) records consents but cannot change the age
  await A.completeSignup(c, req('u1', { birthDate: '2015-01-01', accept: ALL }));
  assert.equal(c._.db.read('users/u1').ageBand, '30-44'); assert.equal(c._.db.read('users/u1/account/consent').log.length, 8);
  // config/flags.minAge may move the gate, never below 13
  const c2 = testCtx({ t: NOW, flags: { minAge: 10 } });
  assert.equal(await code(A.completeSignup(c2, req('k2', { birthDate: '2014-06-01', accept: ALL }))), 'account.tooYoung');
  assert.equal((await A.completeSignup(c2, req('t2', { birthDate: '2011-06-01', accept: ALL }))).ageBand, 'under18');
});

test('the AI door reads the band completeSignup writes: an under-18 band is blocked from health tasks', async () => {
  const c = testCtx({ t: NOW, flags: { minAge: 13 } }); await A.completeSignup(c, req('t1', { birthDate: '2011-06-01', accept: ALL }));
  await A.setConsent(c, req('t1', { ai: true }));
  assert.equal(await code(require('../ai/door').run(c, req('t1', { task: 'diet.estimateFood', input: { text: 'an apple' } }))), 'blocked');
});

test('setConsent: AI on and off, logged, no verified email needed, input checked', async () => {
  const c = testCtx({ t: NOW });
  assert.equal(await code(A.setConsent(c, req('u1', { ai: 'yes' }))), 'input.invalid');
  assert.deepEqual(await A.setConsent(c, req('u1', { ai: true }, { verified: false })), { ai: true });
  assert.equal(c._.db.read('users/u1/account/consent').ai, true);
  await A.setConsent(c, req('u1', { ai: false })); const k = c._.db.read('users/u1/account/consent');
  assert.equal(k.ai, false); assert.deepEqual(k.log.map((x) => x.given), [true, false]);
});

test('revokeSessions: refresh tokens revoked, older ID tokens refused at once, rate limited, no verified email needed', async () => {
  const revoked = {}; const c = testCtx({ t: NOW, revoked }); const calls = [];
  c.auth.revoke = async (uid) => { calls.push(uid); revoked[uid] = c._.clock.t; };
  const r = await A.revokeSessions(c, req('u1', {}, { verified: false })); assert.equal(r.revokedAt, NOW); assert.deepEqual(calls, ['u1']);
  assert.equal(await code(requireEntitled(c, req('u1'), {})), 'auth.revoked', 'the token from before is refused');
  for (let i = 0; i < 5; i++) { revoked.u2 = 0; await A.revokeSessions(c, req('u2')); }
  delete revoked.u2; assert.equal(await code(A.revokeSessions(c, req('u2'))), 'rate.limited');
});

test('export: an unverified account exports with a fresh sign-in; the link is kept in the app, not mailed; an old sign-in is refused', async () => {
  const st = { put: {}, s: { put: async (p, b) => { st.put[p] = b; }, signedUrl: async (p) => `https://signed.example/${p}`, list: async () => [] } };
  const c = testCtx({ t: NOW, storage: st.s }); c._.db.seed('users/u1', { name: 'Test' }); c._.db.seed('users/u1/meals/m1', { name: 'Oats' });
  assert.equal(await code(requestExport(c, fresh('u1', {}, { signedInAgoMs: 11 * 60000 }))), 'auth.recentLogin');
  const r = await requestExport(c, fresh('u1')); await runExport(c, { jobId: r.jobId });
  assert.equal(c._.mails.length, 0, 'never mailed to an address nobody proved'); const e = c._.db.read('users/u1/account/export');
  assert.equal(e.status, 'ready'); assert.equal(e.mailed, false); assert.match(e.url, /signed\.example/);
  const r2 = await requestExport(c, req('u1')); await runExport(c, { jobId: r2.jobId }); assert.equal(c._.mails.length, 1, 'a verified account still gets the mail');
});

test('deletion: an unverified account can ask (fresh sign-in) and stop it; an old sign-in is refused', async () => {
  const c = testCtx({ t: NOW }); c._.db.seed('users/u1', { name: 'Test' });
  assert.equal(await code(D.requestDeletion(c, fresh('u1', {}, { signedInAgoMs: 30 * 60000 }))), 'auth.recentLogin');
  const r = await D.requestDeletion(c, fresh('u1')); assert.equal(r.status, 'pending'); assert.equal(r.webSubscription, false);
  assert.deepEqual(await D.cancelDeletion(c, req('u1', {}, { verified: false })), { status: 'cancelled' });
  const r2 = await D.requestDeletion(c, fresh('u1', { immediate: true })); assert.equal(r2.runAt, NOW, 'delete now: the fresh sign-in is the proof');
});

// --- Paddle stub: every call is recorded; answers scripted per URL ----------------------------------------------------------
function paddleStub(answers) {
  const seen = [];
  const http = async (url, init) => {
    seen.push({ url: String(url), method: init.method, auth: init.headers.authorization, body: init.body ? JSON.parse(init.body) : null });
    const a = answers(String(url), init) || { status: 500 };
    return { status: a.status, headers: { get: () => null }, text: async () => (a.json ? JSON.stringify(a.json) : '') };
  };
  return { http, seen };
}
const secrets = { PADDLE_API_KEY: 'pdl_test_MARK', PADDLE_ENV: 'sandbox' };
function seedPaid(c, uid, subs) {
  c._.db.seed(`users/${uid}`, { name: 'Test' }); c._.db.seed(`users/${uid}/meals/m1`, { name: 'Oats' });
  c._.db.seed(`entitlements/${uid}`, { subs, grants: {}, effective: { b: YEAR, d: YEAR, h: YEAR } });
}

test('deletion cancels the web (Paddle) plan through the API before erasing; ended or ending plans are left alone', async () => {
  const stub = paddleStub((url) => (url.endsWith('/cancel') ? { status: 200, json: { data: { status: 'canceled' } } } : null));
  const deleted = []; const c = testCtx({ t: NOW, secrets, http: stub.http, deleted });
  seedPaid(c, 'u1', { paddle_sub_1: { provider: 'paddle', linkId: 'sub_1', status: 'active', bundles: ['b', 'd', 'h'] }, paddle_sub_2: { provider: 'paddle', linkId: 'sub_2', status: 'canceled', bundles: ['b'] },
    paddle_sub_3: { provider: 'paddle', linkId: 'sub_3', status: 'expired' }, apple_x: { provider: 'apple', linkId: 'x', status: 'active' } });
  const r = await D.requestDeletion(c, req('u1')); assert.equal(r.webSubscription, true); assert.equal(r.storeSubscription, true);
  c._.clock.t = r.runAt + 1; assert.deepEqual(await D.runDeletion(c, { uid: 'u1', runAt: r.runAt }), { done: true });
  assert.deepEqual(stub.seen.map((x) => [x.method, x.url]), [['POST', 'https://sandbox-api.paddle.com/subscriptions/sub_1/cancel']]);
  assert.deepEqual(stub.seen[0].body, { effective_from: 'immediately' }); assert.equal(stub.seen[0].auth, 'Bearer pdl_test_MARK');
  assert.equal(c._.db.read('users/u1/meals/m1'), undefined); assert.deepEqual(deleted, ['u1']);
  assert.ok(!JSON.stringify(c._.logs).includes('MARK'), 'the key is never logged');
});

test('Paddle down: nothing is erased, the run fails so the queue retries, and a later run cancels and erases', async () => {
  let up = false;
  const stub = paddleStub((url, init) => (!up ? { status: 503 } : url.endsWith('/cancel') ? { status: 200, json: { data: {} } } : null));
  const deleted = []; const c = testCtx({ t: NOW, secrets, http: stub.http, deleted });
  seedPaid(c, 'u1', { paddle_sub_1: { provider: 'paddle', linkId: 'sub_1', status: 'past_due', bundles: ['h'] } });
  const r = await D.requestDeletion(c, req('u1')); c._.clock.t = r.runAt + 1;
  assert.equal(await code(D.runDeletion(c, { uid: 'u1', runAt: r.runAt })), 'billing.providerDown');
  assert.ok(c._.db.read('users/u1/meals/m1'), 'data kept'); assert.deepEqual(deleted, []);
  assert.equal(c._.db.read(`deletions/u1`).status, 'pending'); assert.ok(c._.db.read('deletions/u1').cancelFailedAt);
  up = true; assert.deepEqual(await D.runDeletion(c, { uid: 'u1', runAt: r.runAt }), { done: true }); assert.deepEqual(deleted, ['u1']);
});

test('Paddle: a plan already gone (404) or already canceled on Paddle counts as done; no key with a live plan refuses', async () => {
  const stub = paddleStub((url) => (url.endsWith('/sub_a/cancel') ? { status: 404 } : url.endsWith('/sub_b/cancel') ? { status: 400, json: { error: { code: 'x' } } } : url.endsWith('/subscriptions/sub_b') ? { status: 200, json: { data: { id: 'sub_b', status: 'canceled' } } } : null));
  const c = testCtx({ t: NOW, secrets, http: stub.http });
  seedPaid(c, 'u1', { paddle_sub_a: { provider: 'paddle', linkId: 'sub_a', status: 'active' }, paddle_sub_b: { provider: 'paddle', linkId: 'sub_b', status: 'trialing' } });
  assert.deepEqual(await P.cancelForDeletion(c, 'u1'), { cancelled: 2 });
  const c2 = testCtx({ t: NOW }); seedPaid(c2, 'u2', { paddle_s: { provider: 'paddle', linkId: 's', status: 'active' } });
  assert.equal(await code(P.cancelForDeletion(c2, 'u2')), 'billing.off');
  const c3 = testCtx({ t: NOW }); seedPaid(c3, 'u3', {}); assert.deepEqual(await P.cancelForDeletion(c3, 'u3'), { cancelled: 0 }, 'no plan, no call, no key needed');
});

test('billing never waits on a verified email (buy, cancel portal, restore); the free trial still does', async () => {
  const c = testCtx({ t: NOW }); grant(c._.db, 'u1', { b: 0, d: 0, h: 0 });
  assert.equal((await requireEntitled(c, req('u1', {}, { verified: false }), { allowFree: true, verified: false })).verified, false);
  assert.equal(await code(requireEntitled(c, req('u1', {}, { verified: false }), { allowFree: true })), 'auth.emailUnverified');
  const src = require('node:fs').readFileSync(require.resolve('../index.js'), 'utf8');
  for (const n of ['billingId', 'billingPortal', 'appleRefresh', 'googleRefresh']) assert.match(src, new RegExp(`exports\\.${n} = withUid\\('billing', '${n}', \\{[^}]*verified: false`), n);
  assert.doesNotMatch(src, /exports\.startTrial = withUid\('billing', 'startTrial', \{[^}]*verified: false/);
});

test('leaving, removing, stopping links, reporting and blocking work for an unverified account', async () => {
  const c = testCtx({ t: NOW });
  const S = require('../data-rights/safety');
  assert.notEqual(await code(S.reportItem(c, req('u1', { kind: 'item', targetId: 'x', reason: 'spam' }, { verified: false }))), 'auth.emailUnverified');
  assert.notEqual(await code(S.blockUser(c, req('u1', { targetUid: 'u2' }, { verified: false }))), 'auth.emailUnverified');
  assert.notEqual(await code(require('../sharing/household').leaveHousehold(c, req('u1', {}, { verified: false }))), 'auth.emailUnverified');
  assert.notEqual(await code(require('../skin/share').revoke(c, req('u1', { id: 'abc' }, { verified: false }))), 'auth.emailUnverified');
  assert.notEqual(await code(require('../chores/helper').revoke(c, req('u1', { id: 'abcdefgh' }, { verified: false }))), 'auth.emailUnverified');
  // and the features that cost money or reach other people still need it
  assert.equal(await code(require('../sharing/household').createInvite(c, req('u1', {}, { verified: false }))), 'auth.emailUnverified');
  assert.equal(await code(require('../ai/door').run(c, req('u1', { task: 'diet.estimateFood', input: { text: 'x' } }, { verified: false }))), 'auth.emailUnverified');
});

test('old-Hub allowlist (config/legacyHub): only accounts that already hold old data are listed; dry run writes nothing; nobody is dropped', async () => {
  const L = require('../lib/legacy-owners'); const c = testCtx({ t: NOW, flags: { oldHubRetired: true } });
  c._.db.seed('users/old1', { name: 'x' }); c._.db.seed('users/old1/apps/hub/data/theme', { json: '{}' });
  c._.db.seed('users/old2', { name: 'y' }); c._.db.seed('users/old2/profiles/alex/workoutLogs/d1', { x: 1 });
  c._.db.seed('users/new1', { name: 'z' }); c._.db.seed('users/new1/meals/m1', { name: 'Oats' });
  const p = await L.plan(c); assert.deepEqual(p.add.sort(), ['old1', 'old2']); assert.equal(c._.db.read(L.PATH), undefined, 'dry run');
  await L.apply(c); assert.deepEqual(c._.db.read(L.PATH).owners, { old1: true, old2: true });
  c._.db.seed(L.PATH, { owners: { old1: true, keptByHand: true } }); await L.apply(c);
  assert.deepEqual(c._.db.read(L.PATH).owners, { old1: true, keptByHand: true, old2: true });
  const c2 = testCtx({ t: NOW }); c2._.db.seed('users/new1', { name: 'z' }); await L.apply(c2); assert.deepEqual(c2._.db.read(L.PATH).owners, {}, 'the doc exists, empty');
});
