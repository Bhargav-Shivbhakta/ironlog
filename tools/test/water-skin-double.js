#!/usr/bin/env node
// LAUNCH A8: a double tap on add, tick and delete makes one change, and Undo on the toast takes it back (made-up data).   node tools/test/water-skin-double.js
const srv = require('./srv');
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
async function page(url, width, then) {
  const s = await srv({ page: 'index.html', viewport: { width, height: 900 }, wait: 100 }), p = s.p;
  const wait = (n = 900) => p.waitForTimeout(n);
  const double = async (sel) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.click(x, y); await p.waitForTimeout(120); await p.mouse.click(x, y); await wait(); };
  try { await p.goto('https://hub.test/' + url); await wait(3000); await then(p, double, wait); } catch (e) { check(false, url, e.message.split('\n')[0]); }
  check(!s.errs.length, 'no JS errors: ' + url + ' ' + width, s.errs); await s.b.close();
}
const undo = async (p, wait) => { await p.locator('.toast [data-act="undo"], .toast button:has-text("Undo")').first().click(); await wait(); };
(async () => {
  for (const w of [390, 1440]) {
    await page('features/water/dev.html?widgets=water:L&time=13:00', w, async (p, double, wait) => {
      const n = () => p.evaluate(async () => (await window.__water.engine.sips()).length), W = '.widget[data-type="water"] ';
      let a = await n(); await double(W + '[data-act^="wt.add|"]'); check((await n()) === a + 1, `water ${w}: double tap on add logs one drink`, [a, await n()]);
      await undo(p, wait); check((await n()) === a, `water ${w}: Undo takes it back`, [a, await n()]);
      a = await n(); await double(W + '[data-act^="wt.plan|"]'); check((await n()) === a + 1, `water ${w}: double tap on Drank it logs one drink`, [a, await n()]);
    });
    await page('features/skin/dev.html?widgets=skin:L&time=21:40', w, async (p, double, wait) => {
      const on = () => p.locator('.widget[data-type="skin"] [data-act="k.tick|night-moist~0"]').getAttribute('aria-pressed');
      await double('.widget[data-type="skin"] [data-act="k.tick|night-moist~0"]'); check((await on()) === 'true', `skin ${w}: double tap on a step leaves it ticked once`, await on());
      await undo(p, wait); check((await on()) === 'false', `skin ${w}: Undo unticks it`, await on());
    });
    await page('features/skin/dev.html?app=shelf&time=21:40', w, async (p, double, wait) => {
      const n = () => p.evaluate(async () => (await window.__skin.engine.wishlist()).length);
      await p.locator('[data-act="k.sheet|wish"]').first().click(); await wait(); const a = await n(); await p.fill('#sk-wish', 'Night balm'); await double('.sheet [data-act="k.xwadd"]');
      check((await n()) === a + 1, `skin ${w}: double tap on add puts one item on the wishlist`, [a, await n()]);
      await undo(p, wait); check((await n()) === a, `skin ${w}: Undo takes it off`, [a, await n()]);
    });
  }
  console.log(bad ? bad + ' FAIL' : 'all pass'); process.exit(bad ? 1 : 0);
})();
