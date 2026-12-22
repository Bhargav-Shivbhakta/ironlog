import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { STRINGS, t } from '../strings.js';
import { UI_STRINGS } from '../strings-ui.js';

const ALL = { ...UI_STRINGS, ...STRINGS };
const dirs = [new URL('../../../features/calendar/', import.meta.url), new URL('../', import.meta.url)];
test('strings: every t(\'...\') in features/calendar and the engine is in the one strings table (CR-98)', () => {
  const missing = [];
  for (const dir of dirs) for (const f of readdirSync(dir).filter((x) => x.endsWith('.js') && !x.startsWith('strings'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/\b(?:t|tr)\('((?:[^'\\]|\\.)*)'/g)) { const k = m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); if (!(k in ALL)) missing.push(f + ': ' + k); }
  }
  assert.deepEqual(missing, [], 'run python3 features/calendar/make_strings.py');
});
test('strings: slots are filled, a missing key shows itself, a slot left empty stays visible', () => {
  assert.equal(t('{n} more', { n: 3 }), '3 more'); assert.equal(t('No such key'), 'No such key'); assert.equal(t('{n} left', {}), '{n} left');
  for (const [k, v] of Object.entries(ALL)) { assert.equal(typeof v, 'string', k); assert.ok(v.length < 200, k + ' is long'); }
});
test('strings: nothing on screen is over 12 words, and no developer words', () => {
  const words = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}{]/u.test(w)).length;
  assert.deepEqual(Object.values(ALL).filter((s) => words(s) > 12), []);
  assert.deepEqual(Object.values(ALL).filter((s) => /\b(server|a key|OAuth|CalDAV|API)\b|\.ics\b|\.json\b/i.test(s)), []);
});
