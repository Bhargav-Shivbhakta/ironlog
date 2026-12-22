#!/usr/bin/env node
// LAUNCH A16: on each laptop page and widget size (made-up data) no control appears twice (same action, visible). Tabs and row controls carry their own ids,
// so a repeat is a real one.   node tools/test/water-skin-once.js
const srv = require('./srv');
let bad = 0;
const PAGES = [...['day', 'plan', 'insights', 'settings'].map((t) => [`features/water/dev.html?app=${t}&time=13:00`, 1208]), ...['today', 'routine', 'shelf', 'photos', 'insights'].map((t) => [`features/skin/dev.html?app=${t}&vault=1&time=21:40`, 1208]),
  ...['day', 'plan', 'insights'].map((t) => [`features/water/dev.html?app=${t}&time=13:00`, 390]), ...['today', 'shelf', 'photos', 'insights'].map((t) => [`features/skin/dev.html?app=${t}&vault=1&time=21:40`, 390]),
  ...['S', 'M', 'L'].flatMap((z) => ['water', 'skin'].map((a) => [`features/${a}/dev.html?widgets=${a}:${z}&time=${a === 'skin' ? '21:40' : '13:00'}`, 390])), ...['W', 'T'].flatMap((z) => ['water', 'skin'].map((a) => [`features/${a}/dev.html?widgets=${a}:${z}&time=13:00`, 1440]))];
(async () => {
  for (const [url, w] of PAGES) {
    const s = await srv({ page: 'index.html', viewport: { width: w, height: 1000 }, wait: 100 }), p = s.p;
    await p.goto('https://hub.test/' + url); await p.waitForTimeout(3000);
    const dup = await p.evaluate(() => { const seen = {}; for (const e of (document.querySelector('.lp') || document.querySelector('.widget-body') || document.querySelector('.scr') || document.body).querySelectorAll('[data-act]')) if (e.checkVisibility()) seen[e.dataset.act] = (seen[e.dataset.act] || 0) + 1; return Object.entries(seen).filter(([, n]) => n > 1).map(([a, n]) => a + ' x' + n); });
    if (dup.length) bad++; console.log((dup.length ? 'FAIL ' : 'PASS ') + w + 'px ' + url + (dup.length ? ' | ' + dup.join(', ') : '')); await s.b.close();
  }
  console.log(bad ? bad + ' FAIL' : 'all pass'); process.exit(bad ? 1 : 0);
})();
