#!/usr/bin/env node
// The admin site's Landing and Waitlist pages on made-up data (?demo), with real pointer clicks and keys, at 390 and 1440, light and dark:
//   Landing: custom section order (Earlier/Later buttons, keyboard pick-up and arrows), a headline edit with its limit and the live preview,
//   an A/B split that must add up to 100 (Publish stays off until it does), the per-day results, Publish with confirm then Undo,
//   one-tap roll back then Undo, < and > refused before Publish, the last 10 versions only.
//   Waitlist: list, search, CSV export (spreadsheet-safe cells), delete one address with confirm.
//   Every page: no JS errors, nothing wider than the screen, buttons big enough (44 px phone, 24 px laptop), no number spinners.
//   node tools/test/admin-landing.js        shots: $CI_SHOTS (default /tmp/admin-landing)
const srv = require('./srv'), fs = require('fs');
const out = (process.env.CI_SHOTS || '/tmp/admin-landing') + '/'; fs.mkdirSync(out, { recursive: true });
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
const WIDTHS = (process.env.WIDTHS || '390,1440').split(',').map(Number), THEMES = (process.env.THEMES || 'light,dark').split(',');
const PAGES = ['landing', 'waitlist', 'flags', 'costs', 'health', 'community', 'users', 'support', 'activity'];

// the page scrolls inside .adm-main; let it grow for a full-page picture
const tall = (p) => p.evaluate(() => { for (const e of [document.documentElement, document.body, document.getElementById('adm-root'), document.querySelector('.adm-main')]) if (e) { e.style.height = 'auto'; e.style.overflow = 'visible'; } });
const layout = (p) => p.evaluate(() => {
  const phone = innerWidth <= 700; const min = phone ? 44 : 24;
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const small = [...document.querySelectorAll('[data-page] button, [data-page] input, [data-page] summary, [data-page] a, .hn-side a, .adm-tabs a')].filter(vis)
    .filter((b) => { const r = b.getBoundingClientRect(); return (b.type === 'checkbox' ? r.height : Math.min(r.height, r.width)) < min - 0.5; }).map((b) => (b.getAttribute('aria-label') || b.textContent || b.name || b.tagName).trim().slice(0, 30));
  const wide = [...document.querySelectorAll('[data-page] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 && !e.closest('.adm-scrollx, .adm-frame'); }).length;
  return { side: document.documentElement.scrollWidth - innerWidth, wide, small: [...new Set(small)], spinners: document.querySelectorAll('[data-page] input[type="number"]').length };
});

(async () => {
  for (const w of WIDTHS) for (const theme of THEMES) {
    const s = await srv({ page: 'index.html', viewport: { width: w, height: 900 }, wait: 100 }), p = s.p, tag = `${w}-${theme}`;
    const page = p.locator('[data-page]');
    const click = async (sel) => { await p.locator(sel).first().click({ timeout: 6000 }); await p.waitForTimeout(400); };
    const dialogOk = async () => { await p.locator('dialog[open] button[value="ok"]').click({ timeout: 4000 }); await p.waitForTimeout(500); };
    const toastText = () => p.locator('.toast').first().innerText().catch(() => '');
    try {
      await p.goto('https://hub.test/admin/index.html?demo#landing'); await p.waitForSelector('[data-publish]', { timeout: 10000 });
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme); await p.waitForTimeout(500);
      check(await p.locator('[data-publish]').isDisabled(), `${tag}: Publish is off with nothing changed`);

      // design: custom, then the order
      await click('[data-group="variant"][data-value="custom"]');
      const order = () => p.$$eval('.adm-order .adm-item', (li) => li.map((x) => x.dataset.id));
      const first = await order();
      check(first.length > 5 && await p.locator('.adm-order [data-move="-1"]').first().isDisabled(), `${tag}: custom shows the section list; the first row cannot move earlier`, first.length);
      await p.locator('.adm-order .adm-item').nth(1).locator('[data-move="-1"]').click(); await p.waitForTimeout(200);
      const moved = await order();
      check(moved[0] === first[1] && moved[1] === first[0], `${tag}: Earlier moves a section up one`, moved.slice(0, 2));
      check(await p.evaluate(() => document.activeElement && document.activeElement.dataset.move === '1'), `${tag}: focus stays on the row (the partner button when it reaches the top)`);
      await p.locator('.adm-order .adm-item').first().locator('[data-move="1"]').click(); await p.waitForTimeout(200);
      check((await order()).join() === first.join(), `${tag}: Later moves it back`);
      await p.locator('.adm-order .adm-grip').first().focus(); await p.keyboard.press('Space'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Space'); await p.waitForTimeout(200);
      check((await order())[2] === first[0], `${tag}: keyboard pick-up, two arrows down, drop`, (await order()).slice(0, 3));
      check(/Dropped/.test(await p.locator('.adm-order + [role="status"]').innerText()), `${tag}: the move is announced`);

      // words: a headline within its limit, and the preview shows it
      await click('details.adm-line > summary >> nth=0');
      const box = p.locator('[data-path^="copy|"][data-path$="|headline"]').first();
      await box.evaluate((e) => e.closest('details').setAttribute('open', ''));
      const max = Number(await box.getAttribute('maxlength'));
      await box.fill('x'.repeat(max + 10));
      check((await box.inputValue()).length === max, `${tag}: the headline stops at its limit (${max})`);
      await box.fill('Admin preview check'); await p.waitForTimeout(1800);
      const inFrame = await p.evaluate(() => [...document.querySelectorAll('.adm-frame iframe')].map((f) => { try { return f.contentDocument.body.innerText.includes('Admin preview check'); } catch { return 'blocked'; } }));
      check(inFrame.length === 2 && inFrame.every((x) => x === true), `${tag}: both preview frames show the new headline`, inFrame);
      await box.fill('a <b> c'); await p.waitForTimeout(150);
      check(await p.locator('[data-publish]').isDisabled() && /< or >/.test(await p.locator('[data-problem]').innerText()), `${tag}: < and > are refused before Publish`);
      await box.fill('Admin preview check');

      // A/B: the split must add up to 100
      const share = (v) => p.locator(`[data-share="${v}"]`);
      await share('c1').fill('10'); await p.waitForTimeout(150);
      check(await p.locator('[data-publish]').isDisabled() && /add up to 110%/.test(await p.locator('[data-total]').innerText()), `${tag}: a split of 110% keeps Publish off and says so`, await p.locator('[data-total]').innerText());
      await share('mix').fill('4a0'); await p.waitForTimeout(150);
      check((await share('mix').inputValue()) === '40' && /3 designs, shares add up to 100%/.test(await p.locator('[data-total]').innerText()), `${tag}: digits only; three designs at 100%`);
      check(!(await p.locator('[data-publish]').isDisabled()), `${tag}: Publish is on once the config passes`, await p.locator('[data-problem]').innerText());
      await p.locator('[data-abcard] details > summary').click(); await p.waitForTimeout(200);
      const days = await p.locator('[data-abcard] details tbody tr').count();
      check(days === 14, `${tag}: results by day, per design (7 days x 2 designs)`, days);

      await p.evaluate(() => document.querySelector('.adm-main').scrollTo(0, 0)); await p.waitForTimeout(200);
      let l = await layout(p); check(l.side <= 1 && !l.wide && !l.small.length && !l.spinners, `${tag}: landing fits, targets big enough, no spinners`, l);
      await tall(p); await p.screenshot({ path: out + `landing-${tag}.png`, fullPage: true });
      await p.goto('https://hub.test/admin/index.html?demo#landing'); await p.waitForSelector('[data-publish]', { timeout: 10000 });
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);

      // publish with confirm, then Undo; a cancelled confirm publishes nothing
      const live = () => p.locator('.card:has(h2:text("Last 10 versions")) .adm-line').first().innerText();
      await click('[data-group="variant"][data-value="c1"]');
      await click('[data-publish]'); check(/Design C1/.test(await p.locator('dialog[open]').innerText()), `${tag}: the confirm says what goes live`);
      await p.locator('dialog[open] button[value=""]').click(); await p.waitForTimeout(300);
      check(/Version 3 \(live\)/.test(await live()), `${tag}: Cancel publishes nothing`);
      await click('[data-publish]'); await dialogOk();
      check(/Version 4 \(live\)/.test(await live()) && /Published/.test(await toastText()), `${tag}: Publish makes version 4 live`, await live());
      await click('.toast button:has-text("Undo")'); await p.waitForTimeout(400);
      check(/Version 5 \(live\)/.test(await live()) && (await p.locator('[data-group="variant"][aria-checked="true"]').innerText()) === 'Mix', `${tag}: Undo puts the old config back (as version 5)`);
      // one-tap roll back, then Undo
      await click('[data-restore="1"]');
      check(/Version 6 \(live\)/.test(await live()) && (await p.locator('[data-group="variant"][aria-checked="true"]').innerText()) === 'C3', `${tag}: Roll back is one tap`, await live());
      await click('.toast button:has-text("Undo")'); await p.waitForTimeout(400);
      check(/Version 7 \(live\)/.test(await live()) && (await p.locator('[data-group="variant"][aria-checked="true"]').innerText()) === 'Mix', `${tag}: and can be undone`);
      for (let i = 0; i < 6; i++) { await click('[data-restore]'); }
      check((await p.locator('.card:has(h2:text("Last 10 versions")) .adm-line').count()) === 10, `${tag}: only the last 10 versions are listed`);

      // waitlist
      await p.goto('https://hub.test/admin/index.html?demo#waitlist'); await p.waitForSelector('[data-del]', { timeout: 10000 });
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme); await p.waitForTimeout(300);
      const rows = () => p.locator('[data-rows] [data-del]').count();
      check((await rows()) === 8, `${tag}: the waitlist lists every address`, await rows());
      await p.locator('[data-q]').fill('noor'); await p.waitForTimeout(150);
      check((await rows()) === 1, `${tag}: search narrows the list`);
      await p.locator('[data-q]').fill(''); await p.waitForTimeout(150);
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), click('[data-csv]')]);
      const csv = fs.readFileSync(await dl.path(), 'utf8');
      check(/^email,design,joined,last asked\r\n"robin@example\.test","C3","20\d\d-/.test(csv) && csv.trim().split('\r\n').length === 9, `${tag}: CSV export, one row per address`, csv.slice(0, 80));
      l = await layout(p); check(l.side <= 1 && !l.wide && !l.small.length, `${tag}: waitlist fits, targets big enough`, l);
      await tall(p); await p.screenshot({ path: out + `waitlist-${tag}.png`, fullPage: true });
      await p.locator('[data-del]').first().click(); await p.locator('dialog[open] button[value=""]').click(); await p.waitForTimeout(300);
      check((await rows()) === 8, `${tag}: Cancel keeps the address`);
      await p.locator('[data-del]').first().click(); check(/cannot be undone/.test(await p.locator('dialog[open]').innerText()), `${tag}: delete says it is for good`);
      await dialogOk();
      check((await rows()) === 7 && !/robin@/.test(await page.innerText()) && /Deleted robin@example\.test/.test(await toastText()), `${tag}: delete removes one address`);
      check(await p.evaluate(() => !!document.activeElement && document.activeElement !== document.body), `${tag}: focus lands on the list after a delete`);
      await p.goto('https://hub.test/admin/index.html?demo#activity'); await p.waitForTimeout(800);
      check(/Opened the waitlist/.test(await page.innerText()), `${tag}: the activity log names waitlist actions`);

      // every other page opens without errors and fits
      for (const id of PAGES) {
        await p.goto(`https://hub.test/admin/index.html?demo#${id}`); await p.waitForTimeout(900);
        await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme); await p.waitForTimeout(150);
        const t = await page.innerText();
        l = await layout(p);
        check(!/did not work|could not/.test(t) && l.side <= 1 && !l.wide && !l.small.length && !l.spinners, `${tag}: ${id} opens and fits`, { l, t: t.slice(0, 60) });
        if (!['landing', 'waitlist'].includes(id)) { await tall(p); await p.screenshot({ path: out + `${id}-${tag}.png`, fullPage: true }); }
      }
    } catch (e) { check(false, tag, e.message.split('\n')[0]); }
    check(!s.errs.length, `${tag}: no JS errors`, s.errs); await s.b.close();
  }
  console.log(bad ? bad + ' FAIL' : 'all pass'); process.exit(bad ? 1 : 0);
})();
