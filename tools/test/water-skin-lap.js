#!/usr/bin/env node
// The Water and Skin laptop pages (made-up data): every tab on the dev pages and inside the real app door with its sidebar, at 1440, 1280 and 1024 with Larger
// text, light and dark: drawn, nothing wider than the window or its box, no JS errors.   node tools/test/water-skin-lap.js [water|skin] [--quick]   shots: $CI_SHOTS
const srv = require('./srv'), fs = require('fs');
const out = (process.env.CI_SHOTS || '/tmp/water-skin-lap') + '/'; fs.mkdirSync(out, { recursive: true });
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
const want = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : null, quick = process.argv.includes('--quick');
const PAGES = { water: ['day', 'plan', 'insights', 'settings'], skin: ['today', 'routine', 'shelf', 'photos', 'insights'] };
// the dev page has no sidebar, so it is opened as wide as the app leaves beside one
const SIZES = quick ? [[1440, '', 'light']] : [[1440, '', 'light'], [1440, '', 'dark'], [1280, '', 'light'], [1024, 'large', 'light'], [1024, 'large', 'dark']];

async function look(t, name) {
  const o = await t.p.evaluate(() => {
    const lp = document.querySelector('.lp'); if (!lp) return { none: true };
    const over = [...lp.querySelectorAll('.lp-card,.lp-list,.lp-main,.lp-aside,.lp-head,.btn,.lp-quick button')].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map((e) => e.className + ' ' + e.textContent.trim().slice(0, 30));
    return { side: document.documentElement.scrollWidth - innerWidth, over };
  });
  check(!o.none, `laptop page drawn: ${name}`); if (!o.none) check(o.side <= 1 && !o.over.length, `nothing wider than its box: ${name}`, o);
  await t.p.screenshot({ path: out + name + '.png', fullPage: true });
}
async function dev(app, q, w, size, theme, then) {
  const s = await srv({ page: 'index.html', viewport: { width: w - 232, height: 900 }, wait: 100 });
  await s.p.goto(`https://hub.test/features/${app}/dev.html?${q}&theme=${theme}${size ? '&text=' + size : ''}`); await s.p.waitForTimeout(3000);
  try { await then(s); } catch (e) { check(false, `${app} ${q} ${w}`, e.message.split('\n')[0]); }
  check(!s.errs.length, `no JS errors: ${app} ${q} ${w}`, s.errs); await s.b.close();
}
(async () => {
  for (const app of Object.keys(PAGES).filter((a) => !want || a === want)) for (const [w, size, theme] of SIZES) {
    const tag = `${w}${size ? '-large' : ''}-${theme}`, base = app === 'water' ? 'time=15:40' : 'services=1&vault=1&time=21:40';
    for (const tab of PAGES[app]) await dev(app, `app=${tab}&${base}`, w, size, theme, (t) => look(t, `${app}-${tab}-${tag}`));
    await dev(app, `app=${PAGES[app][0]}&empty=1`, w, size, theme, (t) => look(t, `${app}-empty-${tag}`));
  }
  // one page of each, and the dialogs
  if (!want || want === 'water') await dev('water', 'app=day&time=15:40', 1440, '', 'light', async (t) => {
    await t.p.locator('.lp [data-act="wt.custom"]').first().click(); await t.p.waitForTimeout(800); await t.p.screenshot({ path: out + 'water-custom-dialog.png' }); await t.p.keyboard.press('Escape'); await t.p.waitForTimeout(600);
    const d = t.p.locator('.lp [data-act^="wt.day|"]').first(); if (await d.count()) { await d.click(); await t.p.waitForTimeout(900); await look(t, 'water-detail'); }
  });
  if (!want || want === 'skin') await dev('skin', 'app=shelf&services=1&vault=1&time=21:40', 1440, '', 'light', async (t) => {
    await t.p.locator('.lp [data-act^="k.lprod|"]').first().click(); await t.p.waitForTimeout(900); await look(t, 'skin-detail');
    await t.p.locator('.lp [data-act="k.lprod|"]').click(); await t.p.waitForTimeout(600);
    await t.p.locator('.lp [data-act="k.tab|routine"]').click(); await t.p.waitForTimeout(900);
    const names = () => t.p.locator('.lp [data-routine]').first().locator('li[data-step] .lp-tx b').allInnerTexts(), before = await names();
    await t.p.locator('.lp li[data-step] .lp-tx').first().focus(); await t.p.keyboard.press('Alt+ArrowDown'); await t.p.waitForTimeout(900); const after = await names();
    check(after[1] === before[0], 'a step moves with Alt and the down arrow', { before, after });
    check(await t.p.evaluate(() => document.activeElement !== document.body), 'focus kept after moving a step');
    await t.p.locator('.lp li[data-step]').first().dragTo(t.p.locator('.lp li[data-step]').nth(1)); await t.p.waitForTimeout(900); check((await names())[0] === before[0], 'a step moves by dragging', await names());
    const n = await t.p.locator('.lp li[data-step]').count(); await t.p.locator('.lp [data-act^="k.lrm|"]').click(); await t.p.waitForTimeout(900); check((await t.p.locator('.lp li[data-step]').count()) === n - 1, 'a step is removed (with Undo)');
    await t.p.locator('[data-toast-action], .toast button').filter({ hasText: 'Undo' }).first().click(); await t.p.waitForTimeout(900); check((await t.p.locator('.lp li[data-step]').count()) === n, 'Undo brings it back');
    await t.p.locator('.lp [data-act="k.tab|today"]').click(); await t.p.waitForTimeout(800); await t.p.locator('.lp [data-act^="k.play|"]').click(); await t.p.waitForTimeout(900); await look(t, 'skin-player');
  });
  // inside the app, with the sidebar
  for (const app of Object.keys(PAGES).filter((a) => !want || a === want)) for (const [w, size, theme] of SIZES) for (const tab of quick ? [PAGES[app][0]] : PAGES[app]) {
    const s = await srv({ page: `app/index.html#${app}-${tab}`, viewport: { width: w, height: 900 }, wait: 100, init: (a) => { try { localStorage.setItem('hub.theme', a[0]); } catch { /* none */ } }, initArg: [theme] });
    await s.p.reload(); await s.p.waitForTimeout(4500);
    await s.p.evaluate(([th, sz]) => { document.documentElement.dataset.theme = th; if (sz) document.documentElement.dataset.textSize = sz; }, [theme, size]); await s.p.waitForTimeout(700);
    await look(s, `door-${app}-${tab}-${w}${size ? '-large' : ''}-${theme}`); check(!s.errs.length, `no JS errors: door ${app}-${tab} ${w}`, s.errs); await s.b.close();
  }
  console.log(bad ? bad + ' FAIL' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
