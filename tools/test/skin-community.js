#!/usr/bin/env node
// The Skin community screens on the dev page (made-up data), at 390 and 1440, light and dark: off until turned on, browse, copy, share, review, report, mine.
// Photographs each screen; checks no JS errors, nothing wider than its box, and that focus is not dropped.   node tools/test/skin-community.js   shots: $CI_SHOTS
const srv = require('./srv'), fs = require('fs');
const out = (process.env.CI_SHOTS || '/tmp/skin-community') + '/'; fs.mkdirSync(out, { recursive: true });
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };

(async () => {
  for (const [w, theme] of [[390, 'light'], [390, 'dark'], [1440, 'light'], [1440, 'dark']]) {
    const s = await srv({ page: 'index.html', viewport: { width: w, height: 900 }, wait: 100 }), p = s.p, tag = `${w}-${theme}`;
    await p.goto(`https://hub.test/features/skin/dev.html?app=today&time=21:40&theme=${theme}`); await p.waitForTimeout(3000);
    const click = async (sel) => { await p.locator(sel).first().click({ timeout: 6000 }); await p.waitForTimeout(800); };
    const shot = async (n) => {
      await p.screenshot({ path: `${out}${n}-${tag}.png` });
      const o = await p.evaluate(() => [...document.querySelectorAll('.sheet-body,.sheet-foot')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
      check(!o.length, `nothing wider than its box: ${n} (${tag})`, o);
    };
    const kept = async (what) => { const f = await p.evaluate(() => document.activeElement === document.body); check(!f, `focus kept ${what} (${tag})`); };
    const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(700); };
    try {
      await click('[data-act="k.sheet|community"]'); await shot('1-off');
      await click('.sheet [data-chg="xcomm"]'); await shot('2-browse'); await kept('after turning it on');
      await click('.sheet [data-act="k.copen|r1"]'); await shot('3-routine');
      await click('.sheet [data-act="k.crep|r1"]'); await shot('4-report'); await kept('after Report'); await click('.sheet [data-act="k.csend|routines~r1~spam"]'); check(await p.locator('.sheet', { hasText: 'Reported.' }).count() > 0, `a report is confirmed (${tag})`);
      await click('.sheet [data-act="k.ccopy|r1"]'); check(await p.locator('body', { hasText: 'added to your routines' }).count() > 0, `a routine is copied (${tag})`); await kept('after copying');
      await click('[data-act="k.sheet|community"]'); await click('.sheet-foot [data-act="k.sheet|cshare"]'); await p.fill('#sk-ctitle', 'This cures spots'); await click('.sheet-foot [data-act="k.cshare"]'); await shot('5-share-refused');
      check(await p.locator('.sheet', { hasText: 'No medical claims' }).count() > 0, `a medical claim is refused (${tag})`);
      await p.fill('#sk-ctitle', 'My calm routine'); await shot('6-share'); await click('.sheet-foot [data-act="k.cshare"]'); await shot('7-mine'); check(await p.locator('.sheet', { hasText: 'Waiting for review' }).count() > 0, `a shared routine waits for review (${tag})`);
      await esc(); await kept('after Escape');
      await click('[data-act="k.tab|shelf"]');
      await click(':is([data-act^="k.sheet|product~"],[data-act^="k.lprod|"]):has-text("Barrier moisturiser")'); await click(':is(.sheet,.lp) [data-act^="k.sheet|creviews~"]'); await shot('8-reviews');
      await click('.sheet [data-act="k.cstar|4"]'); await kept('after choosing stars'); await p.fill('#sk-ctext', 'Comfortable under sunscreen.'); await click('.sheet-foot [data-act="k.cpost"]'); await shot('9-reviewed');
      check(await p.locator('.sheet', { hasText: 'Waiting for review' }).count() > 0, `a review waits for review (${tag})`);
    } catch (e) { check(false, `walk (${tag})`, e.message.split('\n').slice(0, 3).join(' ~ ')); }
    check(!s.errs.length, `no JS errors (${tag})`, s.errs); await s.b.close();
  }
  console.log(bad ? bad + ' FAIL' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
