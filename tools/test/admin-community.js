#!/usr/bin/env node
// The admin site's Community page on made-up data (?demo): list, approve, Undo, hide a reported review, Undo; 390 and 1440, light and dark.
//   node tools/test/admin-community.js   shots: $CI_SHOTS
const srv = require('./srv'), fs = require('fs');
const out = (process.env.CI_SHOTS || '/tmp/admin-community') + '/'; fs.mkdirSync(out, { recursive: true });
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
(async () => {
  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) {
    const s = await srv({ page: 'index.html', viewport: { width: w, height: 900 }, wait: 100 }), p = s.p, tag = `${w}-${theme}`;
    try {
      await p.goto('https://hub.test/admin/index.html?demo#community'); await p.waitForSelector('[data-to]', { timeout: 10000 });
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const count = () => p.locator('[data-page] .card').count(), click = async (sel) => { await p.locator(sel).first().click({ timeout: 6000 }); await p.waitForTimeout(600); };
      check((await count()) === 2, `${tag}: a waiting routine and a reported review are listed`, await count());
      const layout = await p.evaluate(() => ({ side: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('[data-page] button')].filter((b) => b.getBoundingClientRect().height < (innerWidth < 700 ? 44 : 24)).length }));
      check(layout.side <= 1 && !layout.small, `${tag}: fits and buttons are big enough`, layout);
      await p.screenshot({ path: out + tag + '.png', fullPage: true });
      await click('[data-to="live"][aria-label^="Approve"]'); check((await count()) === 1, `${tag}: approve takes it off the list`);
      await click('.toast [data-act="undo"], .toast button:has-text("Undo")'); check((await count()) === 2, `${tag}: Undo brings it back`);
      await click('[data-to="hidden"]'); check((await count()) === 1, `${tag}: hide a reported review`);
      await click('.toast button:has-text("Undo")'); check((await count()) === 2 && /Reported: Spam/.test(await p.locator('[data-page]').innerText()), `${tag}: Undo brings back the review and its report`);
    } catch (e) { check(false, tag, e.message.split('\n')[0]); }
    check(!s.errs.length, `${tag}: no JS errors`, s.errs); await s.b.close();
  }
  console.log(bad ? bad + ' FAIL' : 'all pass'); process.exit(bad ? 1 : 0);
})();
