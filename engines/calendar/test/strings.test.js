import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { STRINGS, t } from '../strings.js';

const dir = new URL('../../../features/calendar/', import.meta.url);
test('strings: every t(\'...\') in features/calendar is in the one strings table (CR-98)', () => {
  const missing = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) { const k = m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); if (!(k in STRINGS)) missing.push(f + ': ' + k); }
  }
  assert.deepEqual(missing, [], 'run python3 features/calendar/make_strings.py');
});
test('strings: slots are filled, a missing key shows itself, a slot left empty stays visible', () => {
  assert.equal(t('{n} more', { n: 3 }), '3 more'); assert.equal(t('No such key'), 'No such key'); assert.equal(t('{n} left', {}), '{n} left');
  for (const [k, v] of Object.entries(STRINGS)) { assert.equal(typeof v, 'string', k); assert.ok(v.length < 200, k + ' is long'); }
});
