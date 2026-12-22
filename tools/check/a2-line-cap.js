// A-2: no file over 400 lines (HTML, JS, CSS). Limit, include and exclude globs in config.json checks["A-2"].
const L = require('./lib');
module.exports = {
  rule: 'A-2', title: 'Line cap', browser: false,
  async run({ cfg }) {
    const c = cfg.checks['A-2'];
    const all = L.listFiles(c.include, c.exclude), files = all.filter(L.inScope);
    const over = [];
    for (const f of files) {
      const n = L.read(f).split('\n').length - (L.read(f).endsWith('\n') ? 1 : 0);
      if (n > c.maxLines) over.push([f, n]);
    }
    over.sort((a, b) => b[1] - a[1]);
    const excess = over.reduce((s, r) => s + r[1], 0);
    return L.result(module.exports, { scoped: all,
      pass: over.length === 0, total: over.length,
      summary: `${over.length} of ${files.length} files over ${c.maxLines} lines (${excess} lines in them)`,
      head: ['file', 'lines'], rows: over,
    });
  },
};
L.cli(module);
