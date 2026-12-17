// Structure checks for the core (rules A-2, A-9, A-11, R6 in docs/RULES.md and architecture 02 §2.4a).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory() && e.name !== 'node_modules') walk(p); else if (e.name.endsWith('.js')) files.push(p); } })(root + 'core');
for (const d of ['data', 'engines']) (function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory() && e.name !== 'node_modules') walk(p); else if (e.name.endsWith('.js')) files.push(p); } })(root + d);
const src = (f) => fs.readFileSync(f, 'utf8');
const rel = (f) => path.relative(root, f);
const code = files.filter((f) => !f.endsWith('.test.js'));
const imports = (f) => [...src(f).matchAll(/^\s*import[^'"]*['"]([^'"]+)['"]/gm), ...src(f).matchAll(/import\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);

test('every file is at most 300 lines (limit in the build brief; A-2 allows 400)', () => {
  for (const f of files) assert.ok(src(f).split('\n').length <= 300, `${rel(f)} has ${src(f).split('\n').length} lines`);
});
test('the SDK is never imported: it is passed in, and Firestore calls live only in data/store (A-11, D-2)', () => {
  for (const f of code) { assert.ok(!imports(f).some((i) => /firebase|gstatic/.test(i)), rel(f)); }
  for (const f of code) if (!f.endsWith('firestore-backend.js')) assert.ok(!/\bsdk\.(collection|doc|writeBatch|onSnapshot)\(/.test(src(f)), rel(f));
});
test('data/store imports only the bus, the kind registry and itself (it sits at the bottom, 2.4a)', () => {
  for (const f of code.filter((f) => f.includes('/data/store/'))) for (const i of imports(f)) {
    const target = path.normalize(path.join(path.dirname(f), i)); const ok = i.startsWith('./') || target.endsWith('core/bus/bus.js') || target.endsWith('data/kinds.js');
    assert.ok(ok || i.startsWith('node:'), `${rel(f)} imports ${i}`);
  }
});
test('the bus imports nothing outside core/bus; the Time engine imports only Time and the bus', () => {
  for (const f of code.filter((f) => f.includes('/core/bus/'))) for (const i of imports(f)) assert.ok(i.startsWith('./'), `${rel(f)} imports ${i}`);
  for (const f of code.filter((f) => f.includes('/engines/time/'))) for (const i of imports(f)) assert.ok(i.startsWith('./'), `${rel(f)} imports ${i}`);
});
test('sync does not import the store file directly: it receives the store (no cycle with the onDenied plug)', () => {
  for (const f of code.filter((f) => f.includes('/data/sync/'))) for (const i of imports(f)) assert.ok(i.startsWith('./'), `${rel(f)} imports ${i}`);
});
test('local dates never come from toISOString or toJSON (use engines/time)', () => {
  for (const f of code) assert.ok(!/toISOString|toJSON/.test(src(f).replace(/\/\/.*$/gm, '')), rel(f));
});
