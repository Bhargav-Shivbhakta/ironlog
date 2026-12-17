import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, effective, allows, defaultShares, missingShares, createPermit } from './sharing-levels.js';
import { SHAREABLE } from './kinds.js';

test('levels: order, effective = the higher of household and circles (rules are OR)', () => {
  assert.ok(rank('none') < rank('view') && rank('view') < rank('edit'));
  assert.equal(effective('view', 'edit'), 'edit'); assert.equal(effective('none', undefined, 'view'), 'view');
  assert.equal(effective(), 'none'); assert.equal(effective('bogus'), 'none');
});
test('allows: read needs view, write needs edit; missing = none (fails closed)', () => {
  assert.equal(allows('read', 'view'), true); assert.equal(allows('write', 'view'), false);
  assert.equal(allows('write', 'edit'), true); assert.equal(allows('read', undefined), false);
});
test('defaultShares: one doc per shareable kind at edit; none after "stop sharing everything"', () => {
  const d = defaultShares('alice'); assert.equal(d.length, SHAREABLE.length);
  assert.ok(d.every((s) => s.level === 'edit' && s.owner === 'alice')); assert.ok(!d.some((s) => s.kind === 'photos'));
  assert.ok(defaultShares('alice', 'none').every((s) => s.level === 'none'));
});
test('missingShares creates only the kinds without a doc, at the person new-kinds default', () => {
  const have = SHAREABLE.slice(1).map((kind) => ({ kind, level: 'view' }));
  const m = missingShares('alice', have, 'edit'); assert.deepEqual(m.map((x) => x.kind), [SHAREABLE[0]]); assert.equal(m[0].level, 'edit');
});
test('permit: partner must be in my household and the level must allow the action', () => {
  const levels = { 'alice|workouts': 'view', 'alice|cardio': 'edit' };
  const permit = createPermit({ me: () => 'bob', partnerOf: () => 'alice', levelOf: (o, k) => levels[`${o}|${k}`] });
  assert.equal(permit('read', 'workouts', 'alice'), true); assert.equal(permit('write', 'workouts', 'alice'), false);
  assert.equal(permit('write', 'cardio', 'alice'), true); assert.equal(permit('read', 'diary', 'alice'), false, 'missing share doc = not shared');
  assert.equal(permit('read', 'workouts', 'mallory'), false, 'not a partner');
  assert.equal(permit('read', 'photos', 'alice'), false, 'never-kinds are refused here too');
});
test('permit: a circle grant adds to the household level (higher wins), and never reaches never-kinds', () => {
  const permit = createPermit({ me: () => 'bob', partnerOf: () => null, levelOf: () => 'none', circleLevelOf: (o, k) => (o === 'carol' && k === 'workouts' ? 'view' : 'none') });
  assert.equal(permit('read', 'workouts', 'carol'), true); assert.equal(permit('write', 'workouts', 'carol'), false); assert.equal(permit('read', 'diary', 'carol'), false);
});
