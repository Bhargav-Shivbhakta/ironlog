// The engine stays pure: no page, no network, no clock of its own, no personal names. Files stay small enough to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../', import.meta.url), files = readdirSync(dir).filter((f) => f.endsWith('.js'));
test('no page or network access in the engine', () => { for (const f of files) { const s = readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*$/gm, ''); assert.doesNotMatch(s, /\b(document|window|localStorage|fetch\(|XMLHttpRequest|navigator\.(?!onLine))/, f); } });
test('no personal names or fixed people', () => { for (const f of files) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /Bhargav|Anusha|ironlog@|@gmail/i, f); });
test('files are short; the only long one the generated word table is the longest', () => { for (const f of files) { const n = readFileSync(new URL(f, dir), 'utf8').split('\n').length; assert.ok(n <= (f === 'aisles.js' ? 260 : 220), f + ' has ' + n + ' lines'); } });
