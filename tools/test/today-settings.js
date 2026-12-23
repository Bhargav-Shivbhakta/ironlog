#!/usr/bin/env node
// Today Settings, in the browser: every row opens something, text contrast on each screen and sheet in Light and Dark,
// the saved appearance is on the page before the app starts, and no JS errors.
//   node tools/test/today-settings.js [--widths 390,1440] [--shots dir]
const fs = require('fs'); const { open } = require('./lib/open'); const contrast = require('./lib/contrast');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const widths = val('widths', '390,1440').split(',').map(Number), shots = val('shots', process.env.CI_SHOTS || '');
const ROWS = ['set.account', 'set.sharing', 'banner.menu', 'weather.open', 'set.display', 'set.automations', 'set.notify', 'set.voice', 'set.icons', 'set.install', 'set.about'];
(async () => {
  let fails = 0;
  const say = (ok, m) => { if (!ok) fails++; console.log((ok ? ' ok  ' : ' FAIL ') + m); };
  for (const W of widths) for (const theme of ['light', 'dark']) {
    const r = await open({ page: 'app/index.html', W, larger: false }), p = r.p, tag = `${W} ${theme}`;
    await p.evaluate((t) => localStorage.setItem('hub.theme', t), theme);
    await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.body, null, { timeout: 10000 });
    say(await p.evaluate((t) => document.documentElement.dataset.theme === t, theme), `${tag}: the appearance is set before the app starts`);
    await p.waitForTimeout(3500); await r.apply();
    const check = async (name) => {
      const c = await contrast(p); say(!c.fails.length, `${tag} ${name}: contrast (${c.total} texts)${c.fails.length ? ' ' + c.fails.slice(0, 4).join('; ') : ''}`);
      if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: `${shots}/${name.replace(/\W/g, '-')}-${W}-${theme}.png` }); }
    };
    await check('today');
    const settings = async () => { await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForSelector('[data-act="set.about"]', { timeout: 10000 }); await p.waitForTimeout(400); };
    await settings(); await check('settings');
    for (const act of ROWS) {
      await settings(); await p.locator(`#app-root [data-act="${act}"]:visible`).first().click();
      const sheet = await p.locator('[role=dialog]').last().waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false);
      say(sheet, `${tag} ${act}: opens its sheet`); await p.waitForTimeout(1200); if (sheet) await check(act);
      await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    }
    await settings(); await p.locator('[data-act="set.switch"]').click(); await p.waitForTimeout(800);
    await p.evaluate(() => { location.hash = '#today'; }); await p.waitForTimeout(800);
    await p.locator('[data-act="hn.me"]:visible').first().click(); await p.waitForTimeout(900); await p.locator('.sheet button:has-text("Switch person"), .nm-pop button:has-text("Switch person")').first().click(); await p.waitForTimeout(900); await check('switch person');
    await p.locator('[data-act="sp.them"]').click(); await p.waitForTimeout(4000); await r.apply();
    say(await p.locator('.view-bar').count() === 1, `${tag}: the other person's Today is showing`); await check('their today');
    await p.locator('[data-act="view.back"]').click(); await p.waitForTimeout(3000);
    say(await p.locator('.view-bar').count() === 0, `${tag}: back to my own`);
    await settings(); await p.locator('[data-act="set.account"]').first().click(); await p.waitForTimeout(900);
    await p.locator('[data-act="a.ask"]').click(); await p.waitForTimeout(400); await p.locator('[data-act="a.signout"]').click(); await p.waitForTimeout(2500);
    say(await p.getByRole('button', { name: /^Create (an )?account$/ }).count() === 1, `${tag}: Sign out shows sign-in with Create account`); await r.apply(); await check('sign in');
    say(!r.errs.length, `${tag}: no JS errors ${r.errs.slice(0, 3).join(' | ')}`);
    await r.b.close();
  }
  console.log(fails ? `RESULT: FAIL (${fails})` : 'RESULT: PASS'); process.exit(fails ? 1 : 0);
})();
