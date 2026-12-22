import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, effective, allows, defaultShares, missingShares, createPermit, PARTNER_DEFAULT, createHouseholdPermit, assigneeMay, householdShareKey } from './sharing-levels.js';
import { PARTNER_APPS, APP_KINDS, appEditShares, appEditOn, readChoice, choiceShares } from './sharing-choice.js';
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
test('defaultShares: one doc per shareable kind at VIEW (CEO 2026-12-18, R-9); none after "stop sharing everything"', () => {
  const d = defaultShares('alice'); assert.equal(d.length, SHAREABLE.length); assert.equal(PARTNER_DEFAULT, 'view');
  assert.ok(d.every((s) => s.level === 'view' && s.owner === 'alice')); assert.ok(!d.some((s) => s.kind === 'photos'));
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
test('per-app edit switch (R-9): every shareable kind is in exactly one app; on = edit for that app only; off = view, a kind set to none stays none', () => {
  const all = Object.values(PARTNER_APPS).flat(); assert.deepEqual([...all].sort(), [...SHAREABLE].sort()); assert.equal(new Set(all).size, all.length);
  const on = appEditShares('alice', 'training', true); assert.deepEqual(on.map((s) => s.kind), PARTNER_APPS.training); assert.ok(on.every((s) => s.level === 'edit'));
  const off = appEditShares('alice', 'training', false, [{ kind: 'body', level: 'none' }, { kind: 'workouts', level: 'edit' }]);
  assert.equal(off.find((s) => s.kind === 'body').level, 'none'); assert.equal(off.find((s) => s.kind === 'workouts').level, 'view');
  assert.equal(appEditOn('training', on), true); assert.equal(appEditOn('training', off), false); assert.equal(appEditOn('diet', on), false);
  assert.throws(() => appEditShares('alice', 'nope', true));
});

test('the partner levels are read from their share docs: view until known, then the docs; a missing doc or a refused read is none', async () => {
  const { createShareLevels, createPermit } = await import('./sharing-levels.js');
  let send, fail; const events = [];
  const levelOf = createShareLevels({ watchShares: (uid, cb, onError) => { send = cb; fail = onError; }, bus: { emit: (t, d) => { if (t === 'share.changed') events.push([t, d.kind]); } } });
  const permit = createPermit({ me: () => 'me', partnerOf: () => 'sam', levelOf });
  assert.equal(permit('read', 'events', 'sam'), true); assert.equal(permit('write', 'events', 'sam'), false);       // not known yet: the default, view
  send([{ kind: 'events', level: 'edit' }, { kind: 'tasks', level: 'view' }]);
  assert.equal(permit('write', 'events', 'sam'), true); assert.equal(permit('write', 'tasks', 'sam'), false); assert.equal(permit('read', 'notes', 'sam'), false);
  send([{ kind: 'events', level: 'none' }]); assert.equal(permit('read', 'events', 'sam'), false); assert.deepEqual(events.map((e) => e[1]).sort(), ['events', 'tasks']);
  fail(new Error('gone')); assert.equal(permit('read', 'events', 'sam'), false);
});

test('one level for all apps with overrides; household lists: the starter always, others with edit from them', () => {
  const first = choiceShares('a', { all: 'view' }, []);
  assert.equal(first.length, Object.values(APP_KINDS).flat().length); assert.ok(first.every((d) => d.level === 'view' && !d.own));
  const docs = choiceShares('a', { all: 'edit', apps: { budget: 'view' } }, [{ kind: 'taxReturns', level: 'none' }]);
  assert.equal(docs.find((d) => d.kind === 'taxReturns').level, 'none'); assert.equal(docs.find((d) => d.kind === 'bills').level, 'view'); assert.equal(docs.find((d) => d.kind === 'grocery').level, 'edit');
  assert.deepEqual(readChoice(docs), { all: 'edit', apps: { budget: 'view' } });
  assert.deepEqual(readChoice([{ kind: 'water', level: 'edit' }, { kind: 'waterPlan', level: 'edit' }]), { all: 'view', apps: { water: 'edit' } });
  const home = { createdBy: 'a', members: [{ uid: 'a' }, { uid: 'b' }] }, may = (me, level) => createHouseholdPermit({ me: () => me, household: () => home, levelOf: () => level });
  assert.equal(may('a', 'view')('grocery'), true); assert.equal(may('b', 'view')('grocery'), false); assert.equal(may('b', 'edit')('chores'), true); assert.equal(may('b', 'view')(''), true);
  assert.equal(householdShareKey('shopLines', 'x'), 'grocery'); assert.equal(householdShareKey('settings', 'colour-a'), ''); assert.equal(householdShareKey('tasks', 't'), 'tasks'); assert.equal(householdShareKey('foods', 'f'), 'recipes'); assert.equal(householdShareKey('settings', 'budget'), 'transactions');
});

test('a task given to me is mine to tick: the done fields only, and a repeating task\'s next one', () => {
  const rows = { t: { id: 't', title: 'Bins', assignees: ['b'] }, n: { id: 'n', title: 'Bins', assignees: ['b'], spawnedFrom: 't', done: false }, o: { id: 'o', title: 'Other', assignees: ['a'] } };
  const may = (id, c) => assigneeMay({ me: 'b', kind: 'tasks', record: (other) => rows[other ?? id], ...c });
  assert.equal(may('t', { op: 'update', fields: { done: true, completedOn: 'd', doneBy: 'b', doneAt: 'x' } }), true);
  assert.equal(may('t', { op: 'update', fields: { done: true, title: 'x' } }), false); assert.equal(may('o', { op: 'update', fields: { done: true } }), false); assert.equal(may('t', { op: 'softDelete', fields: { deleted: true } }), false);
  assert.equal(may('n', { op: 'softDelete', fields: { deleted: true } }), true);
  assert.equal(may('new', { op: 'create', data: { spawnedFrom: 't', title: 'Bins', done: false, assignees: ['b'] } }), true);
  assert.equal(may('new', { op: 'create', data: { spawnedFrom: 'o', title: 'Other', done: false, assignees: ['a'] } }), false); assert.equal(may('new', { op: 'create', data: { title: 'x', done: false, assignees: ['b'] } }), false);
  assert.equal(assigneeMay({ me: 'b', kind: 'events', op: 'update', fields: { done: true }, record: () => rows.t }), false);
});

test('pledge answer: at view the partner may update reply and claimReply on a shared pledge, and nothing else', () => {
  let level = 'view';
  const permit = createPermit({ me: () => 'bob', partnerOf: () => 'alice', levelOf: () => level });
  const may = (fields, kind = 'pledgeShares', op = 'update', owner = 'alice') => permit('write', kind, owner, { op, fields });
  assert.equal(may({ reply: 'yes' }), true); assert.equal(may({ claimReply: null }), true);
  assert.equal(may({ reply: 'yes', title: 'x' }), false); assert.equal(may({ status: 'done' }), false);
  assert.equal(may({ reply: 'yes' }, 'tasks'), false); assert.equal(may({ reply: 'yes' }, 'pledgeShares', 'create'), false);
  assert.equal(may({ reply: 'yes' }, 'pledgeShares', 'update', 'carol'), false);
  level = 'none'; assert.equal(may({ reply: 'yes' }), false);
});
