import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, SHAREABLE, SERVER_KINDS, kindInfo } from './kinds.js';

test('registry: every kind has a valid shape', () => {
  for (const k of Object.values(KINDS)) {
    assert.ok(['U', 'H', 'UH'].includes(k.scope), k.kind);
    assert.ok(['S', 'never', 'hh', 'ref'].includes(k.share), k.kind);
    assert.ok(['random', 'fixed'].includes(k.id), k.kind);
    assert.ok(['window', 'all', 'single'].includes(k.sync), k.kind);
  }
});
test('registry: household-only kinds have no share level; never-kinds are personal', () => {
  for (const k of Object.values(KINDS)) {
    if (k.scope === 'H') assert.equal(k.share, 'hh', k.kind);
    if (k.share === 'never') assert.notEqual(k.scope, 'H', k.kind);   // settings is also a household doc (grocery, theme)
  }
});
test('registry: private/sensitive kinds are never shareable', () => {
  for (const n of ['settings', 'layouts', 'photos', 'automations', 'reminders', 'pushSubscriptions', 'taskTemplates', 'changes', 'inbox', 'private', 'personalPlan'])
    assert.equal(kindInfo(n).share, 'never', n);
  assert.ok(!SHAREABLE.includes('photos') && SHAREABLE.includes('workouts') && SHAREABLE.includes('diary'));
});
test('registry: budget kinds can live in the household or personally (UH); server collections are not kinds', () => {
  for (const n of ['transactions', 'budgetCategories', 'bills', 'recurring', 'debts', 'accounts', 'investments', 'incomeSources', 'taxReturns'])
    assert.equal(kindInfo(n).scope, 'UH', n);
  assert.equal(kindInfo('settings').scope, 'UH');
  for (const n of Object.keys(SERVER_KINDS)) assert.equal(kindInfo(n), null, n);
  assert.ok(!SHAREABLE.includes('private') && !SHAREABLE.includes('personalPlan'));
});

test('round 3 kinds: listItems (a list\'s items, like lists) and healthInbox (personal, never shared, read by Training)', () => {
  assert.deepEqual({ ...kindInfo('listItems') }, { kind: 'listItems', scope: 'UH', share: 'S', id: 'random', sync: 'all' });
  assert.ok(SHAREABLE.includes('listItems'));
  assert.deepEqual({ ...kindInfo('healthInbox') }, { kind: 'healthInbox', scope: 'U', share: 'never', id: 'random', sync: 'window' });
  assert.ok(!SHAREABLE.includes('healthInbox'));
  assert.equal(SERVER_KINDS.healthInbox, undefined, 'it is a kind now, not only a server collection');
});

test('Skin kinds: skinPhotos and skinVault are personal and never shared; clockLog too', () => {
  for (const k of ['skinPhotos', 'skinVault', 'clockLog']) { assert.equal(kindInfo(k).scope, 'U', k); assert.equal(kindInfo(k).share, 'never', k); assert.ok(!SHAREABLE.includes(k), k); }
});
