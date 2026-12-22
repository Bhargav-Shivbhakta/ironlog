import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, SUGGESTED, timeBand, placeholderRegistry } from './catalog.js';
import { WIDGET_SETTINGS } from './widget-settings.js';
import { PRESETS, defaultLayout } from './layout-model.js';

test('23 kinds, each registered with title, app and icon, and all three sizes', async () => {
  assert.equal(Object.keys(KINDS).length, 23);
  const r = placeholderRegistry(); assert.equal(r.list().length, 23);
  for (const t of Object.keys(KINDS)) for (const s of ['S', 'M', 'L']) { assert.ok(r.supports(t, s)); assert.ok((await r.load(t, s)).length > 10, t + s); }
});
test('every kind has a settings list, and the lists are well formed', () => {
  assert.deepEqual(Object.keys(WIDGET_SETTINGS).sort(), Object.keys(KINDS).sort());
  for (const [k, l] of Object.entries(WIDGET_SETTINGS)) for (const s of l) assert.ok(Array.isArray(s) && typeof s[0] === 'string' && (s.length <= 2 || typeof s[2] === 'boolean'), k);                 // a third item: a switch that starts off
});
test('layouts and presets only name known kinds; suggestions too', () => {
  for (const P of PRESETS) for (const k of P.order) assert.ok(KINDS[k], k);
  for (const k of ['compact', 'medium', 'expanded']) for (const w of defaultLayout(k)) assert.ok(KINDS[w.type]);
  for (const l of Object.values(SUGGESTED)) for (const k of l) assert.ok(KINDS[k]);
});
test('time band for the suggestions', () => { assert.equal(timeBand(7), 'morning'); assert.equal(timeBand(17), 'gym'); assert.equal(timeBand(19), 'evening'); assert.equal(timeBand(23), 'night'); assert.equal(timeBand(3), 'night'); });
