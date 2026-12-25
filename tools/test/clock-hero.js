#!/usr/bin/env node
// Parity for the phone door's hero (CEO 2026-12-25): every control of the compact L header has a visible home in the hero, the tabs and list below
// are the same, Today's board (no hero) is unchanged, and nothing shows twice. 390 px, light and dark.   node tools/test/clock-hero.js   exit 1 on FAIL
const srv = require(process.cwd() + '/tools/test/srv.js'), SH = (process.env.CI_SHOTS || '/tmp/clock-hero') + '/'; require('fs').mkdirSync(SH, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const W = '.widget[data-type="clock"] ';
(async () => {
  for (const theme of ['light', 'dark']) {
    const init = theme === 'dark' ? () => { try { localStorage.setItem('hub.theme', 'dark'); } catch (e) {} const set = () => document.documentElement && document.documentElement.setAttribute('data-theme', 'dark'); set(); document.addEventListener('DOMContentLoaded', set); } : undefined;
    let { b, p, errs } = await srv({ page: 'features/clock/dev.html?widgets=clock:L&hero=1&running=1', viewport: { width: 390, height: 844 }, touch: true, wait: 3000, init });
    const r = await p.evaluate((W) => { const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const old = ['ck.sheet|world', 'ck.al.edit|'], hero = [...document.querySelectorAll(W + '.lhero [data-act]')].filter(vis).map((e) => e.dataset.act);
      return { old, hero, lhd: vis(document.querySelector(W + '.lhd')), dial: vis(document.querySelector(W + '.lhero .hd-dial')), strip: document.querySelectorAll(W + '.lhero .hd-city').length, runs: document.querySelectorAll(W + '.lhero .hd-run').length,
        tabs: [...document.querySelectorAll(W + '[data-act^="ck.tab|"]')].filter(vis).length, clocks: [...document.querySelectorAll(W + '[data-live="clock"]')].filter(vis).length,
        ring: document.querySelector(W + '[data-live="ring"]') && +document.querySelector(W + '[data-live="ring"]').getAttribute('stroke-dashoffset') }; }, W);
    ok(!r.lhd && r.dial, theme + ': the hero replaces the compact header');
    for (const a of r.old) ok(r.hero.some((h) => h.split('|')[0] === a.split('|')[0]), theme + ': the header\'s ' + a + ' is in the hero');
    ok(r.strip >= 2 && r.runs >= 1, theme + ': world strip (' + r.strip + ' cities) and running chips (' + r.runs + ')');
    ok(r.tabs >= 4, theme + ': the tabs are below (' + r.tabs + ')'); ok(r.clocks === 1, theme + ': the time shows once (A16), seen ' + r.clocks);
    ok(r.ring > 0, theme + ': the ring is partly full toward the next reminder');
    await p.screenshot({ path: SH + 'clock-door-hero-' + theme + '-390.png' }); ok(!errs.length, theme + ': no JS errors ' + errs.slice(0, 2).join(' | ')); await b.close();
    ({ b, p, errs } = await srv({ page: 'features/clock/dev.html?widgets=clock:L', viewport: { width: 390, height: 844 }, touch: true, wait: 3000, init }));
    ok(await p.evaluate((W) => { const h = document.querySelector(W + '.lhero'), c = document.querySelector(W + '.lhd'); return !!c && c.getClientRects().length > 0 && (!h || !h.getClientRects().length); }, W), theme + ': on Today\'s board (no hero) L is unchanged');
    await b.close();
  }
  const d = await srv({ page: 'app/clock/index.html', viewport: { width: 390, height: 844 }, touch: true, wait: 5000 });
  ok(await d.p.evaluate((W) => { const h = document.querySelector(W + '.lhero'); return !!h && h.getClientRects().length > 0; }, W), 'the real door shows the hero');
  ok(await d.p.evaluate((W) => [...document.querySelectorAll(W + '[data-act="ck.al.new"]')].filter((e) => e.getClientRects().length).length <= 1, W), 'the real door: "+ Reminder" once (A16)');
  await d.p.screenshot({ path: SH + 'clock-door-real-390.png' }); ok(!d.errs.length, 'the real door: no JS errors'); await d.b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
