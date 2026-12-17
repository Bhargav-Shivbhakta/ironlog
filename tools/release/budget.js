// First-paint budget per widget (S rules: Today <= 150 KB, a door <= 80 KB). A widget on the first screen should cost only its view code plus a small read model:
// never its whole engine. This measures what the shell actually downloads to draw a widget's first body, from the esbuild metafile:
//   view   = features/<app>/register.js (and anything the loader in features/integration/lazy.js imports with it) and its static imports, minus the shell
//   engine = the app's engine entry in hub-core.js (h.engine(app)) and its static imports, minus the shell
//   css    = the app's own stylesheets (lazy.js CSS)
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
function measure({ root, outs, outDir, shell, assets, appOf, css, top = 6 }) {
  const byFile = new Map(outs.map((o) => [o.file, o])), sizeOf = (f) => gz(fs.readFileSync(path.join(outDir, f)));
  const norm = (p) => p.replace(/^.*?(?=assets\/)/, '');
  const entryOf = (spec, from) => { const abs = path.relative(root, path.resolve(path.dirname(path.join(root, from)), spec)).split(path.sep).join('/'); return outs.find((o) => o.m.entryPoint === abs) || null; };
  const closure = (o, into) => { if (!o || into.has(o.file) || shell.has(o.file)) return; into.add(o.file); for (const i of o.m.imports) if (i.kind === 'import-statement') closure(byFile.get(norm(i.path)), into); };
  const lazySrc = fs.readFileSync(path.join(root, 'features/integration/lazy.js'), 'utf8'), hubSrc = fs.readFileSync(path.join(root, 'features/integration/hub-core.js'), 'utf8');
  const views = sections(lazySrc, /^  async (\w+)\(h, registry, c\)/gm), engines = sections(hubSrc, /^    async (\w+)\(\) \{/gm), rows = [];
  for (const app of Object.keys(views)) {
    const vset = new Set(), eset = new Set();
    for (const s of views[app]) closure(entryOf(s, 'features/integration/lazy.js'), vset);
    for (const s of engines[app] || []) closure(entryOf(s, 'features/integration/hub-core.js'), eset);
    for (const f of vset) eset.delete(f);                                                 // a chunk both need is counted once, under view
    const cssKB = (css[app] || []).reduce((t, f) => { const a = assets[`features/${app}/${f}.css`]; return t + (a ? sizeOf(a) : 0); }, 0);
    const sum = (set) => [...set].reduce((t, f) => t + sizeOf(f), 0), v = sum(vset), e = sum(eset);
    const mods = {}; for (const f of [...vset, ...eset]) for (const [inp, m] of Object.entries(byFile.get(f).m.inputs)) if (/^(features|engines|data|core)\//.test(inp)) mods[inp] = (mods[inp] || 0) + m.bytesInOutput;
    rows.push({ app, widgets: Object.keys(appOf).filter((t) => appOf[t] === app), view: v, engine: e, css: cssKB, total: v + e + cssKB, files: vset.size + eset.size, top: Object.entries(mods).sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, b]) => `${k} (${(b / 1024).toFixed(1)} KB min)`) });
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
  for (const r of rows) L.push(`| ${r.app} | ${r.widgets.join(', ')} | ${kb(r.view)} | ${kb(r.engine)} | ${kb(r.css)} | ${kb(r.total)} | ${r.total > limit ? kb(r.total - limit) : '-'} |`);
  L.push(`${over.length} of ${rows.length} apps are over the budget; ${fail.length} are over their recorded debt (the build fails for those).`);
  for (const r of fail) L.push(`  FAIL ${r.app}: ${kb(r.total)} KB (heaviest modules: ${r.top.join('; ')})`);
  return L.join('\n');
}
module.exports = { measure, check, report };
