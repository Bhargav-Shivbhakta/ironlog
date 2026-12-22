#!/usr/bin/env node
// Layout and contrast over every state of the Training app pages (they scroll inside themselves, so the page is unrolled first).
//   node tools/test/training-pages-check.js [--widths 390,820,1440] [--looks precision,almanac,daylight] [--themes light,dark] [--larger] [--long]
const { open } = require('./lib/open'); const R = require('./lib/rules'); const contrast = require('./lib/contrast');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; }, flag = (n) => argv.includes('--' + n);
const widths = val('widths', '390,820,1440').split(',').map(Number), looks = val('looks', 'precision,almanac,daylight').split(','), themes = val('themes', 'light').split(',');
const UNROLL = '#app-root{display:none}.tr-page{position:static!important;min-height:100vh}.tr-page .tr-body{overflow:visible!important}';
(async () => {
  let fails = 0, states = 0;
  for (const theme of themes) for (const look of looks) for (const W of widths) for (const larger of flag('larger') ? [false, true] : [false]) {
    const label = `${look} ${theme} ${W}${larger ? ' +Larger' : ''}`, page = 'app/training/index.html' + (flag('long') ? '?long=1' : '');
    const r = await open({ page, look, W, larger }), p = r.p; const bad = [];
    const click = async (s) => { await p.locator(s).first().click({ timeout: 8000 }); await p.waitForTimeout(600); };
    const check = async (name) => {
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme); await p.waitForTimeout(400); states++;
      // a native <dialog> sits on top of the page by design: the overlap rule would compare it with the text underneath
      const res = { overlap: name === 'confirm' ? {} : await R.overlap(p), text13: await R.text13(p), targets: await R.targets(p), scroll: await R.scroll(p), contrast: await contrast(p) };
      for (const [k, v] of Object.entries(res)) for (const f of (v.fails || []).slice(0, 6)) bad.push(`${name}: ${k}: ${f}`);
    };
    const sheetDone = async () => { await click('.sheet [data-act="sheet.close"]'); };
    try {
      await p.waitForFunction(() => window.__training && window.__training.model.state, null, { timeout: 60000 });
      await p.evaluate(() => { localStorage.setItem('training.helpSeen', '1'); location.hash = 'training-progress'; }); await p.waitForSelector('.tr-page .tr-sec', { timeout: 20000 });
      await p.addStyleTag({ content: UNROLL });
      await check('body'); await click('[data-act="tp.seg|training"]'); await p.waitForSelector('.tr-medals'); await check('training');
      for (const i of [1, 2]) { await click(`.tr-page [data-act="tp.volview|${i}"]`); } await check('volume muscles');
      await click('[data-act="tp.seg|food"]'); await p.waitForTimeout(800); if (await p.locator('[data-act="tp.info|0"]').count()) await click('[data-act="tp.info|0"]'); await check('food');
      await click('[data-act="tp.page|history"]'); await p.waitForSelector('.tr-open'); await click('.tr-open'); await check('history workouts');
      await click('[data-act^="tp.edit|"]'); await check('edit workout'); await sheetDone();
      await click('[data-act="tp.filters"]'); await check('filters');
      await click('[data-act="tp.table|daily"]'); await click('.tr-open'); await check('history check-ins'); await click('.tr-detail [data-act^="tp.edit|"]'); await check('edit check-in'); await sheetDone();
      await click('[data-act="tp.table|cardio"]'); await click('.tr-open'); await check('history cardio'); await click('.tr-detail [data-act^="tp.edit|"]'); await check('edit cardio'); await sheetDone();
      await click('[data-act="tp.table|lift"]'); await click('[data-act="tp.filters"]'); await click('[data-act="tp.select"]'); await click('.tr-row [data-act^="tp.pick|"]'); await check('select mode'); await click('[data-act="tp.delsel"]'); await check('confirm');
      await click('dialog button[value="ok"]'); await p.waitForTimeout(600); await click('[data-act="tp.page|trash"]'); await p.waitForSelector('.tr-gone'); await check('recently deleted');
      await click('[data-act="tp.page|backup"]'); await check('backup'); await click('[data-act="tp.help"]'); await check('help');
    } catch (e) { bad.push('harness: ' + e.message.split('\n').slice(0, 3).join(' | ')); }
    for (const e of r.errs) bad.push('js: ' + e);
    fails += bad.length; console.log(label + (bad.length ? ' | FAIL\n  ' + bad.join('\n  ') : ' | PASS'));
    await r.b.close();
  }
  console.log(`RESULT: ${fails ? 'FAIL (' + fails + ')' : 'PASS'} over ${states} states`); process.exit(fails ? 1 : 0);
})();
