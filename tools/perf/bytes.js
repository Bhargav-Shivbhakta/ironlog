#!/usr/bin/env node
/* Static byte budget per door: follows every `import ... from './x.js'` (and import('./x.js') as "lazy") from doors/boot.js and the door's CSS links,
   and reports raw and gzip bytes by folder. Fast (no browser): node tools/perf/bytes.js [--top 15]
   The browser run (tools/perf/profile.js) measures the same thing with real requests; this one shows where the bytes are. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const WITHOUT = process.argv.includes('--without') ? process.argv[process.argv.indexOf('--without') + 1] : null;   // what-if: drop a file (and what only it pulls in)
const ROOT = path.resolve(__dirname, '../..'), top = +(process.argv.includes('--top') ? process.argv[process.argv.indexOf('--top') + 1] : 15);
const gz = (b) => zlib.gzipSync(b, { level: 6 }).length;
function graph(entry) {
  const seen = new Map(), lazy = new Set(), q = [[entry, false]];
  while (q.length) { const [f, isLazy] = q.pop(); if (seen.has(f) || !fs.existsSync(f) || (WITHOUT && f.endsWith(WITHOUT))) continue; const src = fs.readFileSync(f, 'utf8'); seen.set(f, src); if (isLazy) lazy.add(f);
    for (const m of src.matchAll(/(?:import|export)\s+(?:[^'"()]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) { const dyn = !!m[2], rel = m[1] || m[2]; q.push([path.resolve(path.dirname(f), rel), isLazy || dyn]); } }
  return { seen, lazy };
}
const { seen, lazy } = graph(path.join(ROOT, 'doors/boot.js'));
const css = new Set(); for (const html of ['app/index.html', 'app/training/index.html']) for (const m of fs.readFileSync(path.join(ROOT, html), 'utf8').matchAll(/href="([^"]+\.css)"/g)) if (!/^http/.test(m[1])) css.add(path.resolve(ROOT, path.dirname(html), m[1]));
const rows = []; for (const [f, src] of seen) rows.push({ f: path.relative(ROOT, f), raw: Buffer.byteLength(src), gz: gz(Buffer.from(src)), lazy: lazy.has(f) });
for (const f of css) if (fs.existsSync(f)) { const b = fs.readFileSync(f); rows.push({ f: path.relative(ROOT, f), raw: b.length, gz: gz(b), lazy: false }); }
const sum = (a, k) => a.reduce((s, r) => s + r[k], 0), kb = (n) => (n / 1024).toFixed(0);
const eager = rows.filter((r) => !r.lazy);
console.log(`Static graph from doors/boot.js: ${rows.length} files, ${kb(sum(rows, 'raw'))} KB raw / ${kb(sum(rows, 'gz'))} KB gzip (eager ${eager.length} files, ${kb(sum(eager, 'raw'))} KB raw / ${kb(sum(eager, 'gz'))} KB gzip; the rest is import() on demand). Budget 80 KB gzip per door, Today 150.`);
const by = {}; for (const r of eager) { const k = r.f.split('/').slice(0, 2).join('/'); (by[k] = by[k] || { n: 0, raw: 0, gz: 0 }); by[k].n++; by[k].raw += r.raw; by[k].gz += r.gz; }
console.log('\n| Folder (eager) | Files | KB raw | KB gzip |\n|---|--:|--:|--:|'); for (const [k, v] of Object.entries(by).sort((a, b) => b[1].gz - a[1].gz)) console.log(`| ${k} | ${v.n} | ${kb(v.raw)} | ${kb(v.gz)} |`);
console.log(`\nLargest ${top} eager files:\n\n| File | KB raw | KB gzip |\n|---|--:|--:|`); for (const r of eager.sort((a, b) => b.gz - a.gz).slice(0, top)) console.log(`| ${r.f} | ${kb(r.raw)} | ${kb(r.gz)} |`);
