import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../', import.meta.url), files = readdirSync(dir).filter((f) => f.endsWith('.js'));
test('engine files run in the browser and the server alike: no Node-only names, no SDK, no toISOString, at most 300 lines', () => {
  for (const f of files) {
    const s = readFileSync(new URL(f, dir), 'utf8'); assert.ok(s.split('\n').length <= 300, f + ' has more than 300 lines');
    for (const bad of [/\bBuffer\b/, /\bprocess\./, /\brequire\(/, /\.toISOString\(/, /\.toJSON\(/, /firebase/i, /from '\.\.\/\.\.\/(apps|assets|gym)\//]) assert.ok(!bad.test(s.replace(/\/\/.*$/gm, '')), f + ' uses ' + bad);
  }
});
test('every engine module imports cleanly', async () => { for (const f of files) await import(new URL(f, dir)); });
