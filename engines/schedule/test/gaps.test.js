// Rating gaps 2026-12-23: an icon per category (gap 10); the time now on Today's list (gap 5) and short timeline blocks (gap 13) are drawn by
// features/schedule (checked in a browser by tools/test/jobs/schedule-l.json); their pure parts are tested here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS, ICONS, ICON_CHOICES, APP_ICONS, iconOf, categorize } from '../categories.js';

test('icons: every built-in category has one, from the kit sprite', () => {
  const sprite = readFileSync(new URL('../../../design/kit/icons.svg', import.meta.url), 'utf8');
  for (const c of DEFAULTS) { assert.ok(ICONS[c.key], c.key); assert.ok(sprite.includes(`id="i-${iconOf(c)}"`), iconOf(c) + ' is in the sprite'); }
  assert.ok(sprite.includes('id="i-tag"'));
  for (const k of Object.keys(APP_ICONS)) assert.ok(sprite.includes(`id="i-${APP_ICONS[k]}"`), k);
});
test('icons: your own category gets "tag", or a choice it made from the list; junk is ignored', () => {
  assert.equal(iconOf({ key: 'c_piano', label: 'Piano' }), 'tag');
  assert.equal(iconOf({ key: 'c_piano', icon: 'notebook-pen' }), 'notebook-pen');
  assert.equal(iconOf({ key: 'work', icon: '<svg>' }), 'target');
  assert.equal(iconOf(null), 'tag');
  assert.equal(iconOf({ key: 'chores' }), 'spray-can', 'a row from Chores'); assert.equal(iconOf({ key: 'budget' }), 'receipt');
  assert.equal(new Set(ICON_CHOICES).size, ICON_CHOICES.length);
});
test('categories: "Breakfast" is a meal, not free time; a plain "Break" still is', () => {
  assert.equal(categorize('Breakfast', DEFAULTS), 'meal');
  assert.equal(categorize('Break', DEFAULTS), 'free');
  assert.equal(categorize('Coffee break', DEFAULTS), 'free');
});
