// X-1: text contrast (4.5:1, or 3:1 for large text), using real pixels. Reuses tools/test/contrast.js as-is
// (run as a child process, with the profile button picked) for every page in config "pages" at checks["X-1"].widths.
const L = require('./lib');
const cp = require('child_process'), path = require('path');

function runContrast(page, w, who) {
  return new Promise(res => {
    cp.execFile(process.execPath, [path.join(L.ROOT, 'tools/test/contrast.js'), page, String(w), who],
      { cwd: L.ROOT, env: process.env, maxBuffer: 16e6, timeout: 120000 }, (err, out, errOut) => res({ err, out: out || '', errOut: errOut || '' }));
  });
}

module.exports = {
  rule: 'X-1', title: 'Contrast', browser: true,
  async run({ cfg, flags }) {
    const c = cfg.checks['X-1'];
    const rows = [], notes = [];
    let total = 0, broken = 0;
    for (const page of L.expandPages(cfg.pages)) for (const w of c.widths) {
      const r = await runContrast(page, w, cfg.profile);
      const m = r.out.match(/low-contrast:\s*(\d+)/);
      if (!m) {
        broken++;
        const why = /install pngjs/.test(r.out) ? 'pngjs missing (npm i -g pngjs, NODE_PATH=$(npm root -g))' : (r.errOut || r.out || String(r.err)).split('\n')[0].slice(0, 120);
        rows.push([page, w, 'error', why]);
        continue;
      }
      const n = +m[1];
      total += n;
      const lines = r.out.split('\n').filter(l => /^\s+\d+\.\d+ /.test(l)).map(l => l.trim());
      const worst = lines.slice(0, 1).map(l => l.replace(/".*$/, '').trim()).join('');
      const small = lines.filter(l => parseFloat(l.split(' ')[1]) < 13).length;
      rows.push([page, w, n, n ? `lowest ${worst}; ${small} of the listed below 13px` : '']);
      if (flags.verbose) lines.slice(0, 10).forEach(l => notes.push(`${page} ${w}: ${l}`));
    }
    rows.sort((a, b) => (+b[2] || 0) - (+a[2] || 0));
    return L.result(module.exports, {
      pass: total === 0 && broken === 0, total: total + broken,
      summary: `${total} low-contrast texts over ${rows.length - broken} page/width runs${broken ? `; ${broken} runs failed` : ''} (profile ${cfg.profile})`,
      head: ['page', 'width', 'low contrast', 'detail'], rows, notes,
    });
  },
};
L.cli(module);
