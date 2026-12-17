import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, SHAREABLE, SERVER_KINDS, kindInfo } from './kinds.js';

test('registry: every kind has a valid shape', () => {
  for (const k of Object.values(KINDS)) {
    assert.ok(['U', 'H', 'UH'].includes(k.scope), k.kind);
    assert.ok(['S', 'never', 'hh'].includes(k.share), k.kind);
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
