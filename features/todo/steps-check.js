// Real browser, made-up data (gap 4, 2026-12-23): steps inside steps in the task sheet. Indent a step, add one and put it two levels in,
// take it out again, with the levels drawn; phone (390) and laptop (1440). Run: bash tools/ci/lock.sh node features/todo/steps-check.js
const srv = require('../../tools/test/srv');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const SH = ':is(.sheet,.t-page) ';
(async () => {
  for (const W of [390, 1440]) {
    const { b, p, errs } = await srv({ page: 'features/todo/dev.html?widgets=todo:L', viewport: { width: W, height: 900 } });
    try {
      const steps = () => p.$$eval(SH + '.inlist .wl:has([data-act^="td.ts.sub|"])', (els) => els.map((e) => (e.classList.contains('st-l2') ? '2' : e.classList.contains('st-l1') ? '1' : '0') + ':' + e.querySelector('.tt').textContent).join(' | '));
      await p.click('.widget[data-type="todo"] [data-act="td.view|L|upcoming"]'); await p.waitForTimeout(400);
      await p.click('.widget[data-type="todo"] .wl:has-text("Book flights") .tb'); await p.waitForTimeout(600);
      ok(`${W}: the first step has no Indent (nothing above it)`, (await p.locator(SH + '.wl:has-text("Compare prices") [data-act^="td.ts.subin|"]').count()) === 0);
      await p.click(SH + '.wl:has-text("Check passport dates") [data-act^="td.ts.subin|"]'); await p.waitForTimeout(600);
      ok(`${W}: Indent puts the step inside the one above`, (await steps()).startsWith('0:Compare prices | 1:Check passport dates | 0:Pick seats'), await steps());
      await p.click(SH + '.wl:has-text("Pick seats") [data-act^="td.ts.subin|"]'); await p.waitForTimeout(600);
      await p.click(SH + '.wl:has-text("Pick seats") [data-act^="td.ts.subin|"]'); await p.waitForTimeout(600);
      ok(`${W}: a step goes two levels in`, (await steps()).includes('2:Pick seats'), await steps());
      ok(`${W}: no third level is offered`, (await p.locator(SH + '.wl:has-text("Pick seats") [data-act^="td.ts.subin|"]').count()) === 0);
      await p.click(SH + '.wl:has-text("Pick seats") [data-act^="td.ts.subout|"]'); await p.waitForTimeout(600);
      ok(`${W}: Outdent takes it out a level`, (await steps()).includes('1:Pick seats'), await steps());
      for (let k = 0; k < 2; k++) { await p.click(SH + '.wl:has-text("Compare prices") [data-act^="td.ts.sub|"]'); await p.waitForTimeout(600); }   // it starts ticked: off, then on again
      const ticked = await p.$$eval(SH + '.inlist .wl.done .tt', (e) => e.map((x) => x.textContent));
      ok(`${W}: ticking a step ticks the steps inside it`, ticked.includes('Check passport dates') && ticked.includes('Pick seats'), ticked.join(','));
      const box = await p.locator(SH + '.wl:has-text("Pick seats")').boundingBox(), vw = p.viewportSize().width;
      ok(`${W}: the deepest row stays on screen`, box && box.x + box.width <= vw + 1, JSON.stringify(box));
      if (process.env.CI_SHOTS) { await p.locator(SH + '.wl:has-text("Pick seats")').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.CI_SHOTS + `/todo-steps-${W}.png` }); }
      ok(`${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${W}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
