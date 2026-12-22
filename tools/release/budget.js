// First-paint budget per widget (S rules: Today <= 150 KB, a door <= 80 KB). A widget on the first screen should cost only its view code plus a small read model:
// never its whole engine. This measures what the shell actually downloads to draw a widget's first body, from the esbuild metafile:
//   view   = features/<app>/register.js (and anything the loader in features/integration/loaders.js imports with it) and its static imports, minus the shell
//   engine = the app's engine entry in hub-core.js (h.engine(app)) and its static imports, minus the shell
//   css    = the app's own stylesheets (lazy.js CSS); an app whose peek needs only part of them lists that part in lazy.js PEEK_CSS (the rest links with the full app)
// An app that ships a peek (features/<app>/peek.js: a small view + a small read model, drawn first; the full widget and engine load on idle or the first tap)
// is measured by its peek alone: view = the peek and its static imports, engine = 0 (the engine is not part of the first paint). While nothing imports the peek
// yet (lazy.js `peeks` not wired), the peek is bundled on its own by esbuild with everything the shell already carries left out, which is what the chunk would weigh.
// Sizes are gzip of each built chunk (a shared chunk counts fully for every app that needs it: that is what a visit to that app downloads).
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const gz = (b) => zlib.gzipSync(b, { level: 9 }).length;

// the dynamic imports of each section of a source file (sections start at lines matching `start`, e.g. "  async training(h, registry, c)")
function sections(src, start) {
  const marks = [...src.matchAll(start)].map((m) => ({ name: m[1], at: m.index })); const out = {};
  marks.forEach((m, i) => { const body = src.slice(m.at, i + 1 < marks.length ? marks[i + 1].at : src.length); out[m.name] = [...body.matchAll(/import\(\s*['"](\.[^'"]+)['"]\s*\)/g)].map((x) => x[1]); });
  return out;
}
function loadEsbuild(root) {
  for (const p of ['esbuild', '/opt/npm-tools/node_modules/esbuild', path.join(root || '.', 'node_modules/esbuild'), ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean).map((d) => path.join(d, 'esbuild'))]) { try { return require(p); } catch { /* next */ } }
  try { return require(path.join(require('child_process').execSync('npm root -g', { encoding: 'utf8' }).trim(), 'esbuild')); } catch { return null; }
}
// the gzip size and the modules of a peek bundled alone; `skip` = absolute paths the shell's chunks already contain (not counted)
function bundlePeek(root, app, skip, esbuild) {
  const out = path.join(require('os').tmpdir(), 'peek-out'), r = esbuild.buildSync({ entryPoints: [path.join(root, 'features', app, 'peek.js')], bundle: true, splitting: true, minify: true, write: false, metafile: true, format: 'esm', target: 'es2022', legalComments: 'none', logLevel: 'silent', external: skip, outdir: out, absWorkingDir: root });
  const files = new Map(r.outputFiles.map((f) => [path.relative(out, f.path).split(path.sep).join('/'), f])), outs = r.metafile.outputs, key = (f) => 'tmp/' + f;
  const entry = [...files.keys()].find((f) => outs[Object.keys(outs).find((k) => k.endsWith(f))].entryPoint), seen = new Set(), mods = {};
  const walk = (f) => { if (seen.has(f)) return; seen.add(f); const m = outs[Object.keys(outs).find((k) => k.endsWith('/' + f) || k === f)]; for (const [inp, x] of Object.entries(m.inputs)) mods[inp] = (mods[inp] || 0) + x.bytesInOutput; for (const i of m.imports) if (i.kind === 'import-statement' && files.has(path.posix.basename(i.path))) walk(path.posix.basename(i.path)); };
  walk(entry);                                       // the entry and the chunks it imports at once; a dynamic import() (the laptop-only part) is a later chunk and not counted
  return { bytes: [...seen].reduce((t, f) => t + gz(Buffer.from(files.get(f).contents)), 0), mods };
}
function measure({ root, outs, outDir, shell, assets, appOf, css, peekCss = {}, top = 6 }) {
  const byFile = new Map(outs.map((o) => [o.file, o])), sizeOf = (f) => gz(fs.readFileSync(path.join(outDir, f)));
  const norm = (p) => p.replace(/^.*?(?=assets\/)/, '');
  const entryOf = (spec, from) => { const abs = path.relative(root, path.resolve(path.dirname(path.join(root, from)), spec)).split(path.sep).join('/'); return outs.find((o) => o.m.entryPoint === abs) || null; };
  const closure = (o, into) => { if (!o || into.has(o.file) || shell.has(o.file)) return; into.add(o.file); for (const i of o.m.imports) if (i.kind === 'import-statement') closure(byFile.get(norm(i.path)), into); };
  const lazySrc = fs.readFileSync(path.join(root, 'features/integration/loaders.js'), 'utf8'), hubSrc = fs.readFileSync(path.join(root, 'features/integration/hub-core.js'), 'utf8');
  const esbuild = loadEsbuild(root), shellInputs = [...shell].flatMap((f) => (byFile.get(f) ? Object.keys(byFile.get(f).m.inputs) : [])).filter((i) => /\.js$/.test(i)).map((i) => path.join(root, i));
  const views = sections(lazySrc, /^  async (\w+)\(h, registry, c\)/gm), engines = sections(hubSrc, /^    async (\w+)\(\) \{/gm), rows = [];
  for (const app of Object.keys(views)) {
    const vset = new Set(), eset = new Set();
    const hasPeek = fs.existsSync(path.join(root, 'features', app, 'peek.js')), peekChunk = hasPeek ? entryOf('./' + app + '/peek.js', 'features/x.js') : null;
    for (const s of views[app]) closure(entryOf(s, 'features/integration/loaders.js'), vset);
    for (const s of engines[app] || []) closure(entryOf(s, 'features/integration/hub-core.js'), eset);
    let alone = null;
    if (hasPeek) { vset.clear(); eset.clear(); if (peekChunk) closure(peekChunk, vset); else if (esbuild) alone = bundlePeek(root, app, shellInputs, esbuild); }   // a peek replaces the full view and the engine
    for (const f of vset) eset.delete(f);                                                 // a chunk both need is counted once, under view
    const cssKB = ((hasPeek && peekCss[app]) || css[app] || []).reduce((t, f) => { const a = assets[`features/${app}/${f}.css`]; return t + (a ? sizeOf(a) : 0); }, 0);
    const sum = (set) => [...set].reduce((t, f) => t + sizeOf(f), 0), v = alone ? alone.bytes : sum(vset), e = sum(eset);
    const mods = alone ? { ...alone.mods } : {}; for (const f of [...vset, ...eset]) for (const [inp, m] of Object.entries(byFile.get(f).m.inputs)) if (/^(features|engines|data|core)\//.test(inp)) mods[inp] = (mods[inp] || 0) + m.bytesInOutput;
    for (const k of Object.keys(mods)) if (!/^(features|engines|data|core)\//.test(k)) delete mods[k];
    const chunks = [...vset, ...eset].map((f) => ({ file: f, gz: sizeOf(f), modules: Object.entries(byFile.get(f).m.inputs).filter(([k]) => /^(features|engines|data|core)\//.test(k)).map(([k, m]) => k + ' ' + m.bytesInOutput).sort((a, b) => b.split(' ')[1] - a.split(' ')[1]) }));       // dist/widget-budget.json: what each chunk of the first paint holds
    rows.push({ app, peek: hasPeek, chunks, widgets: Object.keys(appOf).filter((t) => appOf[t] === app), view: v, engine: e, css: cssKB, total: v + e + cssKB, files: vset.size + eset.size, top: Object.entries(mods).sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, b]) => `${k} (${(b / 1024).toFixed(1)} KB min)`) });
  }
  return rows.sort((a, b) => b.total - a.total);
}
// ratchet: an app may not exceed the budget, or its recorded debt if it has one (debts only go down: tools/release/widget-budget.json)
function check(rows, spec) {
  const limit = (spec.budgetKB || 8) * 1024, debt = spec.debt || {};
  const over = rows.filter((r) => r.total > limit), fail = rows.filter((r) => r.total > Math.max(limit, (debt[r.app] || 0) * 1024 + 256));
  return { over, fail, limit };
}
const kb = (n) => (n / 1024).toFixed(1);
function report(rows, { over, fail, limit }) {
  const L = [`Widget first-paint budget: ${kb(limit)} KB gzip per widget (view code + read model; engines, sheets and automations load on first tap or idle)`, '| App | Widgets | View KB | Engine KB | CSS KB | Total KB | Over by |', '|---|---|--:|--:|--:|--:|--:|'];
  for (const r of rows) L.push(`| ${r.app}${r.peek ? ' (peek)' : ''} | ${r.widgets.join(', ')} | ${kb(r.view)} | ${kb(r.engine)} | ${kb(r.css)} | ${kb(r.total)} | ${r.total > limit ? kb(r.total - limit) : '-'} |`);
  L.push(`${over.length} of ${rows.length} apps are over the budget; ${fail.length} are over their recorded debt (the build fails for those).`);
  for (const r of fail) L.push(`  FAIL ${r.app}: ${kb(r.total)} KB (heaviest modules: ${r.top.join('; ')})`);
  return L.join('\n');
}
module.exports = { measure, check, report };
