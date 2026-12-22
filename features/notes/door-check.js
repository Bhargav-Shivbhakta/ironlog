// The real door (app/index.html): a tap made on the first paint, before Notes is in, does that one thing once, and the sheet closes and stays closed.
//   node features/notes/door-check.js [root]        (root: another checkout, to show the check fails on older code)
// The first visit makes a list, so the app keeps a first screen with controls on it; the next visit holds back register.js and taps that screen.
const path = require('path'), srv = require('../../tools/test/srv');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../..'));
const W = '.widget[data-type="notes"]';
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what); };
(async () => {
  for (const width of (process.env.WIDTHS || "390,1440").split(",").map(Number)) {
    const { b, p, errs, ctx } = await srv({ root, page: 'app/index.html?widgets=notes:L', viewport: { width, height: 844 }, touch: width < 700, wait: 500 }), at = `notes door ${width}:`;
    const sheets = () => p.evaluate(() => document.querySelectorAll('.sheet:not(.is-leaving)').length);
    const show = () => p.locator(W).first().scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
    try {
      await p.waitForSelector(W, { timeout: 20000 }); await show(); await p.waitForSelector(`${W} [data-act="nt.new"]`, { timeout: 20000 }); await p.waitForTimeout(1500);
      await p.locator(`${W} [data-act="nt.new"]`).first().click(); await p.fill('.sheet [data-key="newname"]', 'Door list'); await p.press('.sheet [data-key="newname"]', 'Enter');
      await p.waitForSelector('.sheet [data-key="add"]', { timeout: 10000 }); await p.fill('.sheet [data-key="add"]', 'Milk'); await p.press('.sheet [data-key="add"]', 'Enter'); await p.waitForTimeout(1200);
      await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
      let slow = true; await ctx.route('**/features/notes/register.js', async (r) => { if (slow) await new Promise((ok) => setTimeout(ok, 8000)); await r.fallback(); });
      const firstPaint = async () => { await p.reload(); await p.waitForSelector(W, { timeout: 20000 }); await show(); await p.waitForSelector(`${W} [data-act="nt.new"]`, { timeout: 6000 }); await p.waitForTimeout(700);
        // count the replays: a click made by script on a Notes control (a person's tap is "trusted", a replayed one is not)
        await p.evaluate(() => { window.__replays = []; window.addEventListener('click', (e) => { const t = !e.isTrusted && e.target.closest && e.target.closest('[data-act^="nt."]'); if (t) window.__replays.push(t.dataset.act); }, true); }); };
      const replays = () => p.evaluate(() => window.__replays.length);
      // one control that opens a sheet, tapped twice while the app is still on its way
      await firstPaint();
      check(await p.locator(`${W} :text("Door list")`).count() > 0, `${at} the first paint shows the saved list before the app is in`);
      const btn = p.locator(`${W} [data-act="nt.new"]`).first(); await btn.click(); await p.waitForTimeout(200); await btn.click({ timeout: 500 }).catch(() => {});
      await p.waitForSelector('.sheet', { timeout: 15000 }); await p.waitForTimeout(2000);
      check(await sheets() === 1, `${at} two taps on New open one sheet (${await sheets()})`);
      check(await replays() === 1, `${at} two taps on New are done once (${await replays()} replayed)`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(1500); check(await sheets() === 0, `${at} it closes and stays closed (${await sheets()})`);
      // a second control (Search, in the widget's head), and after the app is in the next tap is simply the app's
      await firstPaint(); const find = p.locator(`${W} [data-act="nt.search"]`).first(); await find.click(); await p.waitForTimeout(200); await find.click({ timeout: 500 }).catch(() => {});
      await p.waitForSelector('.sheet', { timeout: 15000 }); await p.waitForTimeout(2000); check(await sheets() === 1, `${at} two taps on Search open one sheet (${await sheets()})`); check(await replays() === 1, `${at} two taps on Search are done once (${await replays()} replayed)`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(1500); check(await sheets() === 0, `${at} Search closes and stays closed (${await sheets()})`);
      await p.locator(`${W} [data-act="nt.new"]`).first().click(); await p.waitForTimeout(900); check(await sheets() === 1, `${at} the next tap opens New once (${await sheets()})`);
      check(await p.locator(`${W} [data-pk]`).count() === 0, `${at} no first-paint marks are left on the widget`);
    } catch (e) { check(false, `${at} ${e.message.split('\n')[0]}`); }
    check(!errs.length, `${at} no JS errors ${errs.join(' | ')}`); await b.close();
  }
  console.log(fails ? `${fails} FAILED` : 'door check: all passed'); process.exit(fails ? 1 : 0);
})();
