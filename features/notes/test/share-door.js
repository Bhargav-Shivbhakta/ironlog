// The real door: what another app shares (the address app/share-sw hands on) opens "Shared to Notes", whether or not Notes is on Today, once only.
const path = require('path'), srv = require('../../../tools/test/srv');
let fails = 0; const ok = (v, n, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const sheet = '.sheet:not(.is-leaving)';
(async () => {
  for (const width of [390, 1440]) for (const widgets of ['notes:L', 'weight:S']) {
    const at = `share ${width} widgets=${widgets}:`, q = new URLSearchParams({ noteshare: '1', title: 'Lentil soup', text: 'Made up words & more', url: 'https://example.com/soup' });
    const { b, p, errs } = await srv({ page: `app/index.html?widgets=${widgets}#notes?${q}`, viewport: { width, height: 844 }, touch: width < 700, wait: 500 });
    try {
      await p.waitForSelector(`${sheet} [data-act="nt.shsave|note"]`, { timeout: 20000 });
      const text = await p.locator(sheet).innerText();
      ok(/Shared to Notes/.test(text) && /Lentil soup/.test(text) && /Made up words & more/.test(text), `${at} the chooser shows what was shared`, text.slice(0, 200));
      ok(await p.locator(`${sheet} [data-act="nt.shgrocery"]`).count() === 1, `${at} Grocery is still one tap away`);
      ok(!/noteshare/.test(await p.evaluate(() => location.href)), `${at} the words are taken out of the address`, await p.evaluate(() => location.href));
      await p.click(`${sheet} [data-act="nt.shsave|note"]`); await p.waitForTimeout(1500);
      ok(await p.locator('.toast:has-text("Undo")').count() > 0, `${at} saving offers Undo`);
      await p.reload(); await p.waitForTimeout(4000);
      ok(await p.locator(`${sheet} [data-act="nt.shsave|note"]`).count() === 0, `${at} a reload does not ask again`);
    } catch (e) { ok(false, `${at} ${e.message.split('\n')[0]}`); }
    ok(!errs.length, `${at} no page errors`, errs.slice(0, 3).join('; ')); await b.close();
  }
  console.log('share-door TOTAL FAIL ' + fails); process.exit(fails ? 1 : 0);
})();
