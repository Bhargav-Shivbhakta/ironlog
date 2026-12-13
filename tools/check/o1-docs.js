// O-1: the generated system map matches the code. Copies the working tree (without .git) to a temp folder, runs the
// generator there (config checks["O-1"].generator), and compares its output folder with the committed one.
// Lines matching ignoreLine (the "_Generated on <date>" stamp) are ignored. The real docs are never touched.
const L = require('./lib');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');

const norm = (t, ign) => t.split('\n').filter(l => !ign.test(l)).join('\n').trimEnd();

module.exports = {
  rule: 'O-1', title: 'Docs regenerated', browser: false,
  async run({ cfg }) {
    const c = cfg.checks['O-1'];
    const ign = new RegExp(c.ignoreLine);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hubcheck-o1-'));
    try {
      for (const f of L.allFiles()) {
        if (f.startsWith(c.output + '/')) continue; // generate from scratch, so stale extra pages show up too
        const dst = path.join(tmp, f);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(path.join(L.ROOT, f), dst);
      }
      try {
        cp.execFileSync('python3', [path.join(tmp, c.generator)], { cwd: tmp, encoding: 'utf8', stdio: 'pipe' });
      } catch (e) {
        return L.result(module.exports, { pass: false, total: 1, summary: 'generator failed: ' + String(e.stderr || e.message).split('\n').filter(Boolean).pop() });
      }
      const gen = path.join(tmp, c.output), cur = path.join(L.ROOT, c.output);
      const list = d => fs.existsSync(d) ? fs.readdirSync(d).filter(n => fs.statSync(path.join(d, n)).isFile()).sort() : [];
      const names = [...new Set([...list(gen), ...list(cur)])].sort();
      const rows = [];
      for (const n of names) {
        const a = fs.existsSync(path.join(cur, n)) ? fs.readFileSync(path.join(cur, n), 'utf8') : null;
        const b = fs.existsSync(path.join(gen, n)) ? fs.readFileSync(path.join(gen, n), 'utf8') : null;
        if (a === null) { rows.push([n, 'missing in docs (generator makes it)', '']); continue; }
        if (b === null) { rows.push([n, 'stale (generator no longer makes it)', '']); continue; }
        if (norm(a, ign) === norm(b, ign)) continue;
        const A = norm(a, ign).split('\n'), B = norm(b, ign).split('\n');
        const setA = new Set(A), setB = new Set(B);
        const added = B.filter(l => !setA.has(l)).length, removed = A.filter(l => !setB.has(l)).length;
        rows.push([n, 'differs', `+${added} / -${removed} lines`]);
      }
      return L.result(module.exports, {
        pass: rows.length === 0, total: rows.length,
        summary: rows.length ? `${rows.length} of ${names.length} system-map pages out of date; run python3 ${c.generator}` : `all ${names.length} system-map pages match the code`,
        head: ['page', 'state', 'change'], rows,
        notes: ['the generator also reads tools/docs/firestore-trace.json; re-run node tools/docs/trace_firestore.js when data access changes (not checked here)'],
      });
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  },
};
L.cli(module);
