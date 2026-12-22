// The Diet ring by meal on screen: every size and theme; segment labels; a tap on the last segment and Enter on the first open that meal; screenshots to $CI_SHOTS.
//   node tools/test/diet-ring-check.js [--widths 390]
const fs = require('fs'), path = require('path'), srv = require('./srv');
const SHOTS = process.env.CI_SHOTS || '/tmp/diet-ring-shots'; fs.mkdirSync(SHOTS, { recursive: true });
const i = process.argv.indexOf('--widths'), widths = (i > 0 ? process.argv[i + 1] : '390').split(',').map(Number);
const W = '.widget[data-type="diet"]';
const title = (p) => p.evaluate(() => { const s = document.querySelector('.sheet h3'); return s ? s.textContent : ''; });
(async () => {
  let fail = 0; const no = (m) => { fail++; console.log('FAIL ' + m); };
  for (const width of widths) for (const theme of ['light', 'dark']) for (const size of ['S', 'M', 'L', 'W', 'T']) {
    const r = await srv({ page: `features/diet/dev.html?widgets=diet:${size}&hour=13`, viewport: { width, height: 844 }, wait: 2500, touch: width < 701 }), p = r.p, id = `${size}-${theme}-${width}`;
    await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await p.waitForSelector(W + ' .dr-seg', { timeout: 20000 }).catch(() => no(id + ' no segments'));
    await p.waitForTimeout(1200);
    const sk = await p.$(W + ' [data-act^="d.skip|"]'); if (sk) { await sk.click(); await p.waitForTimeout(900); }
    await p.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
    const el = await p.$(W); if (el) await el.screenshot({ path: path.join(SHOTS, `ring-${id}.png`) });
    const labels = await p.$$eval(W + ' .dr-seg', (a) => a.map((c) => c.getAttribute('aria-label')));
    if (!labels.length || labels.some((l) => !/^.+, [\d,]+ kcal, (eaten|planned|skipped)(, next)?$/.test(l))) no(id + ' labels ' + JSON.stringify(labels));
    const pt = await p.evaluate((w) => { const c = [...document.querySelectorAll(w + ' .dr-seg')].pop(); if (!c) return null; c.scrollIntoView({ block: 'center' });
      const [len, circ] = c.getAttribute('stroke-dasharray').split(' ').map(Number), a = (-c.getAttribute('stroke-dashoffset') + len / 2) / circ * 2 * Math.PI - Math.PI / 2, b = c.ownerSVGElement.getBoundingClientRect(), k = b.width / 150;
      return { x: b.left + b.width / 2 + 60 * k * Math.cos(a), y: b.top + b.height / 2 + 60 * k * Math.sin(a), meal: c.getAttribute('aria-label').split(',')[0] }; }, W);
    // the hit band: a point 10 px out from and 10 px in from the drawn ring's middle still lands on that segment (24 px or more in all)
    const band = await p.evaluate((w) => { const c = [...document.querySelectorAll(w + ' .dr-seg')].pop(); if (!c) return null; const [len, circ] = c.getAttribute('stroke-dasharray').split(' ').map(Number), a = (-c.getAttribute('stroke-dashoffset') + len / 2) / circ * 2 * Math.PI - Math.PI / 2, b = c.ownerSVGElement.getBoundingClientRect(), k = b.width / 150;
      return [-11, 11].map((d) => { const r = 60 * k + d, e = document.elementFromPoint(b.left + b.width / 2 + r * Math.cos(a), b.top + b.height / 2 + r * Math.sin(a)); return !!e && e.closest('.dr-seg') === c; }); }, W);
    if (band && !(band[0] && band[1])) no(`${id} hit band inner/outer ${band}`);
    if (pt) {
      await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(1500); const t1 = await title(p); if (!t1.startsWith(pt.meal)) no(`${id} tap on ${pt.meal} opened "${t1}"`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(700);
      await p.evaluate((w) => document.querySelector(w + ' .dr-seg').focus(), W); await p.keyboard.press('Enter'); await p.waitForTimeout(1200); const t2 = await title(p); if (!t2.startsWith(labels[0].split(',')[0])) no(`${id} Enter opened "${t2}"`);
    }
    if (r.errs.length) no(id + ' js ' + r.errs.slice(0, 2).join(' / '));
    await r.b.close();
  }
  console.log(fail ? fail + ' failures' : 'ring: all passed'); process.exit(fail ? 1 : 0);
})();
