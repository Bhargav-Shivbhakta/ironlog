// Delete account offers the data first (features/settings/delete-offer.js, page.js; docs/ACCOUNTS.md §7), in the real Settings page of the dev
// build at 390 and 1440: "Download your data first?" comes BEFORE the final "Delete account?"; "Download my data" starts the export and asks
// nothing more; "Continue to delete" (or Escape) goes on to the final question, which still has the last word.
// NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/delete-offer.js
const srv = require('./srv'); const A = require('assert/strict');
(async () => {
  for (const width of [390, 1440]) {
    const r = await srv({ page: 'app/index.html?seed=0#settings?p=privacy', viewport: { width, height: 900 }, wait: 3500 }), p = r.p;
    const del = '[data-sv*="delete"].sv-danger';
    await p.waitForSelector(del, { timeout: 10000 });
    const dialog = () => p.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? [d.querySelector('h3').textContent, d.querySelector('p')?.textContent || '', ...[...d.querySelectorAll('button')].map((b) => b.textContent)] : null; });
    // 1. Download my data: the export starts, no delete question
    await p.click(del); await p.waitForSelector('dialog[open]');
    A.deepEqual(await dialog(), ['Download your data first?', 'Your file has everything you keep in Wrenna. It is ready in a few minutes. Your export is kept for 7 days; the download link is made fresh each time.', 'Continue to delete', 'Download my data']);
    await p.screenshot({ path: `/tmp/delete-offer-${width}.png` });
    await p.click('dialog[open] .btn--primary'); await p.waitForTimeout(400);
    A.equal(await dialog(), null, 'no delete question after choosing the download');
    // 2. Continue to delete: the final question follows; Cancel there deletes nothing
    await p.click(del); await p.waitForSelector('dialog[open]'); await p.click('dialog[open] .btn--neutral'); await p.waitForTimeout(300);
    const fin = await dialog(); A.equal(fin && fin[0], 'Delete account?', JSON.stringify(fin)); A.match(fin[1], /14 days/);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); A.equal(await dialog(), null);
    // 3. Escape on the offer also goes on to the final question (never deletes by itself)
    await p.click(del); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    A.equal((await dialog() || [])[0], 'Delete account?'); await p.keyboard.press('Escape');
    A.deepEqual(r.errs, [], 'no page errors');
    console.log(`PASS delete account offers the data first at ${width}`); await r.b.close();
  }
})().catch((e) => { console.log('FAIL', e.message.split('\n').slice(0, 6).join(' | ')); process.exit(1); });
