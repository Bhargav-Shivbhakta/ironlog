// Structure: small files, no outside-service imports, no personal data, no browser-only code in the engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../', import.meta.url), files = readdirSync(dir).filter((f) => f.endsWith('.js'));
test('every engine file is 300 lines or fewer and does not import an outside service', () => {
  assert.ok(files.length >= 10);
  for (const f of files) { const t = readFileSync(new URL(f, dir), 'utf8'); assert.ok(t.split('\n').length <= 300, f + ' is too long');
    for (const m of t.matchAll(/^\s*import[^'"]*['"]([^'"]+)['"]/gm)) assert.ok(m[1].startsWith('.') && !/firebase|gstatic|https?:/.test(m[1]), f + ' imports ' + m[1]); assert.ok(!/\b(document|window|localStorage)\b/.test(t.replace(/\/\/.*$/gm, '')), f + ' touches the page'); }
});
test('no emails, keys or real names in the engine or its tests', () => {
  for (const f of [...files, ...readdirSync(new URL('test/', dir)).filter((x) => x !== 'structure.test.js').map((x) => 'test/' + x)]) { const t = readFileSync(new URL(f, dir), 'utf8'); assert.ok(!/[\w.]+@[\w-]+\.\w+/.test(t), f + ' has an email'); assert.ok(!/AIza[\w-]{20,}/.test(t), f + ' has a key'); assert.ok(!/bhargav|anusha/i.test(t.replace(/fixed names|first two owners/g, '')), f + ' has a real name'); }
});
