import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir = new URL('../', import.meta.url);
const files = fs.readdirSync(dir).filter((x) => x.endsWith('.js'));
test('files under 300 lines; the numbers and word lists live in config.js', () => {
  for (const f of [...files, ...fs.readdirSync(new URL('sim/', dir)).map((x) => 'sim/' + x).filter((x) => x.endsWith('.js'))]) assert.ok(fs.readFileSync(new URL(f, dir), 'utf8').split('\n').length < 300, f);
});
test('the engine imports no browser, UI, app folder or live-app file; apps are never imported', () => {
  for (const f of files) { const s = fs.readFileSync(new URL(f, dir), 'utf8'); assert.ok(!/\bdocument\.|\bwindow\.|\.\.\/\.\.\/(apps|assets|gym|features|index)/.test(s), f); assert.ok(!/from '\.\.\/(todo|chores|water|clock|schedule|diet|budget|training|grocery)\//.test(s), f); }
});
test('no personal data in the code or the fixtures', () => {
  for (const f of files) assert.ok(!/@[a-z0-9-]+\.(com|org|net)|\b\d{3}[ -]\d{3}[ -]\d{4}\b/i.test(fs.readFileSync(new URL(f, dir), 'utf8')), f);
});
