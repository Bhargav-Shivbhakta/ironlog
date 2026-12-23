// Today on the phone (rating 2026-12-23, gap 4): page 1 has no "Free —" rows and, when the day has cards, shows the first of them (Needs you, Set up Today …)
// right after Now instead of leaving half the screen empty. node tools/test/today-first-page.js [--widths 390,430]
const srv = require('./srv');
const i = process.argv.indexOf('--widths'), widths = (i > 0 ? process.argv[i + 1] : '390').split(',').map(Number);
(async () => {
  let fail = 0;
  for (const w of widths) {
    const { b, p, errs } = await srv({ page: 'app/index.html', viewport: { width: w, height: 844 }, touch: true, wait: 4000 });
    const r = await p.evaluate(() => { const pg = document.querySelector('.tpage'); if (!pg) return { pages: 0 };
      const vis = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const free = [...pg.querySelectorAll('ol.thr li.fut')].filter((li) => vis(li) && /^\s*Free/.test(li.textContent)).length;
      const cards = [...pg.querySelectorAll('.day-cards > *, .tp-u[data-u="pri"]')].filter(vis).length;
      const used = Math.max(0, ...[...pg.children].filter(vis).map((c) => c.getBoundingClientRect().bottom)) - pg.getBoundingClientRect().top;
      return { pages: document.querySelectorAll('.tpage').length, free, cards, fill: Math.round((used / pg.clientHeight) * 100) }; });
    const ok = r.pages > 0 && r.free === 0 && r.cards > 0 && !errs.length;
    if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w}: ${JSON.stringify(r)}${errs.length ? ' errors ' + errs.join('; ') : ''}`);
    await b.close();
  }
  process.exit(fail ? 1 : 0);
})();
