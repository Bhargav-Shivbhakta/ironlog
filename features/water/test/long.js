#!/usr/bin/env node
// Long content in the sheets tools/test/water-long.js does not open: a past day, When you drink, settings with an explanation open, the Custom sheet with a big amount.
//   node features/water/test/long.js
const path = require('path'); const { open } = require(path.join(__dirname, '../../../tools/test/lib/open'));
const over = () => { const bad = []; for (const r of document.querySelectorAll('.sheet')) { const rb = r.getBoundingClientRect();
  for (const e of r.querySelectorAll('*')) { const cs = getComputedStyle(e), b = e.getBoundingClientRect(); if (cs.display === 'none' || cs.visibility === 'hidden' || !b.width || !b.height) continue;
    if (e.matches('input,textarea,select')) { if (e.scrollWidth > e.clientWidth + 1) bad.push('field clipped: ' + e.getAttribute('aria-label') + ' ' + e.value); }
    else if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    else if (e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') bad.push('clipped: ' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"');
    if ((b.right > rb.right + 1 || b.left < rb.left - 1) && !e.closest('.bars,.chips--scroll')) bad.push('outside: ' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"'); } } return bad; };
(async () => { let fails = 0;
  for (const look of ['precision', 'almanac', 'daylight']) for (const W of [390, 1440]) for (const larger of [false, true]) {
    const r = await open({ page: 'features/water/dev.html?widgets=water:L&time=21:00', look, W, larger }), p = r.p; await p.waitForTimeout(600);
    const day = await p.evaluate(async () => { const e = window.__water.engine, d = new Date(Date.parse(e.ctx().today) - 3 * 864e5).toISOString().slice(0, 10);
      await e.set({ ncup: 'Wasserflasche', nbottle: 'Trinkflasche', nthird: 'Kaffeebecher', goal: 20000 }); await e.add(4999, { date: d, at: 600, plan: null }); await e.setPlan([]); e.state().plans[d] = [{ id: 'z1', time: 480, ml: 4999 }, { id: 'z2', time: 540, ml: 4999, skipped: true }];
      await e.add(100, { date: d, at: 480, plan: 'z1' }); await window.__water.widget.refresh(); return d; });
    const res = [], shot = async (n) => { if (process.env.CI_SHOTS && look === 'precision' && W === 390) await p.screenshot({ path: path.join(process.env.CI_SHOTS, `water-long-${n}${larger ? '-larger' : ''}.png`) }); };
    const check = async (n) => { await p.waitForTimeout(500); res.push(...(await p.evaluate(over)).map((x) => n + ' ' + x)); await shot(n); };
    await p.evaluate(() => window.__water.widget.show('days')); await p.waitForTimeout(400);
    const bb = await p.locator('.sheet [data-scrub]').boundingBox(); await p.mouse.click(bb.x + bb.width * (26.5 / 30), bb.y + bb.height / 2); await p.waitForTimeout(400); await check('days');
    await p.locator(`.sheet [data-act="wt.day|${day}"]`).click(); await check('day');
    await p.locator('.sheet [data-act="wt.dcustom"]').click(); await p.locator('.sheet [data-bind="cu.ml"]').fill('4999'); await check('custom');
    await p.evaluate(() => window.__water.widget.show('pattern')); await check('pattern');
    await p.evaluate(() => window.__water.widget.show('settings')); await p.waitForTimeout(400); await p.locator('.sheet [data-act="wt.info|goal"]').click(); await check('settings');
    const bad = [...new Set(res)]; console.log(`${bad.length || r.errs.length ? 'FAIL' : 'PASS'} ${look} ${W}${larger ? ' +Larger' : ''}${bad.length ? ' | ' + bad.slice(0, 5).join(' ; ') : ''}${r.errs.length ? ' | JS: ' + r.errs[0] : ''}`); if (bad.length || r.errs.length) fails++; await r.b.close(); }
  console.log(fails ? 'RESULT: FAIL ' + fails : 'RESULT: PASS'); process.exit(fails ? 1 : 0); })();
