// Q-3: no JavaScript errors. Opens every page in config "errorPages" (globs allowed), picks the profile, and
// records uncaught errors. Full mode tests phone (390, touch) and laptop (1440); --quick tests 1440 only.
const L = require('./lib');

module.exports = {
  rule: 'Q-3', title: 'JS errors on load', browser: true,
  async run({ cfg, quick }) {
    const widths = quick ? [1440] : [390, 1440];
    const rows = [];
    let total = 0, pages = 0;
    for (const page of L.expandPages(cfg.errorPages)) {
      pages++;
      for (const w of widths) {
        let errs = [];
        try {
          const o = await L.open(page, { width: w, height: 900 }, w <= 700);
          try { await L.pickProfile(o.p); await o.p.waitForTimeout(500); errs = o.errs; } finally { await o.b.close(); }
        } catch (e) { errs = ['harness: ' + e.message.split('\n')[0]]; }
        const uniq = [...new Set(errs)];
        total += uniq.length;
        rows.push([page, w, uniq.length, uniq.slice(0, 3).map(e => e.slice(0, 90)).join(' | ')]);
      }
    }
    rows.sort((a, b) => b[2] - a[2]);
    return L.result(module.exports, {
      pass: total === 0, total,
      summary: `${total} distinct JS errors across ${pages} pages at ${widths.join(' and ')}px`,
      head: ['page', 'width', 'errors', 'first errors'], rows,
      notes: ['offline harness: Firebase, Chart.js and Lucide are stand-ins and the database is empty; errors that only happen with real data are not seen'],
    });
  },
};
L.cli(module);
