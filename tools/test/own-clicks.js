#!/usr/bin/env node
// An app widget's document listener must act on its own controls only. Settings and Notifications use short action names that start like
// app ones (c.pair, d.look, nt.open), so with those widgets on Today they were swallowed. Each is tapped ONCE here and must work.
//   node tools/test/own-clicks.js        exit 1 on any FAIL
const srv = require('./srv');
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
const ALL = 'chores:L,diet:L,grocery:L,notes:L,pledge:L';
(async () => {
  for (const w of [390, 1440]) {
    const fresh = async () => {      // Today first, every widget brought into view so each app is installed, then Settings in the same page
      const x = await srv({ page: `app/index.html?widgets=${ALL}`, viewport: { width: w, height: 900 }, wait: 3000 });
      for (const t of ALL.split(',').map((a) => a.split(':')[0])) { await x.p.locator(`.widget[data-type="${t}"]`).first().scrollIntoViewIfNeeded({ timeout: 15000 }).catch(() => {}); await x.p.waitForTimeout(1500); }
      await x.p.evaluate(() => { location.hash = 'settings'; }); await x.p.waitForTimeout(2500); return x; };
    const press = async (p, s) => { await p.locator(s).locator('visible=true').first().click({ timeout: 10000 }); await p.waitForTimeout(1500); };
    const run = async (row, what, fn) => { const { b, p, errs } = await fresh(); try { await press(p, `[data-act="${row}"]`); await fn(p); } catch (e) { check(false, `${w}: ${what}`, e.message.split('\n')[0]); } check(!errs.length, `${w}: ${what}: no JS errors`, errs.slice(0, 2)); await b.close(); };
    await run('set.colours', 'colour pair', async (p) => { await press(p, '[data-act^="c.pair|"] >> nth=2'); const t = await p.evaluate(() => (document.querySelector('.toast') || {}).innerText || ''); check(/Colours saved/.test(t), `${w}: Settings, Colours: a matched pair saves on one tap`, t); });
    await run('set.display', 'look', async (p) => { const want = await p.evaluate(() => (document.documentElement.dataset.look === 'almanac' ? 'daylight' : 'almanac')); await press(p, `[data-act="d.look|${want}"]`); const got = await p.evaluate(() => document.documentElement.dataset.look); check(got === want, `${w}: Settings, Display: a look applies on one tap`, [want, got]); });
    await run('set.notify', 'notifications', async (p) => { const before = await p.locator('[data-act^="nt.open|"]').first().getAttribute('aria-expanded'); await press(p, '[data-act^="nt.open|"]'); const after = await p.locator('[data-act^="nt.open|"]').first().getAttribute('aria-expanded'); check(before !== after, `${w}: Notifications: Choose opens on one tap`, [before, after]); });
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
