#!/usr/bin/env node
// Water extras: the evening nudge (AUT-017), the household line, the pantry setting, offline use, dark theme, size and reads on open.
const fs = require('fs'), zlib = require('zlib'), path = require('path'); const { open } = require('./lib/open');
const root = path.join(__dirname, '../..'); let fails = 0; const say = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const files = (d) => fs.readdirSync(path.join(root, d)).filter((f) => /\.(js|css)$/.test(f) && !/\.test\.js$/.test(f) && !/^(dev|sample)\.js$/.test(f)).map((f) => path.join(root, d, f));
(async () => {
  // size: everything the widget loads, gzipped (S-1: an app <= 80 KB; Today <= 150 KB)
  const all = [...files('engines/water'), ...files('features/water')], raw = all.reduce((a, f) => a + fs.statSync(f).size, 0), gz = all.reduce((a, f) => a + zlib.gzipSync(fs.readFileSync(f)).length, 0);
  say(gz <= 80 * 1024, `size: ${all.length} files, ${(raw / 1024).toFixed(1)} KB raw, ${(gz / 1024).toFixed(1)} KB gzip (budget 80 KB; engines/insights and the kit are shared)`);
  // evening nudge, household, pantry
  let r = await open({ page: 'features/water/dev.html?widgets=water:L&time=21:30', look: 'precision', W: 390 }), p = r.p; await p.evaluate(async () => { const e = window.__water.engine; await e.setMode('replan', 'off'); await e.addPlan(1140, 250); await e.addPlan(1200, 250); await window.__water.widget.refresh(); }); await p.waitForTimeout(500);
  say(/planned drinks? missed/.test(await p.evaluate(() => document.querySelector('.widget[data-type="water"]').textContent)), 'evening nudge shows "N planned drinks missed" from 20:00 (21:30, re-plan off; with re-plan on the plan is re-spread first)');
  await r.b.close();
  r = await open({ page: 'features/water/dev.html?widgets=water:L&time=10:40', look: 'precision', W: 390 }); p = r.p; await p.waitForTimeout(500);
  say(!/missed/.test(await p.evaluate(() => document.querySelector('.widget[data-type="water"]').textContent)), 'no nudge at 10:40');
  // reads on open (static): 1 query (120-day window) + 3 gets (settings, template, pantry ledger) + 1 get per other member, refreshed at most once a minute
  await r.b.close();
  r = await open({ page: 'features/water/dev.html?widgets=water:T', look: 'precision', W: 1440 }); p = r.p; await p.waitForTimeout(600);
  say(/Together 4\.25 L · Sam 1\.8 L, Kim 1\.2 L/.test(await p.evaluate(() => document.querySelector('.widget[data-type="water"]').textContent)), 'household total: me + 2 members');
  // pantry
  await p.click('.widget[data-type="water"] [data-act="wt.planopen"]'); await p.click('.sheet [data-act="wt.settings"]'); await p.waitForTimeout(400);
  say(await p.$('.sheet select[data-bind="set.pantryProduct"]') !== null, 'pantry select is in Water settings'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  // offline
  await p.context().setOffline(true); await p.waitForTimeout(200); await p.click('.widget[data-type="water"] [data-act^="wt.add|"]'); await p.waitForTimeout(500);
  say((await p.evaluate(() => window.__water.engine.total())) === 1500, 'offline: a drink still logs (1250 + 250 = 1500)'); await p.context().setOffline(false);
  say(!r.errs.length, 'no JS errors' + (r.errs.length ? ': ' + r.errs[0] : '')); await r.b.close();
  // dark theme: contrast through ui-check is run separately (page features/water/dev.html?widgets=water:L&theme=dark)
  console.log(fails ? 'RESULT: FAIL ' + fails : 'RESULT: PASS'); process.exit(fails ? 1 : 0);
})();
