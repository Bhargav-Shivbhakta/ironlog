// Rules about the code itself: small files, one place for rule numbers, no medical claims in words, no SDK, no ISO-string dates, no personal data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const dir = new URL('../', import.meta.url).pathname;
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')), src = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const noComments = (s) => s.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');

test('every file is 300 lines or fewer and has a header comment', () => {
  for (const f of files) { const s = src(f); assert.ok(s.split('\n').length <= 300, f + ' is over 300 lines'); assert.ok(/^\/\//.test(s) || /^export/.test(s), f + ' has no header'); }
});
test('rule numbers (floors, factors, pace limits, kcal per kg, protein ranges) live only in config.js', () => {
  const banned = [/\b1200\b/, /\b1350\b/, /\b7700\b/, /\b0\.75\b/, /\b1\.375\b/, /\b1\.725\b/, /\b18\.5\b/, /\b1\.55\b/, /\b0\.000475\b/, /\b0\.0005\b/, /-161/, /-78\b/];
  for (const f of files.filter((f) => f !== 'config.js')) { const s = noComments(src(f)); for (const re of banned) assert.ok(!re.test(s), `${f} has ${re}`); }
  const c = src('config.js'); for (const n of ['floor', 'kcalPerKg', 'recommendedPctPerWeek', 'fasterPctPerWeek', 'fasterMinBmi', 'minAge', 'protein', 'maxStepKcal']) assert.ok(c.includes(n), n);
  assert.ok((c.match(/\/\/ [CDRML]\b|\/\/ \(?[CDRML] /g) || []).length > 25, 'each rule cites its source (C compliance, D diet-next, R CEO, M mockup, L live app)');
});
test('no medical claims in any string the engine returns', () => {
  const words = /\b(cure[sd]?|treat(s|ed|ing|ment)?|diagnos\w*|prescri\w*|therap\w*|disease|prevent\w*|heal\w*|detox\w*|clinical\w*|medicine|must lose|guarantee\w*)\b/i;
  for (const f of ['copy.js', 'energy-card.js', 'pace-state.js']) for (const m of src(f).matchAll(/'([^'\n]{12,})'|`([^`\n]{12,})`/g)) { const t = m[1] || m[2]; if (/^\.\.?\//.test(t) || /^[\w./-]+$/.test(t)) continue; assert.ok(!words.test(t), `${f}: "${t}"`); }
  const { COPY } = awaitCopy(); for (const v of Object.values(COPY)) assert.ok(!words.test(v), v);
  assert.ok(Object.values(COPY).every((v) => !/(good job|well done|earned|deficit achieved|cheat)/i.test(v)), 'no praise for eating less, no shaming words');
});
function awaitCopy() { const s = src('copy.js'), o = {}; for (const m of s.matchAll(/^\s+(\w+):\s*'([^']*)'/gm)) o[m[1]] = m[2]; return { COPY: o }; }
test('no SDK import, no toISOString dates, no hard-coded person or personal value', () => {
  for (const f of files) { const s = src(f); assert.ok(!/firebase|gstatic/.test(s.replace(/\/\/.*$/gm, '')), f); assert.ok(!/toISOString|toJSON/.test(noComments(s)), f + ' uses an ISO string date'); assert.ok(!/@\w+\.\w+/.test(s), f + ' has an email'); }
});
test('engines import only each other through the allowed lines: time, the store field values, and themselves', () => {
  for (const f of files) for (const m of src(f).matchAll(/^\s*import[^'"]*['"]([^'"]+)['"]/gm)) assert.ok(m[1].startsWith('./') || m[1] === '../time/civil.js' || m[1] === '../../data/store/fieldops.js', `${f} imports ${m[1]}`);
});
