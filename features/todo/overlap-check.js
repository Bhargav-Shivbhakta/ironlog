// To-Do widgets: no two buttons may overlap, at any width, look, theme or text size. Run: bash tools/ci/lock.sh node features/todo/overlap-check.js [--quick]
// (or on GitHub with tools/ci/submit.js). Fails (exit 1) when two visible controls share more than 1 px of area. Caught by this: ".notice .btn{margin-left:-12px}" in the morning card.
const srv = require('../../tools/test/srv');
const quick = process.argv.includes('--quick'), brk = process.argv.includes('--break');   // --break injects the old -12px margin: the check must FAIL
const SIZES = [['todo:S', 390], ['todo:M', 390], ['todo:L', 390], ['todo:L', 820], ['todo:W', 820], ['todo:W', 1440], ['todo:T', 1440], ['upnext:L', 390], ['upnext:S', 390], ['upnext:M', 390]];
const LOOKS = quick ? ['precision'] : ['precision', 'almanac', 'daylight'];
const EXTRA = ['', '&long=1&many=1'];
const scan = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none'; };
  const els = [...document.querySelectorAll('.widget button, .widget a[href], .widget .btn, .widget .icon-btn, .widget [role="tab"], .sheet button, .t-page button')].filter(vis), bad = [];
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const a = els[i], b = els[j]; if (a.contains(b) || b.contains(a)) continue;
    const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(), w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
    if (w > 1 && h > 1) { const n = (e) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('data-act') || e.tagName).trim().slice(0, 24); bad.push(n(a) + ' x ' + n(b) + ' (' + Math.round(w) + 'x' + Math.round(h) + ')'); }
  }
  return bad;
};
(async () => {
  let fails = 0, runs = 0;
  for (const look of LOOKS) for (const theme of ['light', 'dark']) for (const larger of [false, true]) for (const ex of EXTRA) for (const [w, W] of SIZES) {
    if (quick && (theme === 'dark' || larger || ex)) continue;
    const { b, p, errs } = await srv({ page: 'features/todo/dev.html?widgets=' + w + '&look=' + look + ex, viewport: { width: W, height: 1000 }, wait: 1200 });
    await p.evaluate(([t, l]) => { document.documentElement.setAttribute('data-theme', t); if (l) document.documentElement.setAttribute('data-text-size', 'large'); }, [theme, larger]); if (brk) await p.addStyleTag({ content: '.dcard .btn,.wfoot2 .btn{margin-left:-12px!important}' });
    await p.waitForTimeout(300);
    const bad = await p.evaluate(scan); runs++;
    if (bad.length || errs.length) { fails++; console.log('FAIL', w, W, look, theme, larger ? 'Larger' : '', ex, bad.concat(errs).join(' | ')); }
    await b.close();
  }
  console.log(fails ? `overlap-check: FAIL (${fails} of ${runs})` : `overlap-check: PASS (${runs} runs)`); process.exit(fails ? 1 : 0);
})();
