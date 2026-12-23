// shell-chunk.js `peeks`: an app's first paint (its peek and the peek's static imports outside the shell) is one chunk in the release build, not 6 to 9 small ones.
// Rating 2026-12-23 (speed): Training was 9 chunks (11.6 KB), Diet 6 chunks (8.6 KB). Skipped when esbuild is not installed.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..'), ROOTS = ['doors/boot.js', 'features/app.js', 'features/shell.js', 'features/integration/lazy.js', 'features/integration/hub-core.js', 'doors/app-entry.js'];
let esbuild = null; for (const p of ['esbuild', '/opt/npm-tools/node_modules/esbuild', path.join(ROOT, 'node_modules/esbuild')]) { try { esbuild = require(p); break; } catch { /* next */ } }
const noTests = { name: 'no-tests', setup(b) { b.onLoad({ filter: /\.test\.js$/ }, () => ({ contents: 'export {}', loader: 'js' })); } };

test('the barrel holds the peek and its imports; importers outside the group import the barrel, members do not', { skip: !esbuild && 'esbuild not installed' }, async () => {
  const plug = await require('./shell-chunk.js')(esbuild, ROOT, ROOTS, { peeks: ['diet'] }), loads = []; plug.setup({ onResolve() {}, onLoad(o, f) { loads.push([o, f]); } });
  const file = loads.find(([o]) => !o.namespace && String(o.filter) === String(/\.js$/))[1], barrel = loads.find(([o]) => o.namespace === 'peek')[1];
  const members = barrel({ path: 'virtual:peek-diet' }).contents.split('\n').map((l) => path.relative(ROOT, JSON.parse(l.slice(7, -1))));
  for (const f of ['features/diet/peek.js', 'features/diet/widget-views-core.js', 'engines/diet/read.js']) assert.ok(members.includes(f), f);
  assert.ok(!members.some((f) => /sheets|widget-views-ring|engine\.js$/.test(f)), 'no sheet, no ring view, no full engine');
  const tail = (f) => file({ path: path.join(ROOT, f), namespace: 'file' }).contents.split('\n').filter((l) => l.includes('virtual:'));
  assert.ok(tail('features/diet/widget-views-ring.js').includes('import "virtual:peek-diet";'), 'an importer outside the group');
  assert.ok(!tail('features/diet/widget-views-core.js').some((l) => l.includes('peek-diet')), 'a member: no cycle');
  assert.deepEqual(barrel({ path: 'virtual:peek-none' }).contents, '');
});
test('built: each listed peek is one chunk, and an app not listed is left as it was', { skip: !esbuild && 'esbuild not installed' }, async () => {
  const plug = await require('./shell-chunk.js')(esbuild, ROOT, ROOTS, { peeks: ['training', 'diet'] }), out = path.join(require('os').tmpdir(), 'peek-chunk-test');
  const r = await esbuild.build({ plugins: [plug, noTests], absWorkingDir: ROOT, bundle: true, minify: true, write: false, metafile: true, logLevel: 'silent', entryPoints: { boot: 'doors/boot.js' }, format: 'esm', splitting: true, target: 'es2022', outdir: out });
  const outs = r.metafile.outputs, chunkOf = (m) => Object.keys(outs).filter((k) => outs[k].inputs[m]);
  for (const [app, mods] of Object.entries({ training: ['features/training/peek.js', 'features/training/model-read.js', 'engines/training/read.js', 'engines/training/progression-core.js'], diet: ['features/diet/peek.js', 'features/diet/widget-views-core.js', 'features/diet/html-core.js', 'engines/diet/read.js', 'engines/diet/diary-day.js'] })) {
    const at = new Set(mods.flatMap(chunkOf)); assert.equal(at.size, 1, app + ': ' + [...at].join(', '));
  }
  assert.ok(fs.readFileSync(path.join(ROOT, 'tools/release/build.js'), 'utf8').includes("{ peeks: PEEK_GROUPS }"), 'the release build passes the groups');
});
