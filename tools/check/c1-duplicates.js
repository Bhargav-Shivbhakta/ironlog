// C-1: no duplicate helpers. A function name defined in 2+ files outside core/ is a duplicate.
// Finds: function x(, const/let/var x = function|(...)=>|async, window.x = function|=>, x: function(.
const L = require('./lib');

const DEFS = [
  /\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/g,
  /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/g,
  /\bwindow\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/g,
  /[{,]\s*([A-Za-z_$][\w$]*)\s*:\s*(?:async\s+)?function\b/g,
];
// Helper families named in C-1; shown first so the most important duplicates stand out.
const FAMILY = /esc|html|date|day|week|month|fmt|format|pad|toast|profile|picker|who|sign|auth|login|fire|store|save|load|db|doc|uid|id\b|clamp|round/i;

function names(text) {
  const s = new Set();
  for (const re of DEFS) for (const m of text.matchAll(re)) s.add(m[1]);
  return s;
}

module.exports = {
  rule: 'C-1', title: 'Duplicate helpers', browser: false,
  async run({ cfg }) {
    const c = cfg.checks['C-1'];
    const files = L.newAppCode().filter(f => L.matches(f, c.include) && !L.inFolder(f, 'core'));
    const where = new Map();
    for (const f of files) for (const n of names(L.read(f))) {
      if (n.length < c.minNameLength || c.ignoreNames.includes(n)) continue;
      if (!where.has(n)) where.set(n, []);
      where.get(n).push(f);
    }
    const dups = [...where].filter(([, fs]) => fs.length > 1)
      .map(([n, fs]) => [n, fs.length, FAMILY.test(n) ? 'helper' : '', fs.join(', ')])
      .sort((a, b) => (b[2] ? 1 : 0) - (a[2] ? 1 : 0) || b[1] - a[1] || a[0].localeCompare(b[0]));
    const perFile = new Map();
    for (const d of dups) for (const f of d[3].split(', ')) perFile.set(f, (perFile.get(f) || 0) + 1);
    const top = [...perFile].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, n]) => `${f} ${n}`).join('; ');
    return L.result(module.exports, { scoped: L.appCode(),
      pass: dups.length === 0, total: dups.length,
      summary: `${dups.length} function names defined in 2+ files outside core/ (${dups.filter(d => d[2]).length} look like shared helpers)`,
      head: ['name', 'files', 'kind', 'where'],
      rows: dups.map(d => { const f = d[3].split(', '); return [d[0], d[1], d[2], f.slice(0, 4).join(', ') + (f.length > 4 ? `, +${f.length - 4}` : '')]; }),
      notes: top ? ['most duplicates per file: ' + top] : [],
    });
  },
};
L.cli(module);
