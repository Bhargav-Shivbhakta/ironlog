// S-1 / S-2: size budgets. Bytes of own code each page loads: the page itself plus every local script and
// stylesheet it links (followed through CSS @import and scripts that write other script tags). Outside libraries
// (Firebase, Chart.js, Lucide, fonts) are not counted. Today pages (checks["S-1"].todayPages) have the Today budget,
// every other page the app landing budget. Pages: config "errorPages".
const L = require('./lib');

module.exports = {
  rule: 'S-1', title: 'Size budgets (S-1, S-2)', browser: false,
  async run({ cfg }) {
    const c = cfg.checks['S-1'];
    const rows = [];
    let over = 0;
    for (const page of L.expandPages(cfg.errorPages)) {
      const a = L.pageAssets(page);
      const files = [page, ...a.local];
      const kb = files.reduce((s, f) => s + L.bytes(f), 0) / 1024;
      const isToday = c.todayPages.includes(page);
      const budget = isToday ? c.todayBudgetKB : c.landingBudgetKB;
      const ok = kb <= budget;
      if (!ok) over++;
      const biggest = files.map(f => [f, L.bytes(f)]).sort((x, y) => y[1] - x[1]).slice(0, 3)
        .map(([f, n]) => `${f} ${Math.round(n / 1024)}`).join(', ');
      rows.push([page, isToday ? 'Today' : 'landing', files.length, Math.round(kb), budget, ok ? 'ok' : 'over x' + (kb / budget).toFixed(1), biggest]);
    }
    rows.sort((a, b) => b[3] - a[3]);
    return L.result(module.exports, {
      pass: over === 0, total: over,
      summary: `${over} of ${rows.length} pages over budget (Today ${c.todayBudgetKB} KB, app landing ${c.landingBudgetKB} KB)`,
      head: ['page', 'kind', 'files', 'KB', 'budget KB', 'result', 'biggest files (KB)'], rows,
      notes: ['static count of what the HTML links; S-4 also reports what the browser actually fetched (including iframes)'],
    });
  },
};
L.cli(module);
