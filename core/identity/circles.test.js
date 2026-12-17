import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from './circles.js';

const NOW = Date.UTC(2026, 11, 17);
const mk = (o = {}) => C.createCircle({ app: 'training', name: 'Gym buddies', ownerUid: 'u1', now: NOW, id: 'c1', ...o });

test('createCircle: owner is the first member; shape comes from the app', () => {
  const c = mk(); assert.equal(c.shape, 'A'); assert.deepEqual(c.members, [{ uid: 'u1', role: 'owner', joinedAt: NOW }]);
  assert.equal(mk({ app: 'todo' }).shape, 'B'); assert.equal(c.v, 1);
});
test('apps with no sharing at launch are refused (Skin, Budget)', () => {
  assert.throws(() => mk({ app: 'skin' }), /not shareable/); assert.throws(() => mk({ app: 'budget' }), /not shareable/);
  assert.throws(() => mk({ app: 'nope' }), /unknown app/);
});
test('members: 2 to 5 including the owner, unique, roles from the list, never a second owner', () => {
  let c = mk(); for (const u of ['u2', 'u3', 'u4', 'u5']) c = C.addMember(c, u, 'viewer', NOW);
  assert.equal(c.members.length, 5); assert.throws(() => C.addMember(c, 'u6', 'viewer', NOW), /at most 5/);
  assert.throws(() => C.addMember(mk(), 'u1', 'viewer', NOW), /already/); assert.throws(() => C.addMember(mk(), 'u2', 'owner', NOW), /role/);
  assert.throws(() => C.addMember(mk(), 'u2', 'boss', NOW), /role/);
});
test('coach only where the app has one; Training calls it Trainer', () => {
  assert.throws(() => C.addMember(mk({ app: 'chores' }), 'u2', 'coach', NOW), /no coach/);
  assert.equal(C.roleLabel('training', 'coach'), 'Trainer'); assert.equal(C.roleLabel('diet', 'coach'), 'Coach');
});
test('Shape A grants: viewer sees summary kinds, never weight or photos; trainer also changes the plan', () => {
  const v = C.grantsFor('training', 'viewer'); const t = C.grantsFor('training', 'coach');
  const lv = (g, k) => g.find((x) => x.kind === k)?.level ?? 'none';
  assert.equal(lv(v, 'workouts'), 'view'); assert.equal(lv(v, 'trainingPlan'), 'view'); assert.equal(lv(t, 'trainingPlan'), 'edit');
  for (const g of [v, t]) for (const k of ['checkins', 'body', 'water', 'photos', 'settings']) assert.equal(lv(g, k), 'none', k);
  assert.equal(lv(t, 'workouts'), 'view');
});
test('Diet coach: summary only; targets are proposals to the inbox, not writes', () => {
  const g = C.grantsFor('diet', 'coach'); const d = g.find((x) => x.kind === 'diary');
  assert.deepEqual([d.level, d.mode], ['view', 'summary']); const goals = g.find((x) => x.kind === 'goals');
  assert.deepEqual([goals.level, goals.mode], ['none', 'propose']);
});
test('owner may add sensitive kinds by name; nobody else, and never never-kinds', () => {
  const g = C.grantsFor('training', 'viewer', { optIn: ['checkins'] }); assert.equal(g.find((x) => x.kind === 'checkins').level, 'view');
  assert.throws(() => C.grantsFor('training', 'viewer', { optIn: ['photos'] }), /cannot be shared/);
  assert.throws(() => C.grantsFor('training', 'viewer', { optIn: ['diary'] }), /not opt-in/);
});
test('Shape B: editors work in the shared space, viewers read, coach is an editor with comments', () => {
  assert.equal(C.grantsFor('todo', 'editor')[0].level, 'edit'); assert.equal(C.grantsFor('todo', 'viewer')[0].level, 'view');
  assert.equal(C.grantsFor('calendar', 'coach')[0].level, 'edit');
});
test('preview: what the person will and will not see, in plain words', () => {
  const p = C.preview('training', 'coach', { name: 'Sam' });
  assert.match(p.can, /Sam can see your workouts and set your plan/); assert.match(p.cannot, /weight/);
});
test('leave, remove, change role: owner rules', () => {
  let c = C.addMember(C.addMember(mk(), 'u2', 'editor', NOW), 'u3', 'viewer', NOW);
  assert.throws(() => C.removeMember(c, 'u2', 'u3'), /owner/); c = C.removeMember(C.removeMember(c, 'u1', 'u2'), 'u1', 'u3'); assert.equal(c.members.length, 1);
  c = C.addMember(c, 'u2', 'editor', NOW); assert.equal(C.removeMember(c, 'u2', 'u2').members.length, 1, 'anyone may leave');
  assert.throws(() => C.removeMember(c, 'u1', 'u1'), /owner cannot leave/);
  assert.equal(C.changeRole(c, 'u1', 'u2', 'viewer').members[1].role, 'viewer'); assert.throws(() => C.changeRole(c, 'u2', 'u2', 'owner'), /owner/);
});
test('invite: 72 hours, single use, tied to a role; expiry and use are checked', () => {
  const inv = C.createInvite({ circleId: 'c1', role: 'viewer', createdBy: 'u1', codeHash: 'h', now: NOW });
  assert.equal(inv.expiresAt, NOW + 72 * 3600_000); assert.equal(C.inviteState(inv, NOW + 71 * 3600_000), 'open');
  assert.equal(C.inviteState(inv, NOW + 73 * 3600_000), 'expired'); assert.equal(C.inviteState({ ...inv, usedBy: 'u2' }, NOW), 'used');
  assert.throws(() => C.createInvite({ circleId: 'c1', role: 'owner', createdBy: 'u1', codeHash: 'h', now: NOW }), /role/);
});
test('limits: 5 circles per app and 10 in total per person; 16 and over', () => {
  const mine = (n, app = 'training') => Array.from({ length: n }, (_, i) => ({ app, members: [{ uid: 'u9' }], id: app + i }));
  assert.equal(C.canJoin('u9', 'training', mine(4)).ok, true); assert.equal(C.canJoin('u9', 'training', mine(5)).ok, false);
  assert.equal(C.canJoin('u9', 'diet', [...mine(5, 'training'), ...mine(5, 'chores')]).ok, false);
  assert.equal(C.canJoin('u9', 'diet', [], { age: 15 }).ok, false); assert.equal(C.canJoin('u9', 'diet', [], { age: 16 }).ok, true);
});
test('effective access is the higher of household and circle (rules are OR)', () => {
  assert.equal(C.effectiveFor('workouts', { household: 'view', circles: ['edit'] }), 'edit'); assert.equal(C.effectiveFor('workouts', {}), 'none');
});
