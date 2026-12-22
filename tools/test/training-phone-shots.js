#!/usr/bin/env node
// Phone screenshots of the Training widget and a few sheets, per look and theme, for a before/after look at a CSS change (no checks: see ui-check,
// buttons.js and training-long.js for those).   node tools/test/training-phone-shots.js [--tag new] [--looks precision,almanac,daylight] [--themes light,dark]
const { open } = require('./lib/open'), fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const out = path.join(process.env.CI_SHOTS || '/tmp/trn-phone', val('tag', 'shots')); fs.mkdirSync(out, { recursive: true });
(async () => {
  for (const look of val('looks', 'precision,almanac,daylight').split(',')) for (const theme of val('themes', 'light,dark').split(',')) {
    const r = await open({ page: 'app/index.html?widgets=training:L', look, W: 390 }), p = r.p;
    await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    await p.waitForFunction(() => document.querySelector('.widget[data-type="training"][data-state="ready"]'), null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(800);
    const w = p.locator('.widget[data-type="training"]').first(); await w.scrollIntoViewIfNeeded().catch(() => {});
    await w.screenshot({ path: path.join(out, `${look}-${theme}-widget.png`) }).catch(() => {});
    for (const s of ['more', 'checkin', 'warm']) {
      const b = p.locator(`.widget[data-type="training"] [data-act="t.sheet|${s}"]`).first();
      if (!(await b.count())) continue;
      await b.click().catch(() => {}); await p.waitForTimeout(900);
      await p.screenshot({ path: path.join(out, `${look}-${theme}-sheet-${s}.png`) }); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    }
    await r.b.close().catch(() => {});
  }
  console.log('PASS phone shots in ' + out);
})().catch((e) => { console.log('FAIL ' + e.message); process.exit(1); });
