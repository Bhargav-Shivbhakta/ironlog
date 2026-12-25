// The phone's Profile tab by keyboard (A6): Enter opens the Account sheet with focus on its first row; Escape closes it and focus is back on the tab.
// Run: bash tools/ci/lock.sh node tools/test/profile-keys.js
const srv = require('./srv');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
(async () => {
  for (const page of ['app/index.html', 'app/todo/index.html', 'app/index.html#notes']) {
    const { b, p, errs } = await srv({ page, viewport: { width: 390, height: 844 }, touch: true, wait: 4000 });
    try {
      await p.focus('.hn-bar [data-act="hn.me"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
      const a = await p.evaluate(() => { const e = document.activeElement; return { nm: e && e.dataset.nm, inSheet: !!(e && e.closest('.sheet')) }; });
      ok(`${page}: Enter on Profile opens Account with focus on its first row`, a.nm === '0' && a.inSheet, JSON.stringify(a));
      await p.keyboard.press('Escape'); await p.waitForTimeout(900);
      ok(`${page}: Escape closes it and focus is back on Profile`, await p.evaluate(() => document.activeElement && document.activeElement.dataset.act === 'hn.me' && !document.querySelector('.sheet:not(.is-leaving)')));
      ok(`${page}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${page}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
