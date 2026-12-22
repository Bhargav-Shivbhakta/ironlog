// The real door (app/index.html): a tap made on the first paint, before Notes is in, does that one thing once, and the sheet closes and stays closed.
//   node features/notes/door-check.js [root]        (root: another checkout)
const path = require('path'), srv = require('../../tools/test/srv');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../..'));
const W = '.widget[data-type="notes"]';
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what); };
(async () => {
  for (const width of [390, 1440]) {
    const { b, p, errs, ctx } = await srv({ root, page: 'app/index.html?widgets=notes:L', viewport: { width, height: 844 }, touch: width < 700, wait: 500 }), at = `notes door ${width}:`;
    const sheets = () => p.evaluate(() => document.querySelectorAll('.sheet:not(.is-leaving)').length);
    try {
      // the first visit draws the real widget, which keeps its first screen for next time
      await p.locator(W).first().scrollIntoViewIfNeeded(); await p.waitForSelector(`${W} [data-act="nt.search"]`, { timeout: 20000 }); await p.waitForTimeout(2500);
      let slow = true; await ctx.route('**/features/notes/register.js', async (r) => { if (slow) await new Promise((ok) => setTimeout(ok, 3000)); await r.fallback(); });
      await p.reload(); await p.waitForSelector(W, { timeout: 20000 }); await p.locator(W).first().scrollIntoViewIfNeeded();
      const peeked = await p.waitForSelector(`${W} [data-pk][data-act="nt.search"]`, { timeout: 2500 }).then(() => true, () => false);
      check(peeked, `${at} the first paint is on screen before the app is in`);
      if (peeked) {
        const btn = p.locator(`${W} [data-pk][data-act="nt.search"]`).first(); await btn.click(); await btn.click({ timeout: 500 }).catch(() => {});
        await p.waitForSelector('.sheet', { timeout: 15000 }); await p.waitForTimeout(1500);
        check(await sheets() === 1, `${at} two taps before the app was in open one sheet (${await sheets()})`);
        await p.keyboard.press('Escape'); await p.waitForTimeout(1500); check(await sheets() === 0, `${at} it closes and stays closed (${await sheets()})`);
        check(await p.locator(`${W} [data-pk]`).count() === 0, `${at} no first-paint marks are left on the real widget`);
        await p.locator(`${W} [data-act="nt.search"]`).first().click(); await p.waitForTimeout(900); check(await sheets() === 1, `${at} the next tap opens it once`);
      }
    } catch (e) { check(false, `${at} ${e.message.split('\n')[0]}`); }
    check(!errs.length, `${at} no JS errors ${errs.join(' | ')}`); await b.close();
  }
  console.log(fails ? `${fails} FAILED` : 'door check: all passed'); process.exit(fails ? 1 : 0);
})();
