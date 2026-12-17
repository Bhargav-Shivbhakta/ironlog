#!/usr/bin/env node
// Reorder by dragging a grip (real mouse), kept after a reload of the model: node tools/test/training-drag.js [390,1440]
const { open } = require('./lib/open');
(async () => {
  let bad = 0;
  for (const W of (process.argv[2] || '390,1440').split(',').map(Number)) {
    const r = await open({ page: 'app/index.html?widgets=training:L', look: 'precision', W, larger: false }), p = r.p;
    await p.locator('.widget[data-type="training"] [data-act="t.sheet|more"]').first().click(); await p.locator('.sheet [data-act="t.sheet|workout"]').first().click(); await p.waitForSelector('.sheet .dragrow'); await p.locator('.sheet .dragrow').nth(1).scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
    const names = () => p.$$eval('.sheet .dragrow .t', (n) => n.map((x) => x.firstChild.textContent));
    const before = await names(), a = await p.locator('.sheet .dragrow [data-grip]').nth(0).boundingBox(), b = await p.locator('.sheet .dragrow').nth(2).boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(b.x + 40, b.y + b.height * 0.75, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
    const after = await names(), ok = after[2] === before[0] && after[0] === before[1];
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + W + ' drag first exercise below the third: ' + before.slice(0, 3).join(' | ') + '  ->  ' + after.slice(0, 3).join(' | ')); if (!ok) bad++;
    await r.close && r.close();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
