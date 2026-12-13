// S-4: Firebase reads to open an app <= budget (checks["S-1"].readBudget). Opens each page in config "pages" at
// 1440 px, picks the profile, waits, and counts reads (R) and writes (W) in the Firebase stub's window.__fsLog in
// every frame. With an empty database a listener counts as one read; real reads scale with documents returned.
// Also reports the own code the browser really fetched (all frames), to compare with the static S-1/S-2 count.
const L = require('./lib');
const path = require('path');

module.exports = {
  rule: 'S-4', title: 'Firestore reads on open', browser: true,
  async run({ cfg }) {
    const c = cfg.checks['S-1'];
    const rows = [];
    let over = 0;
    for (const page of L.expandPages(cfg.pages)) {
      const { b, p } = await L.open(page, { width: 1440, height: 900 }, false);
      try {
        await L.pickProfile(p);
        await p.waitForTimeout(1500);
        const log = await L.inFrames(p, () => (window.__fsLog || []).slice());
        const urls = await L.inFrames(p, () => [location.href, ...performance.getEntriesByType('resource').map(e => e.name)]);
        const files = new Set();
        for (const u of urls) {
          const x = new URL(u);
          if (x.host !== 'hub.test' || !/\.(js|css|html)$/.test(x.pathname)) continue;
          const f = path.posix.normalize(decodeURIComponent(x.pathname).replace(/^\//, ''));
          if (L.exists(f)) files.add(f);
        }
        const kb = [...files].reduce((s, f) => s + L.bytes(f), 0) / 1024;
        const reads = log.filter(l => l.startsWith('R ')).length, writes = log.filter(l => l.startsWith('W ')).length;
        // store = the path below users/<uid>/ (first two parts), e.g. apps/hub, hub-profiles/<id>
        const paths = new Set(log.filter(l => l.startsWith('R ')).map(l => { const s = l.slice(2).split('/'); return (s[0] === 'users' ? s.slice(2, 3) : s.slice(0, 1)).join('/'); }));
        if (reads > c.readBudget) over++;
        const kbBudget = c.todayPages.includes(page) ? c.todayBudgetKB : c.landingBudgetKB;
        rows.push([page, reads, writes, c.readBudget, reads <= c.readBudget ? 'ok' : 'over', [...paths].slice(0, 6).join(', '),
          files.size, Math.round(kb), kbBudget]);
      } finally { await b.close(); }
    }
    rows.sort((a, b) => b[1] - a[1]);
    return L.result(module.exports, {
      pass: over === 0, total: over,
      summary: `${over} of ${rows.length} pages over ${c.readBudget} reads on open (empty test database)`,
      head: ['page', 'reads', 'writes on open', 'budget', 'result', 'top-level stores read', 'files fetched', 'KB fetched', 'KB budget'], rows,
      notes: ['reads are counted per get()/listener in the stub; with real data a collection read costs one read per document'],
    });
  },
};
L.cli(module);
