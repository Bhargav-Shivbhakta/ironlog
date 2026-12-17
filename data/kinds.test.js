import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, SHAREABLE, kindInfo } from './kinds.js';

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
    if (k.share === 'never') assert.equal(k.scope, 'U', k.kind);
  }
});
test('registry: private/sensitive kinds are never shareable', () => {
  for (const n of ['settings', 'layouts', 'photos', 'automations', 'reminders', 'pushSubscriptions', 'taskTemplates', 'changes', 'inbox'])
    assert.equal(kindInfo(n).share, 'never', n);
  assert.ok(!SHAREABLE.includes('photos') && SHAREABLE.includes('workouts') && SHAREABLE.includes('diary'));
});
