#!/usr/bin/env node
// The newer Water and Skin screens on their dev pages (made-up data): each is opened and photographed at 390 and 1440, no JS errors, and after a log, a tick, a
// starter routine, Start and Escape the keyboard focus must not fall to the page (A6).   node tools/test/water-skin-new.js [water|skin]   shots: $CI_SHOTS or /tmp
const srv = require('./srv'), fs = require('fs');
const out = (process.env.CI_SHOTS || '/tmp/water-skin-new') + '/'; fs.mkdirSync(out, { recursive: true });
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
const want = process.argv[2];

async function open(page, w) {
  const s = await srv({ page, viewport: { width: w, height: 900 }, wait: 2500 }), p = s.p;
  // the camera, and the photo vault's cryptography, need a secure page
  await p.goto('https://hub.test/' + page); await p.waitForTimeout(2500);
  const act = (a) => p.locator(`[data-act="${a}"]:visible`).first();
  const h = {
    ...s, act,
    shot: (n) => p.screenshot({ path: `${out}${n}-${w}.png` }),
    async click(a) { await act(a).click({ timeout: 6000 }); await p.waitForTimeout(700); },
    async key(a) { await act(a).focus({ timeout: 6000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(1000); },
    async esc() { await p.keyboard.press('Escape'); await p.waitForTimeout(800); },
    async focused(what) { const f = await p.evaluate(() => { const e = document.activeElement; return e === document.body ? 'BODY' : (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30); }); check(f !== 'BODY', `focus kept ${what} (${w})`, f); },
    async wide(what) { const o = await p.evaluate(() => [...document.querySelectorAll('.sheet-body,.scr-b,.widget-body')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className)); check(!o.length, `nothing wider than its box: ${what} (${w})`, o); },
    // one step of the walk: a failure is reported and the walk goes on
    async step(name, fn) { try { await fn(); } catch (e) { check(false, `${name} (${w})`, String(e.message).split('\n').filter((l, i) => !i || /intercept|waiting for|not visible|not stable/.test(l)).slice(0, 4).join(' ~ ')); await p.keyboard.press('Escape'); await p.waitForTimeout(500); } },
    async end() { check(!s.errs.length, `no JS errors: ${page} (${w})`, s.errs); await s.b.close(); },
  };
  return h;
}

async function water(w) {
  const t = await open('features/water/dev.html?widgets=water:' + (w > 700 ? 'W' : 'L') + '&time=15:40', w), { p } = t;
  await t.shot('water-widget');
  await t.step('glass', async () => { await t.key('wt.add|250|Glass'); await t.focused('after a glass'); });
  await t.step('drinks', async () => { await t.click('wt.custom'); await t.shot('water-custom'); await t.click('wt.quick|coffee'); await t.focused('after a coffee'); await t.shot('water-after-coffee'); });
  await t.step('latte', async () => { await t.click('wt.custom'); await p.selectOption('#wt-drink', 'latte'); await p.waitForTimeout(300); await t.shot('water-custom-latte'); await t.wide('custom drink'); await t.key('wt.clog'); await t.focused('after Log'); });
  await t.step('friends', async () => { await t.click('wt.friends'); await t.shot('water-friends'); await t.wide('friends'); await t.esc(); await t.focused('after Escape from friends'); });
  if (w > 700) await t.step('insights', async () => { await t.click('wt.insights'); await t.shot('water-insights'); await t.esc(); await t.click('wt.pattern'); await t.shot('water-when-you-drink'); await t.esc(); });
  else await t.step('year', async () => { await t.click('wt.days'); await t.click('wt.year'); await t.shot('water-year'); await t.wide('year'); await t.esc(); });
  await t.step('settings', async () => { await t.click('wt.planopen'); await t.click('wt.settings'); await p.locator('#wt-o-name').scrollIntoViewIfNeeded(); await t.shot('water-settings-drinks'); await t.wide('settings'); });
  await t.end();
}

async function skin(w) {
  const t = await open('features/skin/dev.html?app=today&services=1&vault=1&time=21:40', w), { p } = t;
  await t.shot('skin-today');
  await t.step('tick', async () => { const a = await p.locator('[data-act^="k.tick|"]:visible').first().getAttribute('data-act'); await t.key(a); await t.focused('after a tick'); });
  await t.step('start', async () => { const a = await p.locator('[data-act^="k.play|"]:visible').first().getAttribute('data-act'); await t.key(a); await t.shot('skin-player'); await t.focused('after Start'); await t.key('k.stop'); await t.focused('after Stop'); });
  await t.step('buddy', async () => { await t.click('k.sheet|buddy'); await t.shot('skin-buddy'); await p.locator('[data-chg="xbuddy"]').click(); await p.waitForTimeout(800); await t.shot('skin-buddy-on'); await t.esc(); await t.focused('after Escape from buddy'); });
  await p.context().route('**/world.openbeautyfacts.org/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ status: 1, product: PRODUCT, products: [PRODUCT, { ...PRODUCT, code: '222', product_name: 'Daily gel', brands: 'Sample' }] }) }));
  await t.step('shelf', async () => {
    await t.click('k.tab|shelf'); await t.shot('skin-shelf');
    await t.key('k.draft'); await t.shot('skin-add'); await t.wide('add'); await t.esc(); await t.focused('after Escape from Add a product');
    await t.click('k.sheet|wish'); await p.fill('#sk-wish', 'Barrier cream'); await t.click('k.xwadd'); await t.shot('skin-wishlist'); await t.esc();
    await t.click('k.scanopen|shelf'); await t.shot('skin-scan-off'); await p.locator('.sheet [data-chg="xdb"]').click(); await p.waitForTimeout(800); await t.shot('skin-scan'); await t.wide('scan');
    await p.fill('#sk-code', '12345678'); await t.click('k.xfind'); await t.shot('skin-scan-found'); await t.click('k.xadd'); await p.waitForTimeout(600); check(await p.locator(':is([data-act^="k.sheet|product~"],.lp [data-act^="k.lprod|"])', { hasText: 'Night cream' }).count() > 0, `a scanned product lands on the shelf (${w})`);
  });
  await t.step('database', async () => {
    await t.click('k.draft'); await p.fill('#sk-q', 'cream'); await t.click('k.xsearch'); await t.shot('skin-db-results'); await t.wide('database results'); await t.click('k.xuse|0'); await t.shot('skin-db-filled'); await t.click('k.dsave'); await p.waitForTimeout(600);
    await p.locator(':is([data-act^="k.sheet|product~"],.lp [data-act^="k.lprod|"]):visible', { hasText: 'Night cream' }).first().click(); await p.waitForTimeout(700);
    await p.locator(':is(.sheet,.lp) .chip', { hasText: 'Redness' }).click(); await p.waitForTimeout(700); const dup = await p.locator(':is(.sheet,.lp) [data-act^="k.xdupes|"]').first().getAttribute('data-act'); await t.click(dup); await p.locator(':is(.sheet,.lp) [data-act^="k.xreact|"]').first().scrollIntoViewIfNeeded(); await t.shot('skin-product-reaction-dupes'); await t.wide('product'); if (w > 700) await t.click('k.lprod|'); else await t.esc();
    await t.click('k.draft'); await p.fill('#sk-q', 'gel'); await t.click('k.xsearch'); await t.click('k.xuse|1'); await t.shot('skin-add-reacted'); check(await p.locator('.sheet', { hasText: 'Your skin reacted to' }).count() > 0, `a product like one that hurt is warned about (${w})`); await t.esc();
  });
  await t.step('photos', async () => {
    await t.click('k.tab|photos'); await t.click('k.xguide'); await p.waitForTimeout(800); await t.shot('skin-camera-guide'); await t.wide('camera'); await t.click('k.xshot'); await p.waitForTimeout(1500); await t.shot('skin-photos');
    await t.click('k.sheet|face'); await p.waitForTimeout(600); await t.shot('skin-face-consent'); await t.click('k.xfsend'); await t.shot('skin-face-notes'); check(await p.locator('.sheet [data-act="k.xfsend"]').count() === 0, `no second send button once described (${w})`); await t.esc();
    await t.click('k.sheet|share'); await t.shot('skin-share'); await t.wide('share'); await t.click('k.xlink'); await t.shot('skin-share-link'); await t.esc();
  });
  await t.step('starter', async () => {
    await t.end(); const e = await open('features/skin/dev.html?app=today&empty=1', w);
    await e.key('k.sheet|start'); await e.p.locator('.sheet [data-act^="k.begin|"]').first().focus(); await e.p.keyboard.press('Enter'); await e.p.waitForTimeout(1500); await e.focused('after a starter routine'); await e.shot('skin-after-starter'); await e.end();
  });
}
const PRODUCT = { code: '111', product_name: 'Night cream', brands: 'Sample', quantity: '50 ml', ingredients_text_en: 'Aqua, Glycerin, Niacinamide, Squalane, Ceramide NP, Panthenol, Parfum, Linalool', categories_tags: ['en:face-creams'] };

(async () => {
  // a made-up camera, so the face guide has a picture on a machine without one
  const { chromium } = require('playwright'), launch = chromium.launch.bind(chromium);
  chromium.launch = (o = {}) => launch({ ...o, args: [...(o.args || []), '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  for (const w of [390, 1440]) { if (!want || want === 'water') await water(w); if (!want || want === 'skin') await skin(w); }
  console.log(bad ? bad + ' FAIL' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
