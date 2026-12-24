// LAUNCH A7 (one time format): the engine writes its pills in 12-hour time ("Past 6:00 PM", golden-tested against the old app); the screens show them in the Hub's Time setting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRead } from './model-read.js';

const R = (h24) => createRead({ engine: {}, who: () => 'alex', people: () => ['alex'], nameOf: (x) => x, today: () => '2026-12-14', kv: null, hour24: () => h24 });
test('pills follow the Time setting: 24-hour turns "Past 6:00 PM" into "Past 18:00", 12-hour keeps it', () => {
  const a = R(true), b = R(false);
  assert.equal(a.pillText({ pill: { text: 'Past 6:00 PM' } }), 'Past 18:00'); assert.equal(a.pillText({ pill: { text: 'Due today · 12:30 AM' } }), 'Due today · 00:30');
  assert.equal(a.pillText({ pill: { text: 'Due today · 12:05 PM' } }), 'Due today · 12:05'); assert.equal(a.pillText({ pill: { text: '2 days late' } }), '2 days late');
  assert.equal(b.pillText({ pill: { text: 'Past 6:00 PM' } }), 'Past 6:00 PM'); assert.equal(a.pillText({}), '');
});
test('every view reads the pill through pillText, none prints the engine text itself', async () => {
  const fs = await import('node:fs');
  for (const f of ['widget-views-core.js', 'widget-views-wide.js', 'sheets.js', 'model-read.js', 'laptop.js']) assert.doesNotMatch(fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8'), /\bpill\.text\)|\$\{r\.pill\.text\}|\(r\.pill\.text\)/, f);
});
