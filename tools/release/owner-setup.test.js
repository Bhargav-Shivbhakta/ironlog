'use strict';
// owner-setup-core on the functions' in-memory database (functions/test/support): the records the real household and billing
// modules write, every step only once, and the refusals. Made-up uids only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx } = require('../../functions/test/support/ctx');
const { SHAREABLE } = require('../../functions/config/sharing');
const core = require('./owner-setup-core');

const UNTIL = Date.UTC(2099, 11, 31);
const O = { owner: 'uidA', partner: 'uidB', untilMs: UNTIL, people: ['Jo'], verified: { owner: true, partner: true } };
const fresh = () => testCtx();

test('dry run reads only and lists every missing step; apply does them; a second run has nothing left', async () => {
  const ctx = fresh();
  const p = await core.plan(ctx, O);
  assert.deepEqual(p.steps.slice(0, 4).map((s) => s.do), ['userDoc', 'userDoc', 'createHousehold', 'joinHousehold']);
  assert.equal(p.steps.filter((s) => s.do === 'partnerEdit').length, 0, 'the setup never gives edit');
  assert.equal(ctx._.db.read('users/uidA'), undefined, 'plan wrote nothing');
  const r = await core.apply(ctx, O); assert.equal(r.ok, true, JSON.stringify(r.left));
  const ua = ctx._.db.read('users/uidA'), ub = ctx._.db.read('users/uidB');
  assert.ok(ua.householdId && ua.householdId === ub.householdId);
  const hid = ua.householdId;
  assert.ok(ctx._.db.read(`households/${hid}/members/uidA`) && ctx._.db.read(`households/${hid}/members/uidB`));
  for (const u of ['uidA', 'uidB']) {
    for (const k of SHAREABLE) assert.ok(ctx._.db.read(`users/${u}/shares/${k}`), u + ' share ' + k);
    // CEO 2026-12-22: the copied household starts view-only, like everyone else
    for (const k of SHAREABLE) assert.equal(ctx._.db.read(`users/${u}/shares/${k}`).level, 'view', u + ' ' + k);
    const e = ctx._.db.read(`entitlements/${u}`); assert.equal(e.grants.owner.h, UNTIL); assert.ok(e.effective.b > 0 && e.effective.d > 0 && e.effective.h > 0);
    assert.ok(ctx._.claims[u].ent.h > 0, 'claim published');
  }
  const h = ctx._.db.read(`households/${hid}`); assert.ok(h.ent.b > 0 && h.ent.d > 0 && h.ent.h > 0, 'household plan from the owner grant (shared records writable)');
  assert.equal(ctx._.db.paths(`households/${hid}/people/`).length, 1);
  const again = await core.plan(ctx, O);
  assert.deepEqual(again.steps.filter((s) => s.do !== 'householdSync'), [], 'nothing left');
  const r2 = await core.apply(ctx, O); assert.deepEqual(r2.done.filter((d) => !/householdSync/.test(d)), []);
  assert.equal(ctx._.db.paths(`households/${hid}/people/`).length, 1, 'people not added twice');
});

test('an existing household with the owner only: the partner joins it; nothing else is re-created', async () => {
  const ctx = fresh();
  await core.apply(ctx, { ...O, partner: 'uidC', people: [] });
  const hid = ctx._.db.read('users/uidA').householdId;
  // a second partner cannot join a full two-person household: the real module refuses and the script reports it
  await assert.rejects(core.apply(ctx, O), /household\.full|full/);
  assert.equal(ctx._.db.read('users/uidA').householdId, hid);
});

test('refusals: same account twice, two different households, partner-only household, unverified email', async () => {
  await assert.rejects(core.plan(fresh(), { ...O, partner: 'uidA' }), /two different/);
  const ctx = fresh(); await core.apply(ctx, { ...O, partner: 'uidC', people: [] }); await core.apply(ctx, { owner: 'uidB', partner: 'uidD', untilMs: UNTIL, verified: O.verified });
  await assert.rejects(core.plan(ctx, O), /DIFFERENT households/);
  const c2 = fresh(); await core.apply(c2, { owner: 'uidB', partner: 'uidD', untilMs: UNTIL, verified: O.verified });
  await assert.rejects(core.plan(c2, { ...O, partner: 'uidB', owner: 'uidX' }), /only the partner/);
  await assert.rejects(core.apply(fresh(), { ...O, verified: { owner: false, partner: true } }), /emailUnverified/);
});

test('the household plan follows the owner grant on every later sync (the daily sweep no longer resets it to zero)', async () => {
  const ctx = fresh(); await core.apply(ctx, O);
  const ent = require('../../functions/billing/entitlements'); const hid = ctx._.db.read('users/uidA').householdId;
  await ent.syncHousehold(ctx, 'uidB'); await ent.syncHousehold(ctx, 'uidA');
  assert.ok(ctx._.db.read(`households/${hid}`).ent.h > 0);
  await ent.sweep(ctx, {}); assert.ok(ctx._.db.read(`households/${hid}`).ent.b > 0);
});

test('the plan claim keeps the account\'s other claims (setCustomUserClaims replaces all; review L2)', async () => {
  const ctx = fresh(); ctx.auth.claims = async (uid) => (uid === 'uidA' ? { admin: true, ent: { b: 1 }, ev: 0 } : {});
  await core.apply(ctx, O);
  assert.equal(ctx._.claims.uidA.admin, true); assert.ok(ctx._.claims.uidA.ent.h > 1, 'billing claim is new, not the old one');
  assert.equal(ctx._.claims.uidB.admin, undefined);
});

test('running the setup again never changes a share a person has set themselves (edit stays edit, none stays none)', async () => {
  const ctx = fresh(); await core.apply(ctx, O);
  for (const [k, level] of [[SHAREABLE[0], 'edit'], [SHAREABLE[1], 'none']]) await ctx.db.doc(`users/uidA/shares/${k}`).set({ level }, { merge: true });
  await core.apply(ctx, O);
  assert.equal(ctx._.db.read(`users/uidA/shares/${SHAREABLE[0]}`).level, 'edit'); assert.equal(ctx._.db.read(`users/uidA/shares/${SHAREABLE[1]}`).level, 'none');
});
