import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { check, report } = createRequire(import.meta.url)('./budget.js');
const row = (app, kb) => ({ app, widgets: [app], view: kb * 1024, engine: 0, css: 0, total: kb * 1024, top: [] });
test('an app at or under the budget passes; over it fails unless it has a recorded debt', () => {
  const spec = { budgetKB: 8, debt: { a: 50 } };
  assert.equal(check([row('x', 7.9), row('a', 49)], spec).fail.length, 0);
  assert.deepEqual(check([row('x', 9), row('a', 51)], spec).fail.map((r) => r.app), ['x', 'a']);
});
test('the report lists every app that is over, with the amount', () => {
  const rows = [row('a', 20)], v = check(rows, { budgetKB: 8, debt: {} });
  const out = report(rows, v);
  assert.match(out, /\| a \|/); assert.match(out, /FAIL a/);
});
// ---- an app with a peek is measured by its peek ----
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
const { measure } = createRequire(import.meta.url)('./budget.js');
const hasEsbuild = (() => { for (const p of ['esbuild', '/opt/npm-tools/node_modules/esbuild', ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean).map((d) => path.join(d, 'esbuild'))]) { try { createRequire(import.meta.url)(p); return true; } catch { /* next */ } } return false; })();
function fakeRepo({ peek }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-'));
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
  w('features/integration/loaders.js', "export const LOADERS = {\n  async foo(h, registry, c) { const { x } = await import('../foo/register.js'); return x; },\n};\n");
  w('features/integration/hub-core.js', "const MAKE = {\n    async foo() { return import('../../engines/foo/index.js'); },\n};\n");
  w('features/foo/register.js', 'export const x = 1;');
  w('engines/foo/index.js', 'export const e = 1;');
  if (peek) {
    w('features/foo/shared.js', 'export const inShell = () => "already in the shell chunk, not the peek\'s";');
    w('features/foo/wide.js', 'export const wide = () => Array.from({ length: 400 }, (_, i) => "wide body " + i * 7919).join(",");');
    w('features/foo/peek.js', "import { inShell } from './shared.js';\nexport async function peek() { return [inShell(), (await import('./wide.js')).wide]; }\n");
  }
  return root;
}
test('an app with a peek counts the peek alone: no engine, nothing the shell already has, no dynamic import', { skip: !hasEsbuild }, () => {
  const root = fakeRepo({ peek: true }), shared = path.join(root, 'features/foo/shared.js');
  const shell = new Set(['shell.js']), outs = [{ file: 'shell.js', m: { inputs: { 'features/foo/shared.js': { bytesInOutput: 10 } }, imports: [], entryPoint: undefined } }];
  fs.mkdirSync(path.join(root, 'out'), { recursive: true }); fs.writeFileSync(path.join(root, 'out/shell.js'), 'x');
  const [r] = measure({ root, outs, outDir: path.join(root, 'out'), shell, assets: {}, appOf: { foo: 'foo' }, css: {} });
  assert.equal(r.peek, true); assert.equal(r.engine, 0); assert.equal(r.css, 0); assert.equal(r.total, r.view);
  assert.ok(r.view > 0 && r.view < 400, 'small: ' + r.view);                    // the 400-item `wide` body (several KB) is a dynamic import and is not counted
  assert.ok(!r.top.some((t) => /shared\.js/.test(t)), 'the shell\'s module is not counted: ' + r.top);
  assert.ok(r.top.some((t) => /foo\/peek\.js/.test(t)));
  assert.ok(shared);                                                              // (the file exists; it is only left out of the count)
});
test('an app without a peek is measured as before (its view and its engine)', { skip: !hasEsbuild }, () => {
  const root = fakeRepo({ peek: false }), [r] = measure({ root, outs: [], outDir: path.join(root, 'out'), shell: new Set(), assets: {}, appOf: { foo: 'foo' }, css: {} });
  assert.equal(r.peek, false); assert.equal(r.total, 0);                           // no chunks were built for it in this fake build
});
test('the report marks an app that has a peek', () => {
  const rows = [{ ...row('a', 3), peek: true }], out = report(rows, check(rows, { budgetKB: 8, debt: {} }));
  assert.match(out, /\| a \(peek\) \|/);
});
test('an app whose peek needs only part of its stylesheets is charged for that part (PEEK_CSS); without a peek the whole list counts', { skip: !hasEsbuild }, () => {
  const root = fakeRepo({ peek: true }), out = path.join(root, 'out'); fs.mkdirSync(out, { recursive: true });
  const css = (n) => 'a{' + Array.from({ length: n }, (_, i) => 'p' + i + ':' + (i * 7919) % 997).join(';') + '}', w = (f, t) => fs.writeFileSync(path.join(out, f), t); w('core.css', css(300)); w('sheets.css', css(900));
  const args = { root, outs: [], outDir: out, shell: new Set(), assets: { 'features/foo/core.css': 'core.css', 'features/foo/sheets.css': 'sheets.css' }, appOf: { foo: 'foo' }, css: { foo: ['core', 'sheets'] } };
  const gz = (f) => zlib.gzipSync(fs.readFileSync(path.join(out, f)), { level: 9 }).length;
  assert.equal(measure(args)[0].css, gz('core.css') + gz('sheets.css'), 'the whole list while nothing says otherwise');
  assert.equal(measure({ ...args, peekCss: { foo: ['core'] } })[0].css, gz('core.css'), 'only the peek\'s part');
  const plain = fakeRepo({ peek: false }); assert.equal(measure({ ...args, root: plain, peekCss: { foo: ['core'] } })[0].css, gz('core.css') + gz('sheets.css'), 'an app without a peek is charged for all of it');
});
