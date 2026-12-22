#!/usr/bin/env node
// The laptop controls added after the drawing check (made-up data): the Water plan row menu (open, Escape, Skip, Remove), the Skin clash note beside a step, the
// 30-day expiry switch on a product and the monthly photo switch.   node tools/test/water-skin-lap-items.js   shots: $CI_SHOTS
const srv = require('./srv'), fs = require('fs');
const out = (process.env.CI_SHOTS || '/tmp/water-skin-items') + '/'; fs.mkdirSync(out, { recursive: true });
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
async function page(url, name, then) {
  const s = await srv({ page: 'index.html', viewport: { width: 1208, height: 900 }, wait: 100 }), p = s.p;
  const click = async (sel) => { await p.locator(sel).first().click({ timeout: 6000 }); await p.waitForTimeout(800); };
  try { await p.goto('https://hub.test/' + url); await p.waitForTimeout(3000); await then(p, click); await p.screenshot({ path: out + name + '.png', fullPage: true }); }
  catch (e) { check(false, name, e.message.split('\n')[0]); }
  check(!s.errs.length, 'no JS errors: ' + name, s.errs); await s.b.close();
}
(async () => {
  await page('features/water/dev.html?app=plan&time=10:40', 'water-plan-menu', async (p, click) => {
    const rows = () => p.locator('.lp .lp-list>li').count(), before = await rows(), menu = '.lp .lp-list>li:last-child details';
    await click(menu + ' summary'); check(await p.locator(menu + '[open] [data-act^="wt.rm|"]').isVisible(), 'row menu opens with Remove');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    check(await p.evaluate(() => !document.querySelector('.lp details[open]') && document.activeElement.tagName === 'SUMMARY'), 'Escape closes the menu and keeps focus on it');
    await click(menu + ' summary'); await click(menu + ' [data-act^="wt.skip|"]'); check(/Skipped/.test(await p.locator('.lp .lp-list>li:last-child').innerText()), 'Skip from the menu');
    await click(menu + ' summary'); await click(menu + ' [data-act^="wt.rm|"]'); check((await rows()) === before - 1, 'Remove from the menu', [before, await rows()]);
  });
  await page('features/skin/dev.html?app=today&clash=1&time=21:40', 'skin-clash', async (p) => {
    check(/Not the same night/.test(await p.locator('.lp .lp-clash').first().innerText()), 'clash note beside the step');
  });
  await page('features/skin/dev.html?app=shelf&time=21:40', 'skin-expiry', async (p, click) => {
    const n = await p.locator('.lp [data-act^="k.lprod|"]').count(); let found = false;
    for (let i = 0; i < n && !found; i++) { await click(`.lp tbody tr:nth-child(${i + 1}) [data-act^="k.lprod|"]`); found = (await p.locator('#sk-exprem').count()) > 0; if (!found) await click('.lp [data-act="k.lprod|"]'); }
    check(found, 'a product offers the expiry switch'); if (!found) return;
    await click('#sk-exprem'); check(!(await p.locator('#sk-exprem').isChecked()), 'expiry reminder off and stays off');
    await click('#sk-exprem'); check(await p.locator('#sk-exprem').isChecked(), 'expiry reminder back on');
  });
  await page('features/skin/dev.html?app=photos&vault=1&time=21:40', 'skin-photo-reminder', async (p, click) => {
    await click('#sk-photorem'); check(!(await p.locator('#sk-photorem').isChecked()), 'monthly photo reminder off'); await click('#sk-photorem'); check(await p.locator('#sk-photorem').isChecked(), 'and on again');
  });
  console.log(bad ? bad + ' FAIL' : 'all pass'); process.exit(bad ? 1 : 0);
})();
