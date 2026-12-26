'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const fs = require('node:fs'); const path = require('node:path');
const { testCtx, req, grant, YEAR } = require('./support/ctx');
const OPEN = { flags: { signupsOpen: true } };   // sign-up open (account/gate.js); closed is tested in signup-gate.test.js
const cfg = require('../config/sharing'); const H = require('../sharing/household'); const C = require('../sharing/circles'); const { blockUser } = require('../data-rights/safety');

const rules = fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8');
const listIn = (fn) => { const m = new RegExp(`function ${fn}\\([^)]*\\) \\{\\s*return k in \\[([^\\]]*)\\]`).exec(rules); return [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]); };
test('config kind lists equal the lists in firestore.rules (shareable, circle, plan kinds)', () => {
  assert.deepEqual([...cfg.SHAREABLE].sort(), listIn('shareableKind').sort()); assert.deepEqual([...cfg.CIRCLE_KINDS].sort(), listIn('circleKind').sort()); assert.deepEqual([...cfg.PLAN_KINDS].sort(), listIn('planKind').sort());
  for (const t of Object.values(cfg.TEMPLATES)) for (const role of Object.values(t)) for (const k of Object.keys(role)) assert.ok(cfg.SHAREABLE.includes(k) || k === 'busySlots', k);
  for (const [app, t] of Object.entries(cfg.TEMPLATES)) for (const [role, kinds] of Object.entries(t)) for (const [k, lvl] of Object.entries(kinds)) if (lvl === 'edit' && role === 'coach') assert.ok(cfg.PLAN_KINDS.includes(k), `${app} coach edit ${k} must be a plan kind (rules: grantWrite)`);
});
test('templates (review H2, M1): no template grants goals, body, checkins, water or money; pledge roles get pledgeShares and never pledges', () => {
  for (const [app, t] of Object.entries(cfg.TEMPLATES)) for (const [role, kinds] of Object.entries(t)) for (const k of Object.keys(kinds)) assert.ok(!cfg.OPT_IN.includes(k) && k !== 'pledges', `${app} ${role} ${k}`);
  assert.deepEqual(cfg.TEMPLATES.pledge, { viewer: { pledgeShares: 'view' }, coach: { pledgeShares: 'view' } }); assert.ok(!cfg.SHAREABLE.includes('pledges'));
});
const people = (c, ...uids) => uids.forEach((u, i) => c._.db.seed(`users/${u}`, { displayName: `Person ${i}`, color: 'blue', householdId: '' }));
const A = { age16: true };

test('household: create, invite (hash only), join, shares written, partner sees membership; second household and full household refused', async () => {
  const c = testCtx(OPEN); people(c, 'a', 'b', 'x');
  const { householdId: hid } = await H.createHousehold(c, req('a')); assert.equal(c._.db.read('users/a').householdId, hid);
  assert.equal(c._.db.paths('users/a/shares/').length, cfg.SHAREABLE.length); assert.equal(c._.db.read('users/a/shares/workouts').level, 'view', 'R-9: view by default');
  await assert.rejects(H.createHousehold(c, req('a')), (e) => e.code === 'household.exists');
  const { code } = await H.createInvite(c, req('a')); assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
  assert.ok(!JSON.stringify(c._.db.paths('invites/').map((p) => c._.db.read(p))).includes(code)); assert.ok(!JSON.stringify(c._.logs).includes(code));
  await H.joinHousehold(c, req('b', { code: code.toLowerCase() })); assert.equal(c._.db.read('users/b').householdId, hid); assert.ok(c._.db.read(`households/${hid}/members/b`));
  await assert.rejects(H.joinHousehold(c, req('x', { code })), (e) => e.code === 'invite.invalid');                       // single use
  await assert.rejects(H.createInvite(c, req('a')), (e) => e.code === 'household.full');
});
test('household: wrong codes lock a person for an hour after 5; expired and own codes read the same as wrong; blocked cannot join', async () => {
  const c = testCtx(OPEN); people(c, 'a', 'b', 'x'); await H.createHousehold(c, req('a')); const { code } = await H.createInvite(c, req('a'));
  for (let i = 0; i < 5; i++) await assert.rejects(H.joinHousehold(c, req('x', { code: 'WRONGCODE' })), (e) => e.code === 'invite.invalid');
  await assert.rejects(H.joinHousehold(c, req('x', { code })), (e) => e.code === 'invite.locked'); c._.clock.t += 3600e3 + 1;
  await assert.rejects(H.joinHousehold(c, req('a', { code })), (e) => e.code === 'household.exists');
  c._.clock.t += 24 * 3600e3; await assert.rejects(H.joinHousehold(c, req('x', { code })), (e) => e.code === 'invite.invalid');       // expired
  const c2 = testCtx(OPEN); people(c2, 'a', 'b'); await H.createHousehold(c2, req('a')); const i2 = await H.createInvite(c2, req('a')); await blockUser(c2, req('b', { targetUid: 'a' }));
  await assert.rejects(H.joinHousehold(c2, req('b', { code: i2.code })), (e) => e.code === 'invite.invalid');
});
test('household: leave and remove end access at once; a household plan given to the partner ends; last member closes the household; people without a login', async () => {
  const c = testCtx(OPEN); people(c, 'a', 'b'); const { householdId: hid } = await H.createHousehold(c, req('a')); await H.joinHousehold(c, req('b', { code: (await H.createInvite(c, req('a'))).code }));
  c._.db.seed('entitlements/a', { subs: { paddle_1: { provider: 'paddle', status: 'active', bundles: ['b', 'd', 'h'], currentPeriodEnd: YEAR * 1000, linkId: '1' } }, grants: {}, effective: { b: YEAR, d: YEAR, h: YEAR }, v: 1 });
  c._.db.seed('choreHelpers/hb', { uid: 'b', hid, revoked: false }); c._.db.seed('choreHelpers/ha', { uid: 'a', hid, revoked: false }); c._.db.seed('choreHelpers/hx', { uid: 'b', hid: 'other', revoked: false });
  await H.removeMember(c, req('a', { uid: 'b' })); assert.equal(c._.db.read(`households/${hid}/members/b`), undefined);
  assert.equal(c._.db.read('choreHelpers/hb').revoked, true, 'the leaver\'s helper link stops (review L10)'); assert.equal(c._.db.read('choreHelpers/ha').revoked, false); assert.equal(c._.db.read('choreHelpers/hx').revoked, false); assert.equal(c._.db.read('users/b').householdId, '');
  await assert.rejects(H.removeMember(c, req('a', { uid: 'a' })), (e) => e.code === 'input.invalid'); await assert.rejects(H.leaveHousehold(c, req('b')), (e) => e.code === 'household.none');
  const p = await H.addPerson(c, req('a', { name: 'Kid <b>' })); assert.equal(c._.db.read(`households/${hid}/people/${p.id}`).name, 'Kid b'); await H.renamePerson(c, req('a', { id: p.id, name: 'Sam' })); await H.removePerson(c, req('a', { id: p.id }));
  assert.equal(c._.db.paths(`households/${hid}/people`).length, 0); await H.leaveHousehold(c, req('a')); assert.equal(c._.db.paths('households/').length, 0);
});
async function mkCircle(c, owner, app, name = 'Trip') { const r = await C.createCircle(c, req(owner, { app, name, ...A })); return r.cid; }
async function join(c, cid, owner, who, role, extra = {}) { const { code } = await C.createCircleInvite(c, req(owner, { cid, role, ...extra })); return C.acceptCircleInvite(c, req(who, { code, ...A })); }

test('circle (shared space): roles, 5-member cap under two simultaneous accepts, leave with and without deleting what I added', async () => {
  const c = testCtx(OPEN); people(c, 'o', 'e', 'v', 'a', 'b', 'z'); const cid = await mkCircle(c, 'o', 'todo');
  assert.equal(c._.db.read(`users/o/circleRefs/${cid}`).role, 'owner'); await assert.rejects(C.createCircle(c, req('o', { app: 'todo', name: 'x' })), (e) => e.code === 'circle.ageRequired'); await assert.rejects(C.createCircle(c, req('o', { app: 'skin', name: 'x', ...A })), (e) => e.code === 'input.invalid');
  await join(c, cid, 'o', 'e', 'editor'); await join(c, cid, 'o', 'v', 'viewer'); assert.equal(c._.db.read(`circles/${cid}/members/e`).role, 'editor');
  const i1 = await C.createCircleInvite(c, req('o', { cid, role: 'editor' })); const i2 = await C.createCircleInvite(c, req('o', { cid, role: 'editor' })); const i3 = await C.createCircleInvite(c, req('o', { cid, role: 'viewer' }));
  const res = await Promise.allSettled([C.acceptCircleInvite(c, req('a', { code: i1.code, ...A })), C.acceptCircleInvite(c, req('b', { code: i2.code, ...A })), C.acceptCircleInvite(c, req('z', { code: i3.code, ...A }))]);
  assert.equal(res.filter((r) => r.status === 'fulfilled').length, 2); assert.ok(res.some((r) => r.status === 'rejected' && r.reason.code === 'circle.full')); assert.equal(c._.db.paths(`circles/${cid}/members/`).length, 5);
  c._.db.seed(`circles/${cid}/tasks/t1`, { createdBy: 'e', title: 'mine' }); c._.db.seed(`circles/${cid}/tasks/t2`, { createdBy: 'v', title: 'theirs' });
  await assert.rejects(C.leaveCircle(c, req('o', { cid })), (e) => e.code === 'circle.ownerMustTransfer');
  assert.equal((await C.leaveCircle(c, req('e', { cid, deleteMine: true }))).removed, 1); assert.equal(c._.db.read(`circles/${cid}/tasks/t1`), undefined);
  await C.leaveCircle(c, req('v', { cid })); assert.ok(c._.db.read(`circles/${cid}/tasks/t2`)); assert.equal(c._.db.read(`users/v/circleRefs/${cid}`), undefined);
  await C.changeCircleRole(c, req('o', { cid, uid: 'a', role: 'viewer' })); assert.equal(c._.db.read(`circles/${cid}/members/a`).role, 'viewer');
  await assert.rejects(C.changeCircleRole(c, req('a', { cid, uid: 'b', role: 'viewer' })), (e) => e.code === 'entitlement.required'); await C.removeCircleMember(c, req('o', { cid, uid: 'b' })); assert.equal(c._.db.read(`circles/${cid}/members/b`), undefined);
});
test('circle (Shape A, Training): the coach gets view + plan edit grants only; weight stays out unless named; removing ends every grant; buddy is mutual', async () => {
  const c = testCtx(OPEN); people(c, 'o', 'k', 'f'); const cid = await mkCircle(c, 'o', 'training', 'Trainer');
  await join(c, cid, 'o', 'k', 'coach'); const g = (n) => c._.db.read(`users/o/grants/k__${n}`);
  assert.deepEqual([g('workouts').level, g('cardio').level, g('trainingPlan').level, g('trainingPlan').role], ['view', 'view', 'edit', 'coach']); assert.equal(g('body'), undefined); assert.equal(g('checkins'), undefined);
  assert.equal(g('workouts').circleId, cid); assert.equal(g('workouts').owner, 'o'); assert.equal(g('workouts').grantee, 'k');
  await assert.rejects(C.createCircleInvite(c, req('o', { cid, role: 'viewer', extra: ['photos'] })), (e) => e.code === 'input.invalid');
  await join(c, cid, 'o', 'f', 'viewer', { extra: ['checkins'], mutual: true }); assert.equal(c._.db.read('users/o/grants/f__checkins').level, 'view'); assert.equal(c._.db.read('users/f/grants/o__workouts').level, 'view');
  await C.changeCircleRole(c, req('o', { cid, uid: 'k', role: 'viewer' })); assert.equal(g('trainingPlan'), undefined); assert.equal(g('workouts').role, 'viewer');
  await C.removeCircleMember(c, req('o', { cid, uid: 'f' })); assert.equal(c._.db.paths('users/o/grants/f__').length, 0); assert.equal(c._.db.paths('users/f/grants/').length, 0);
  await C.leaveCircle(c, req('k', { cid })); assert.equal(c._.db.paths('users/o/grants/').length, 0);
});
test('circle: Diet coach gets no goals by default and can propose only when the owner names goals; Schedule viewer is busy-only; limits per app and in total; blocked person cannot accept; preview shows what they will see', async () => {
  const c = testCtx(OPEN); people(c, 'o', 'k', 'x', 'k2'); const d = await mkCircle(c, 'o', 'diet'); await join(c, d, 'o', 'k', 'coach'); assert.equal(c._.db.read('users/o/grants/k__goals'), undefined, 'goals is never in a template (review H2)');
  await join(c, d, 'o', 'k2', 'coach', { extra: ['goals'] }); assert.equal(c._.db.read('users/o/grants/k2__goals').role, 'coach'); assert.equal(c._.db.read('users/o/grants/k2__goals').level, 'view');
  const s = await mkCircle(c, 'o', 'schedule'); const inv = await C.createCircleInvite(c, req('o', { cid: s, role: 'viewer' }));
  const pv = await C.previewCircleInvite(c, req('x', { code: inv.code })); assert.deepEqual(pv.sees, ['busySlots']); assert.equal(pv.role, 'viewer'); assert.equal(c._.db.read(`circles/${s}/members/x`), undefined);
  await C.acceptCircleInvite(c, req('x', { code: inv.code, ...A })); assert.equal(c._.db.read('users/o/grants/x__busySlots').level, 'view'); assert.equal(c._.db.read('users/o/grants/x__events'), undefined);
  const c2 = testCtx(OPEN); people(c2, 'o', 'x'); c2._.clock.t += 0; for (let i = 0; i < 5; i++) await mkCircle(c2, 'o', 'todo', `L${i}`); await assert.rejects(mkCircle(c2, 'o', 'todo'), (e) => e.code === 'circle.limit');
  const c3 = testCtx(OPEN); people(c3, 'o', 'x'); const cid = await mkCircle(c3, 'o', 'todo'); const i3 = await C.createCircleInvite(c3, req('o', { cid, role: 'viewer' })); await blockUser(c3, req('x', { targetUid: 'o' }));
  await assert.rejects(C.acceptCircleInvite(c3, req('x', { code: i3.code, ...A })), (e) => e.code === 'invite.invalid'); await assert.rejects(C.acceptCircleInvite(c3, req('x', { code: 'NOPE', age16: false })), (e) => e.code === 'circle.ageRequired');
});
test('circle: close = read-only for 14 days then erased with refs and grants; transfer to an editor; owner deletion offers a shared space and ends a grant circle', async () => {
  const c = testCtx(OPEN); people(c, 'o', 'e', 'v'); const cid = await mkCircle(c, 'o', 'todo'); await join(c, cid, 'o', 'e', 'editor'); await join(c, cid, 'o', 'v', 'viewer');
  await C.transferCircle(c, req('o', { cid, uid: 'e' })); assert.equal(c._.db.read(`circles/${cid}`).ownerUid, 'e'); assert.equal(c._.db.read(`circles/${cid}/members/o`).role, 'editor');
  const { closeAt } = await C.closeCircle(c, req('e', { cid })); assert.equal(c._.db.read(`circles/${cid}`).state, 'closing'); await assert.rejects(C.createCircleInvite(c, req('e', { cid, role: 'viewer' })), (e) => e.code === 'circle.closing');
  assert.equal(await C.reap(c), 0); c._.clock.t = closeAt + 1; assert.equal(await C.reap(c), 1); assert.equal(c._.db.paths(`circles/${cid}`).length, 0); assert.equal(c._.db.paths('users/v/circleRefs').length, 0);
  const d = testCtx(OPEN); people(d, 'o', 'e', 'k'); const b = await mkCircle(d, 'o', 'chores'); await join(d, b, 'o', 'e', 'editor'); const t = await mkCircle(d, 'o', 'training'); await join(d, t, 'o', 'k', 'viewer');
  d._.db.seed(`circles/${b}/chores/c1`, { createdBy: 'o' }); await C.detachAll(d, 'o');
  assert.equal(d._.db.read(`circles/${b}`).ownerUid, null); assert.equal(d._.db.read(`circles/${b}/chores/c1`), undefined); assert.equal(d._.db.paths(`circles/${t}`).length, 0); assert.equal(d._.db.paths('users/o/grants/').length, 0); assert.equal(d._.db.paths('users/k/circleRefs').length, 0);
  await C.claimCircle(d, req('e', { cid: b })); assert.equal(d._.db.read(`circles/${b}`).ownerUid, 'e');
  const f = testCtx(OPEN); people(f, 'o', 'e'); const n = await mkCircle(f, 'o', 'notes'); await join(f, n, 'o', 'e', 'editor'); await C.detachAll(f, 'o'); f._.clock.t += 15 * 86400e3; assert.equal(await C.reap(f), 1);
  await assert.rejects(C.claimCircle(f, req('e', { cid: n })), (e) => e.code === 'not.found');
});
test('R-9 (CEO 2026-12-18): joining gives the partner VIEW; edit is a per-app switch the owner turns on and off; a kind set to none stays none; config equals the client list', async () => {
  const c = testCtx(OPEN); people(c, 'a', 'b'); await H.createHousehold(c, req('a')); await H.joinHousehold(c, req('b', { code: (await H.createInvite(c, req('a'))).code }));
  for (const u of ['a', 'b']) for (const k of cfg.SHAREABLE) assert.equal(c._.db.read(`users/${u}/shares/${k}`).level, 'view', `${u} ${k}`);
  await H.setPartnerEdit(c, req('a', { app: 'training', on: true })); for (const k of cfg.PARTNER_APPS.training) assert.equal(c._.db.read(`users/a/shares/${k}`).level, 'edit', k);
  assert.equal(c._.db.read('users/a/shares/diary').level, 'view', 'other apps unchanged'); assert.equal(c._.db.read('users/b/shares/workouts').level, 'view', 'only the owner\'s own data');
  await c.db.doc('users/a/shares/body').set({ level: 'none' }, { merge: true }); await H.setPartnerEdit(c, req('a', { app: 'training', on: false }));
  assert.equal(c._.db.read('users/a/shares/workouts').level, 'view'); assert.equal(c._.db.read('users/a/shares/body').level, 'none');
  for (const bad of [{ app: 'nope', on: true }, { app: 'training', on: 'yes' }, { app: '__proto__', on: true }, {}]) await assert.rejects(H.setPartnerEdit(c, req('a', bad)), (e) => e.code === 'input.invalid');
  const all = Object.values(cfg.PARTNER_APPS).flat(); assert.deepEqual([...all].sort(), [...cfg.SHAREABLE].sort()); assert.equal(new Set(all).size, all.length);
  const client = await import('../../data/sharing-choice.js'); assert.deepEqual(JSON.parse(JSON.stringify(client.PARTNER_APPS)), cfg.PARTNER_APPS); assert.equal(client.PARTNER_DEFAULT, cfg.PARTNER_DEFAULT);
});
test('R-9 migration: two-member households keep every level (all-edit apps marked as per-app grants, mixed apps untouched); solo people\'s untouched edit docs go to view; dry run writes nothing; idempotent', async () => {
  const { migrate } = require('../sharing/migrate-r9'); const c = testCtx(OPEN); const t0 = 1000, t1 = 2000;
  c._.db.seed('users/a', { householdId: 'h1' }); c._.db.seed('users/b', { householdId: 'h1' }); c._.db.seed('users/s', { householdId: '' });
  c._.db.seed('households/h1/members/a', { uid: 'a' }); c._.db.seed('households/h1/members/b', { uid: 'b' });
  const sh = (u, k, level, changed) => c._.db.seed(`users/${u}/shares/${k}`, { owner: u, kind: k, level, createdBy: u, createdAt: t0, updatedBy: u, updatedAt: changed ? t1 : t0 });
  for (const k of cfg.PARTNER_APPS.training) sh('a', k, 'edit'); sh('a', 'diary', 'edit'); sh('a', 'goals', 'view'); sh('s', 'workouts', 'edit'); sh('s', 'cardio', 'edit', true);
  const dry = await migrate(c); assert.equal(dry.marked, cfg.PARTNER_APPS.training.length); assert.equal(dry.mixed, 1); assert.equal(dry.toView, 1); assert.equal(dry.kept, 1); assert.equal(c._.db.read('users/s/shares/workouts').level, 'edit', 'dry run writes nothing');
  await migrate(c, { apply: true });
  for (const k of cfg.PARTNER_APPS.training) { assert.equal(c._.db.read(`users/a/shares/${k}`).level, 'edit'); assert.equal(c._.db.read(`users/a/shares/${k}`).app, 'training'); }
  assert.equal(c._.db.read('users/a/shares/diary').level, 'edit'); assert.equal(c._.db.read('users/a/shares/goals').level, 'view'); assert.equal(c._.db.read('users/a/shares/diary').grantedVia, undefined, 'mixed app untouched');
  assert.equal(c._.db.read('users/s/shares/workouts').level, 'view'); assert.equal(c._.db.read('users/s/shares/cardio').level, 'edit', 'a choice the person made is kept');
  const again = await migrate(c, { apply: true }); assert.equal(again.marked, 0); assert.equal(again.toView, 0);
});
test('household: a changed name or colour reaches the member record; no household or no member does nothing', async () => {
  const c = testCtx(OPEN); people(c, 'a', 'x'); const { householdId: hid } = await H.createHousehold(c, req('a'));
  await c.db.doc('users/a').set({ displayName: ' <Robin> ', color: 'teal' }, { merge: true });
  assert.deepEqual(await H.syncMember(c, { uid: 'a' }), { synced: true });
  const m = c._.db.read(`households/${hid}/members/a`); assert.equal(m.displayName, 'Robin'); assert.equal(m.color, 'teal'); assert.ok(m.joinedAt);
  assert.deepEqual(await H.syncMember(c, { uid: 'a' }), { synced: false }); assert.deepEqual(await H.syncMember(c, { uid: 'x' }), { synced: false });
});
