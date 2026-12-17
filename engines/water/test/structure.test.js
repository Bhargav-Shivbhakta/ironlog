// Rules live in config.js: no other file of the engine may carry the live thresholds as literals (a mutation of config.js is caught by the golden tests).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir = new URL('../', import.meta.url);
test('files under 300 lines; the pace thresholds and the unit factor are only in config.js', () => {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const s = fs.readFileSync(new URL(f, dir), 'utf8'); assert.ok(s.split('\n').length < 300, f);
    if (f !== 'config.js') { assert.ok(!/29\.5735|0\.03\b|0\.05\b/.test(s), f + ' has a rule literal'); }
  }
});
test('the engine imports no browser, UI or live-app file', () => {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) { const s = fs.readFileSync(new URL(f, dir), 'utf8'); if (f !== 'adapters.js') assert.ok(!/document\.|window\.|\.\.\/\.\.\/(apps|assets|gym|features)/.test(s), f); }
});
