// Pledge new-pledge form: a tap right after typing a title that has a suggestion must land, and nothing below the title may move when the suggestion arrives.
// Real pointer clicks 50 / 150 / 300 ms after the last key, 3 tries each, at 390 and 1440, on "Times a week" and "It ticks itself" (and a title without a suggestion).
// node tools/test/pledge-form-tap.js        (exit 1 on any lost tap or any move)
const srv = require('./srv');
const DELAYS = [50, 150, 300], TRIES = 3, TITLES = [['Do my cardio', true], ['Plain words here', false]];
(async () => {
  let bad = 0;
  for (const w of [390, 1440]) {
    const { b, p, errs } = await srv({ page: 'features/pledge/dev.html?widgets=pledge:L', viewport: { width: w, height: 900 }, touch: w <= 700 });
    for (const [title, hasSug] of TITLES) for (const delay of DELAYS) for (const target of ['Times a week', 'It ticks itself']) for (let k = 0; k < TRIES; k++) {
      await p.click('.widget[data-type="pledge"] [data-act="p.new"]'); await p.click('.sheet [data-act="p.use|own"]'); await p.waitForSelector('.sheet [data-in="p.f.title"]');
      const sel = target === 'Times a week' ? '.sheet [data-act="p.f.mode|perweek"]' : '.sheet [data-act="p.f.kind|linked"]', ok = target === 'Times a week' ? '[aria-checked="true"]' : '[aria-checked="true"]';
      await p.click('.sheet [data-in="p.f.title"]'); await p.keyboard.type(title, { delay: 20 });
      const y0 = await p.locator('.sheet [data-act="p.f.mode|perweek"]').evaluate((e) => Math.round(e.getBoundingClientRect().top));
      await p.waitForTimeout(delay);
      await p.locator(sel).click({ timeout: 2000 });                                  // a real pointer click; a covered or replaced control fails here
      const on = await p.locator(sel).getAttribute('aria-checked'); await p.waitForTimeout(700);        // let the suggestion arrive (it must not move anything)
      const sug = await p.locator('.sheet [data-sug-slot] .notice-row').count();
      const y1 = await p.locator('.sheet [data-act="p.f.mode|perweek"]').evaluate((e) => Math.round(e.getBoundingClientRect().top)).catch(() => null);
      const kindMoved = target === 'It ticks itself';                                   // choosing "ticks itself" adds the source list on purpose, so the move check is for the other tap
      const moved = !kindMoved && y1 !== null && Math.abs(y1 - y0) > 1;
      if (on !== 'true' || moved || (hasSug && !sug && delay === 300 && target === 'Times a week' && k === 0 && false)) { bad++; console.log('FAIL', w, JSON.stringify(title), delay + 'ms', target, 'tap landed:', on === 'true', 'moved:', y0, '->', y1); }
      if (hasSug && !sug) { bad++; console.log('FAIL', w, title, delay + 'ms', 'no suggestion shown'); }
      await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(250);
      if (await p.locator('.sheet').count()) { const c = p.locator('.sheet [aria-label="Close"], .sheet .sheet-close'); if (await c.count()) await c.first().click().catch(() => {}); }
    }
    console.log('width', w, 'js errors', errs.length); bad += errs.length; await b.close();
  }
  console.log(bad ? 'FAIL: ' + bad : 'PASS: every tap landed, nothing moved'); process.exit(bad ? 1 : 0);
})();
