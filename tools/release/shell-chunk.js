// The shell as one chunk (tools/release/build.js step 1a). `roots` are the modules every door loads before its first screen; their static imports are the shell.
// esbuild writes two modules into one file only when the same entry points reach them, so every entry is made to reach all of the shell:
//   every source module outside the shell, and doors/boot.js, gets `import 'virtual:shell'` added (a side-effect import of the whole shell);
//   an import() of a shell module goes to a small stand-in that re-exports it and imports the barrel (no import cycle inside the shell).
// Importing what is already loaded runs nothing again.
'use strict';
const fs = require('fs'), path = require('path');
const NAME = 'virtual:shell';
module.exports = async function shellChunk(esbuild, root, roots) {
  const meta = (await esbuild.build({ absWorkingDir: root, entryPoints: roots, bundle: true, splitting: true, format: 'esm', target: 'es2022', outdir: 'unused', write: false, metafile: true, logLevel: 'silent', plugins: [{ name: 'no-tests', setup(b) { b.onLoad({ filter: /\.test\.js$/ }, () => ({ contents: 'export {}', loader: 'js' })); } }] })).metafile;
  const closure = new Set(), walk = (f) => { if (closure.has(f)) return; closure.add(f); for (const i of meta.inputs[f].imports) if (i.kind === 'import-statement' && meta.inputs[i.path]) walk(i.path); };
  roots.forEach(walk);
  const abs = [...closure].map((f) => path.join(root, f)), inShell = new Set(abs), entry = path.join(root, roots[0]), q = JSON.stringify;
  return { name: 'shell-chunk', setup(b) {
    b.onResolve({ filter: /^virtual:shell$/ }, () => ({ path: NAME, namespace: 'shell', sideEffects: true }));
    b.onLoad({ filter: /.*/, namespace: 'shell' }, () => ({ contents: abs.map((f) => `import ${q(f)};`).join('\n'), resolveDir: root, loader: 'js' }));
    b.onResolve({ filter: /^\.\.?\// }, (a) => { if (a.kind !== 'dynamic-import') return null; const to = path.resolve(a.resolveDir, a.path); return inShell.has(to) ? { path: to, namespace: 'stand-in', sideEffects: true } : null; });
    b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (a) => ({ contents: `export * from ${q(a.path)};\n` + (/^export default\b/m.test(fs.readFileSync(a.path, 'utf8')) ? `export { default } from ${q(a.path)};\n` : '') + `import ${q(NAME)};\n`, resolveDir: path.dirname(a.path), loader: 'js' }));
    b.onLoad({ filter: /\.js$/ }, (a) => {
      if (a.namespace !== 'file' || a.path.endsWith('.test.js') || (inShell.has(a.path) && a.path !== entry) || !a.path.startsWith(root + path.sep) || /[\\/](node_modules|vendor)[\\/]/.test(a.path)) return null;
      return { contents: fs.readFileSync(a.path, 'utf8') + `\n;import ${q(NAME)};\n`, loader: 'js' };
    });
  } };
};
