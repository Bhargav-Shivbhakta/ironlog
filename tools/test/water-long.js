#!/usr/bin/env node
// Water long-content pass: long button names, 6000 ml goal, a huge plan (24 drinks), 120 drinks, big numbers, oz units; at 390/820/1440, 3 looks, normal and Larger text.
// Fails on any text clipped or running past its box inside the widget and the open sheets. Run: node tools/test/water-long.js [--sizes L,W,T,M,S]
const { open } = require('./lib/open');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const sizes = val('sizes', 'S,M,L,W,T').split(','), widths = val('widths', '390,820,1440').split(',').map(Number), looks = val('looks', 'precision,almanac,daylight').split(',');
const over = () => { const bad = [];
  const roots = [...document.querySelectorAll('.widget[data-type="water"], .sheet')];
  for (const r of roots) { const rb = r.getBoundingClientRect();
    for (const e of r.querySelectorAll('*')) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue; const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue;
      if (e.closest('.sheet-body,.xr:not(.xr-on)')?.matches('.xr:not(.xr-on)')) continue;
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) continue;
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; if (own && e.textContent.trim().length > 8 && b.height / lh > 3.5 && b.width < 110 && !e.matches('input,textarea')) bad.push('squeezed: ' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"');
      if (e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') bad.push('clipped: ' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"');
      if (b.right > rb.right + 1 || b.left < rb.left - 1) { if (!e.closest('.sheet-body,.bars,.chips--scroll')) bad.push('outside box: ' + e.className + ' "' + e.textContent.trim().slice(0, 30) + '"'); } } }
  return bad; };
(async () => { let fails = 0;
  for (const size of sizes) for (const look of looks) for (const W of widths) for (const larger of [false, true]) {
    const r = await open({ page: `features/water/dev.html?widgets=water:${size}`, look, W, larger }), p = r.p;
    await p.evaluate(async () => { const e = window.__water.engine, today = e.ctx().today;
      await e.set({ ncup: 'Wasserflasche', nbottle: 'Trinkflasche', nthird: 'Kaffeebecher', goal: 6000 });
      for (let i = 0; i < 24; i++) await e.addPlan(420 + i * 40, 250 + (i % 5) * 50);
      for (let i = 0; i < 120; i++) await e.add(50 + (i % 7) * 100, { plan: null, at: 420 + i * 5 });
      document.querySelectorAll('.widget[data-type="water"]').forEach(() => {}); });
    await p.waitForTimeout(300); await p.evaluate(() => window.__water.widget.refresh()); await p.waitForTimeout(500);
    const res = [];
    res.push(...await p.evaluate(over));
    for (const sh of ['plan', 'custom', 'days', 'settings']) { await p.evaluate((s) => window.__water.widget.show(s), sh); await p.waitForTimeout(500); const b = await p.evaluate(over); res.push(...b.map((x) => sh + ' ' + x)); await p.evaluate(() => window.__water.widget.show('plan')); await p.keyboard.press('Escape'); await p.waitForTimeout(350); }
    const e = r.errs.slice(); const bad = [...new Set(res)];
    console.log(`${bad.length || e.length ? 'FAIL' : 'PASS'} ${size} ${look} ${W}${larger ? ' +Larger' : ''}${bad.length ? ' | ' + bad.slice(0, 4).join(' ; ') : ''}${e.length ? ' | JS: ' + e[0] : ''}`);
    if (bad.length || e.length) fails++; await r.b.close(); }
  console.log(fails ? 'RESULT: FAIL ' + fails : 'RESULT: PASS'); process.exit(fails ? 1 : 0); })();
