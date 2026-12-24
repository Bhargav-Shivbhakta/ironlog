// Dark mode on the gap screens (2026-12-23): the task sheet with steps inside steps, the "More" repeat panel and "keep reminding" chips.
// Real pixels: tools/test/lib/contrast.js (4.5:1, 3:1 for large text) at 390 and 1440, light and dark. Run: bash tools/ci/lock.sh node features/todo/dark-check.js
const srv = require('../../tools/test/srv'), contrast = require('../../tools/test/lib/contrast');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const SH = ':is(.sheet,.t-page) ';
(async () => {
  for (const theme of ['light', 'dark']) for (const W of [390, 1440]) {
    const { b, p, errs } = await srv({ page: 'features/todo/dev.html?widgets=todo:L' + (theme === 'dark' ? '&theme=dark' : ''), viewport: { width: W, height: 900 } });
    try {
      ok(`${theme} ${W}: the page is in ${theme}`, (await p.evaluate(() => document.documentElement.dataset.theme)) === theme);
      await p.evaluate(require('../../tools/test/lib/inpage'));
      const check = async (what, sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.waitForTimeout(250); const r = await contrast(p); ok(`${theme} ${W}: ${what} readable (${r.total} texts)`, !r.fails.length && r.total > 0, r.fails.slice(0, 4).join('; '));
        if (process.env.CI_SHOTS) await p.screenshot({ path: `${process.env.CI_SHOTS}/todo-${what.replace(/\W+/g, '-')}-${theme}-${W}.png` }); };
      await p.click('.widget[data-type="todo"] [data-act="td.view|L|upcoming"]'); await p.waitForTimeout(400);
      await p.click('.widget[data-type="todo"] .wl:has-text("Book flights") .tb'); await p.waitForTimeout(600);
      await p.click(SH + '.wl:has-text("Check passport dates") [data-act^="td.ts.subin|"]'); await p.waitForTimeout(500);
      await p.click(SH + '.wl:has-text("Pick seats") [data-act^="td.ts.subin|"]'); await p.waitForTimeout(500); await p.click(SH + '.wl:has-text("Pick seats") [data-act^="td.ts.subin|"]'); await p.waitForTimeout(500);
      await check('steps inside steps', SH + '.wl:has-text("Pick seats")');
      await p.click(SH + '[data-act="td.ts.rep|other"]'); await p.waitForTimeout(500); await check('repeat More panel', SH + '.rep-more');
      await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      await p.click('.widget[data-type="todo"] [data-act="td.view|L|today"]').catch(() => {}); await p.waitForTimeout(300);
      await p.click('.widget[data-type="todo"] .wl:has-text("Call the dentist") .tb'); await p.waitForTimeout(600);
      await p.click(SH + '[data-act="td.ts.nag|30"]'); await p.waitForTimeout(500); await check('keep reminding chips', SH + '[data-act="td.ts.nag|30"]');
      ok(`${theme} ${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${theme} ${W}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
