// D-2: only data/ modules touch Firestore. Counts collection( / doc( / collectionGroup( calls per file
// outside the allowed folders (config checks["D-2"].allowed, default data/**).
// Scope (D-2 and docs/DATA-MODEL.md): the rule is about the app's own code, where data/ is the one door to Firestore.
// Also allowed (config "allowed"): tests (the rules tests must name paths to test them), functions/ (server code on the
// admin SDK, deployed on its own, so it cannot import data/; DATA-MODEL says it is reviewed separately), src/migration
// (admin converters) and vendor/ (the SDK itself). "localReaders" are files where doc( is a local function or a word in
// a comment, not Firestore: listed one by one, with the reason.
const L = require('./lib');
const CALL = /(?<![\w$])(collection|collectionGroup|doc)\s*\(/g;

module.exports = {
  rule: 'D-2', title: 'Firestore access outside data/', browser: false,
  async run({ cfg }) {
    const c = cfg.checks['D-2'];
    const rows = [];
    for (const f of L.newAppCode()) {
      if (!/\.(js|html)$/.test(f) || L.matches(f, c.allowed) || c.localReaders[f] || (c.bridges || {})[f]) continue;
      const t = L.read(f);
      const n = { collection: 0, collectionGroup: 0, doc: 0 };
      for (const m of t.matchAll(CALL)) {
        // skip definitions like "function doc(" (the calls to it are counted)
        if (/function\s*$/.test(t.slice(Math.max(0, m.index - 12), m.index))) continue;
        n[m[1]]++;
      }
      const sum = n.collection + n.collectionGroup + n.doc;
      if (sum) rows.push([f, n.collection + n.collectionGroup, n.doc, sum]);
    }
    rows.sort((a, b) => b[3] - a[3]);
    const total = rows.reduce((s, r) => s + r[3], 0);
    return L.result(module.exports, { scoped: L.appCode(),
      pass: total === 0, total,
      summary: `${total} Firestore path calls in ${rows.length} files outside data/`,
      head: ['file', 'collection(', 'doc(', 'total'], rows,
      notes: Object.entries(L.cfg.checks['D-2'].bridges || {}).map(([f, why]) => `not counted, ${f}: ${why}`),
    });
  },
};
L.cli(module);
