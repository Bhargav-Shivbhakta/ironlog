// The shell as one chunk (tools/release/build.js step 1a). `roots` are the modules every door loads before its first screen; their static imports are the shell.
// esbuild writes two modules into one file only when the same entry points reach them, so every entry is made to reach all of the shell:
//   every source module outside the shell, and doors/boot.js, gets `import 'virtual:shell'` added (a side-effect import of the whole shell);
//   an import() of a shell module goes to a small stand-in that re-exports it and imports the barrel (no import cycle inside the shell).
// Importing what is already loaded runs nothing again.
// `peeks` (optional, app names): the same for each app's peek (features/<app>/peek.js), so the first paint of a widget is ONE chunk, not 6 to 9 small ones each gzipped
// alone (less to download and one request on a slow line). The peek's static imports outside the shell are its group; every module outside the group that imports a
// member gets `import 'virtual:peek-<app>'` added, and an import() of a member goes to a stand-in that also imports it, so every entry that reaches one member reaches all.
// A module two groups share is left to esbuild (it gets its own chunk). Members get nothing added (no import cycle inside a group).
'use strict';
const fs = require('fs'), path = require('path');
const NAME = 'virtual:shell';
module.exports = async function shellChunk(esbuild, root, roots, { peeks = [] } = {}) {
  const peekRoots = peeks.map((a) => `features/${a}/peek.js`).filter((f) => fs.existsSync(path.join(root, f)));
  const meta = (await esbuild.build({ absWorkingDir: root, entryPoints: [...roots, ...peekRoots], bundle: true, splitting: true, format: 'esm', target: 'es2022', outdir: 'unused', write: false, metafile: true, logLevel: 'silent', plugins: [{ name: 'no-tests', setup(b) { b.onLoad({ filter: /\.test\.js$/ }, () => ({ contents: 'export {}', loader: 'js' })); } }] })).metafile;
  const closure = new Set(), walk = (f) => { if (closure.has(f)) return; closure.add(f); for (const i of meta.inputs[f].imports) if (i.kind === 'import-statement' && meta.inputs[i.path]) walk(i.path); };
  roots.forEach(walk);
  const abs = [...closure].map((f) => path.join(root, f)), inShell = new Set(abs), entry = path.join(root, roots[0]), q = JSON.stringify;
  // the peek groups: app -> absolute paths of its members (outside the shell); a module in two groups belongs to neither
  const group = new Map(), owner = new Map();
  for (const f of peekRoots) { const app = f.split('/')[1], set = new Set(), w = (x) => { if (set.has(x) || closure.has(x) || !/\.js$/.test(x)) return; set.add(x); for (const i of meta.inputs[x].imports) if (i.kind === 'import-statement' && meta.inputs[i.path]) w(i.path); }; w(f); group.set(app, set); }
  for (const [app, set] of group) for (const x of set) owner.set(x, owner.has(x) ? null : app);
  for (const [x, app] of owner) if (!app) owner.delete(x); else owner.set(x, app);
  const members = new Map(); for (const [x, app] of owner) { const a = path.join(root, x); members.set(a, app); }
  const barrels = Object.fromEntries([...group.keys()].map((app) => [app, [...members].filter(([, g]) => g === app).map(([a]) => a)]));
  const peekOf = (file, src) => { const out = new Set(); for (const m of src.matchAll(/(?:^|[;\n}])\s*(?:import|export)\b[^'"`;]*?from\s*['"](\.{1,2}\/[^'"]+)['"]|(?:^|[;\n])\s*import\s*['"](\.{1,2}\/[^'"]+)['"]/g)) { const t = path.resolve(path.dirname(file), m[1] || m[2]); const g = members.get(t); if (g && members.get(file) !== g) out.add(g); } return [...out]; };
  return { name: 'shell-chunk', setup(b) {
    b.onResolve({ filter: /^virtual:shell$/ }, () => ({ path: NAME, namespace: 'shell', sideEffects: true }));
    b.onLoad({ filter: /.*/, namespace: 'shell' }, () => ({ contents: abs.map((f) => `import ${q(f)};`).join('\n'), resolveDir: root, loader: 'js' }));
    b.onResolve({ filter: /^virtual:peek-\w+$/ }, (a) => ({ path: a.path, namespace: 'peek', sideEffects: true }));
    b.onLoad({ filter: /.*/, namespace: 'peek' }, (a) => ({ contents: (barrels[a.path.slice('virtual:peek-'.length)] || []).map((f) => `import ${q(f)};`).join('\n'), resolveDir: root, loader: 'js' }));
    b.onResolve({ filter: /^\.\.?\// }, (a) => { if (a.kind !== 'dynamic-import') return null; const to = path.resolve(a.resolveDir, a.path); return inShell.has(to) || members.has(to) ? { path: to, namespace: 'stand-in', sideEffects: true } : null; });
    b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (a) => ({ contents: `export * from ${q(a.path)};\n` + (/^export default\b/m.test(fs.readFileSync(a.path, 'utf8')) ? `export { default } from ${q(a.path)};\n` : '') + `import ${q(NAME)};\n` + (members.has(a.path) ? `import ${q('virtual:peek-' + members.get(a.path))};\n` : ''), resolveDir: path.dirname(a.path), loader: 'js' }));
    b.onLoad({ filter: /\.js$/ }, (a) => {
      if (a.namespace !== 'file' || a.path.endsWith('.test.js') || (inShell.has(a.path) && a.path !== entry) || !a.path.startsWith(root + path.sep) || /[\\/](node_modules|vendor)[\\/]/.test(a.path)) return null;
      const src = fs.readFileSync(a.path, 'utf8'), pk = peekOf(a.path, src).map((g) => `import ${q('virtual:peek-' + g)};\n`).join('');
      return { contents: src + `\n;import ${q(NAME)};\n` + pk, loader: 'js' };
    });
  } };
};
