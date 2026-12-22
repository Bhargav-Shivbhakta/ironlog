// The release build (tools/release/build.js): runs it into a temp folder and checks what it promises. Needs esbuild (npm i -D esbuild); skipped without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const REPO = path.resolve(new URL('../..', import.meta.url).pathname), OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-dist-'));
let ok = true; try { execFileSync('node', [path.join(REPO, 'tools/release/build.js'), '--out', OUT], { stdio: 'pipe' }); } catch (e) { ok = /esbuild not found/.test(String(e.stderr)) ? false : (() => { throw e; })(); }
const M = ok ? JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8')) : null, t = (n, f) => test(n, { skip: !ok && 'esbuild is not installed' }, f);

t('every door page points at hashed files that exist, with one module entry', () => {
  for (const d of ['index.html', ...['training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge'].map((x) => x + '/index.html')]) {
    const dir = path.join(OUT, 'app', path.dirname(d)), h = fs.readFileSync(path.join(OUT, 'app', d), 'utf8');
    const refs = [...h.matchAll(/(?:href|src)="((?:\.\.?\/)[^"]+)"/g)].map((m) => m[1]); assert.ok(refs.length >= 3, d);
    for (const r of refs) assert.ok(fs.existsSync(path.resolve(dir, r)), `${d} -> ${r}`);
    assert.equal((h.match(/<script type="module"/g) || []).length, 1, d); assert.match(h, /index-[A-Z0-9]{8}\.css/); assert.ok(!/doors\/boot\.js/.test(h));
  }
});
t('the shell carries no app engine: an app opens only when its widget is drawn', () => {
  const eager = [...M.eager, ...M.hub, ...M.today].map((f) => fs.readFileSync(path.join(OUT, f), 'utf8')).join('\n');
  for (const needle of ['Greek yogurt', 'training.media']) assert.ok(!eager.includes(needle), `"${needle}" (sample data / Training engine) must not be in the shell JS`);
});
t('the shell stays inside the door budget: eager JS + kit CSS + Today CSS <= 80 KB gzip; with the hub, the precision look and the icon sprite <= 86.5 KB (was 85: the boot is split in three scripts so none runs over 50 ms on a phone, which costs about 1 KB of compression) (a guard: the budget of 80 KB including a door and its first widget is not met yet)', () => {
  const sizes = Object.fromEntries(M.files.map((f) => [f.f, f.gz])), sum = (a) => a.reduce((s, f) => s + sizes[f], 0) / 1024;
  const bare = sum([...M.eager, M.assets['design/kit/index.css'], M.assets['features/today/today.css']]), withHub = bare + sum([...M.hub, M.assets['look:precision'], M.assets['design/kit/icons.svg']]);
  assert.ok(bare <= 80, 'bare shell ' + bare.toFixed(1) + ' KB'); assert.ok(withHub <= 86.5, 'with hub and icons ' + withHub.toFixed(1) + ' KB');
});
t('the map written into each page names every feature stylesheet by its hashed file; the flat copies for new URL(import.meta.url) exist', () => {
  assert.ok(Object.keys(M.assets).some((k) => k === 'features/training/training.css')); for (const [k, v] of Object.entries(M.assets)) assert.ok(fs.existsSync(path.join(OUT, v)), k);
  for (const f of ['training.css', 'chores.css']) assert.ok(fs.existsSync(path.join(OUT, 'assets', f)), f);
  // unique by path: two features may share a file name (laptop.css); each still gets its own flat copy, holding its own file
  const { flatNames } = createRequire(import.meta.url)('./css.js'), feats = Object.keys(M.assets).filter((k) => /^features\/.*\.css$/.test(k)), flat = flatNames(feats);
  for (const f of feats) assert.equal(fs.readFileSync(path.join(OUT, 'assets', flat[f]), 'utf8'), fs.readFileSync(path.join(OUT, M.assets[f]), 'utf8'), f + ' -> ' + flat[f]);
});
t('the service worker lists the shell exactly and its version follows the files', () => {
  const sw = fs.readFileSync(path.join(OUT, 'app/sw.js'), 'utf8'), m = sw.match(/const PRECACHE = (\[.*?\]);/), list = JSON.parse(m[1]);
  assert.deepEqual(list, M.shell); for (const f of list) assert.ok(fs.existsSync(path.join(OUT, f)), f); assert.ok(sw.includes(`const VERSION = '${M.version}'`)); assert.ok(list.includes(M.entry));
});
t('names carry a content hash and the bundle is minified (gzip of the entry under 50 KB)', () => {
  assert.match(M.entry, /boot-[A-Z0-9]{8}\.js$/); assert.ok(zlib.gzipSync(fs.readFileSync(path.join(OUT, M.entry))).length < 50 * 1024);
});
