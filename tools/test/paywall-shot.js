// Looks at the locked "Get" state (?own=none): opens the Apps panel, prints each paywall control's text and saves a screenshot of the panel and of the paywall sheet.
//   NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/paywall-shot.js
const srv = require('./srv'), fs = require('fs'), out = process.env.CI_SHOTS || '/tmp';
(async () => {
  let bad = 0;
  for (const width of [390, 1440]) {
    const r = await srv({ page: 'app/index.html?own=none', viewport: { width, height: width < 700 ? 844 : 900 }, wait: 800 }), { p, errs } = r;
    try {
      await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
      await p.screenshot({ path: `${out}/paywall-${width}-start.png` }); console.log(width + 'px acts:', (await p.$$eval('[data-act]', (e) => [...new Set(e.map((x) => x.dataset.act))])).slice(0, 40).join(' '));
      await p.locator('[data-act="nav|apps"] >> visible=true').first().click({ timeout: 8000 }); await p.waitForTimeout(800);
      const gets = await p.$$eval('[data-act^="paywall|"]', (els) => els.map((e) => `${e.dataset.act}: ${(e.innerText || e.getAttribute('aria-label') || '').trim()}`));
      await p.screenshot({ path: `${out}/paywall-${width}-apps.png` });
      console.log(`${width}px: ${gets.length} paywall controls`, gets.slice(0, 6).join(' | '));
      if (gets.length) { await p.locator('[data-act^="paywall|"] >> visible=true').first().click({ timeout: 8000 }); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/paywall-${width}-sheet.png` }); console.log('  sheet text:', ((await p.evaluate(() => (document.querySelector('.sheet, [role="dialog"]') || {}).innerText)) || '(none)').replace(/\s+/g, ' ').slice(0, 200)); } else bad++;
      if (errs.length) { console.log('JS error:', errs[0]); bad++; }
    } catch (e) { console.log('FAIL', width, String(e.message).split('\n')[0]); bad++; } finally { await r.b.close(); }
  }
  process.exit(bad ? 1 : 0);
})();
