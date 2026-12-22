// Today's shell tools, real clicks and keys: laptop sidebar collapse, Ctrl K, Ctrl Shift N, full screen, close, live clock; weather (off,
// then with a stand-in server); search inside the apps; long content; a keyboard pass; dark contrast and 44 px targets on every page.
// node tools/test/today-shell.js            (LOOK=precision|almanac|daylight to run one)
const srv = require('./srv');
const R = require('./lib/rules'), contrast = require('./lib/contrast');
const LOOKS = (process.env.LOOK || 'precision,almanac,daylight').split(',');
let bad = 0; const say = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg) };
const ready = async (p) => { await p.waitForSelector('#app-root[data-ready]', {timeout: 30000}).catch(() => {}); await p.waitForTimeout(4000) };
const inject = (p) => p.evaluate(require('./lib/inpage'));
const fake = () => {
  window.__hub.call = async (name, q) => {
    if (name === 'maps.geocode') return {results: [{name: 'Sample City With A Rather Long Name Indeed', address: 'Sample region, Sample country', lat: 10, lng: 20}]};
    const day = (n) => ({date: '2026-12-' + (21 + n), code: 61, maxC: 20 + n, minC: 10, rainPct: 40, humidityPct: 70});
    return {tz: 'UTC', current: {tempC: 18, feelsC: 17, code: 2, windKmh: 12}, days: [0, 1, 2, 3, 4, 5, 6].map(day)};
  };
};

(async () => {
  // ----- laptop shell -----
  {
    const {b, p, errs} = await srv({page: 'app/index.html', viewport: {width: 1440, height: 900}, wait: 1500}); await ready(p); console.log('laptop 1440');
    const width = () => p.evaluate(() => Math.round(document.querySelector('.hn-side').getBoundingClientRect().width));
    const brand = () => p.locator('[data-shell="brand"]:visible');
    const w0 = await width();
    await brand().click(); await p.waitForTimeout(800);
    const w1 = await width(); say(w1 < 110 && w0 > 200, 'brand click collapses the sidebar (' + w0 + ' -> ' + w1 + ' px)');
    await p.reload(); await ready(p); say(await width() === w1, 'collapsed is remembered after a reload');
    await brand().click(); await p.waitForTimeout(800); say(await width() === w0, 'brand click opens it again');
    await p.evaluate(() => { window.__mark = 1 }); await brand().dblclick(); await p.waitForTimeout(2500);
    say(await p.evaluate(() => window.__mark === undefined) && await width() === w0, 'brand double click reloads, sidebar unchanged');
    await ready(p);
    // the clock shows hours and minutes (the approved sidebar); it follows the page's own clock: moved on a minute, it shows the new minute
    const now = () => p.evaluate(() => { const d = new Date(); return [String(d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0'), String(d.getHours()) + ':' + String(d.getMinutes()).padStart(2, '0')]; });
    const t1 = await p.locator('.hn-clock .hn-t').textContent(); say((await now()).some((x) => t1.includes(x)), 'sidebar clock shows the time (' + t1 + ')');
    await p.evaluate(() => { const D = Date, off = 61000; window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])); } static now() { return D.now() + off; } }; }); await p.waitForTimeout(1300);
    const t2 = await p.locator('.hn-clock .hn-t').textContent(); say(t2 !== t1 && (await now()).some((x) => t2.includes(x)), 'and ticks to the next minute (' + t1 + ' -> ' + t2 + ')');
    await p.locator('.hn-clock').click(); await p.waitForTimeout(1200); say(await p.evaluate(() => location.hash === '#clock'), 'the clock opens Clock');
    await p.keyboard.press('Control+k'); await p.waitForTimeout(900);
    say(await p.evaluate(() => !!document.querySelector('.ns-spot') && document.activeElement?.id === 'search-q'), 'Ctrl K: Search, cursor in the box');
    await p.keyboard.type('milk', {delay: 40}); await p.waitForTimeout(1800);
    say(await p.locator('.ns-o small', {hasText: 'Product'}).count() > 0, 'search "milk" finds the Grocery product');
    say(await p.evaluate(() => document.activeElement?.id === 'search-q' && document.activeElement.value === 'milk'), 'typing keeps the cursor and the words');
    await p.locator('.ns-o', {has: p.locator('small', {hasText: 'Product'})}).first().dblclick(); await p.waitForTimeout(1500);
    say(await p.evaluate(() => location.hash === '#grocery' || /grocery/.test(location.pathname)), 'a result opens its app');
    await p.keyboard.press('Control+Shift+N'); await p.waitForTimeout(900);
    say(await p.locator('.sheet #qa').count() === 1, 'Ctrl Shift N opens Add');
    await p.keyboard.press('Escape'); await p.waitForTimeout(700);
    if (!/index\.html$|\/app\/$/.test(new URL(p.url()).pathname)) { await p.goto(p.url().replace(/\/app\/.*$/, '/app/index.html')); await ready(p); }
    await p.locator('.hn-side [data-act="nav|today"]').click(); await p.waitForTimeout(1200);
    const menu = async (t) => { await p.locator('.hn-me').click(); await p.waitForTimeout(400); await p.locator('.nm-pop [data-shell]', {hasText: t}).click(); };     // full screen and close live in the profile menu (approved nav)
    await menu('Full screen'); await p.waitForTimeout(800);
    say(await p.evaluate(() => !!document.fullscreenElement), 'full screen button enters full screen');
    await menu('Exit full screen'); await p.waitForTimeout(800);
    say(await p.evaluate(() => !document.fullscreenElement), 'and leaves it');
    await menu('Close window'); await p.waitForTimeout(900);
    say(p.isClosed() || await p.locator('.toast').count() > 0, 'close window: closed, or a plain message when the browser keeps the tab');
    if (!p.isClosed()) {
      // ----- weather -----
      say(/set your place|unavailable|Weather/.test(await p.locator('.side-wx').textContent()), 'sidebar weather card: ' + (await p.locator('.side-wx').textContent()).trim());
      await p.locator('.side-wx').click(); await p.waitForTimeout(900);
      await p.locator('.sheet [data-act="wx.edit|0"]').click(); await p.locator('.sheet [data-wx-q]').fill('Sample'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
      say(/not switched on/.test(await p.locator('.sheet-body').textContent()), 'no server: city search says it is not switched on, and offers latitude and longitude');
      await p.locator('.sheet [name="lat"]').fill('12'); await p.locator('.sheet [name="lon"]').fill('34'); await p.locator('.sheet [data-wx-ll] button').click(); await p.waitForTimeout(900);
      say(/not switched on/.test(await p.locator('.sheet-body').textContent()), 'no server: the forecast says it is not switched on (no made-up numbers)');
      await p.evaluate(fake);
      await p.locator('.sheet [data-act="wx.edit|0"]').click(); await p.locator('.sheet [data-wx-q]').fill('Sample'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
      await p.locator('.sheet [data-act="wx.pick|0"]').click(); await p.waitForTimeout(900);
      say(/18°|64°/.test(await p.locator('.sheet-body').textContent()), 'forecast shows the temperature');
      await p.locator('.sheet [data-act="wx.unit|F"]').click(); await p.waitForTimeout(500); say(/64°/.test(await p.locator('.sheet-body').textContent()), '°F: 64°');
      await p.locator('.sheet [data-act="wx.unit|C"]').click(); await p.waitForTimeout(500);
      await p.locator('.sheet [data-act="wx.default"]').click(); await p.waitForTimeout(600); say(/default location/.test(await p.locator('.sheet-body').textContent()), 'set as default location');
      await p.locator('.sheet [data-act="wx.edit|1"]').click(); await p.locator('.sheet [data-wx-q]').fill('Sample'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
      await p.locator('.sheet [data-act="wx.pick|0"]').click(); await p.waitForTimeout(900); say(await p.locator('.sheet .wx-now').count() === 2, 'a second city shows its own forecast');
      await p.locator('.sheet [data-act="wx.edit|1"]').click(); await p.locator('.sheet [data-act="wx.cancel"]').click(); await p.waitForTimeout(400); say(await p.locator('.sheet .wx-now').count() === 2, 'Cancel changes nothing');
      await p.locator('.sheet [data-act="wx.edit|1"]').click(); await p.locator('.sheet [data-act="wx.rm"]').click(); await p.waitForTimeout(500); say(await p.locator('.sheet .wx-now').count() === 1, 'Remove this city');
      await p.locator('.sheet [aria-label=Close]').click(); await p.waitForTimeout(700);
      say(/18°/.test(await p.locator('.banner-slot .wxline').first().textContent()), 'banner line: ' + (await p.locator('.banner-slot .wxline').first().textContent()).trim());
      await p.locator('.banner-slot .wxline').first().click(); await p.waitForTimeout(700);
      await p.locator('.sheet input[data-act="wx.on"]').click(); await p.waitForTimeout(700);
      say(await p.locator('.banner-slot .wxline').count() === 0 && /off/.test(await p.locator('.side-wx').textContent()), 'weather off: no line in the banner, card says off');
      await p.locator('.sheet input[data-act="wx.on"]').click(); await p.waitForTimeout(900);
      say(await p.locator('.banner-slot .wxline').count() === 1, 'weather on again: the line is back');
      await p.locator('.sheet [aria-label=Close]').click();
    }
    say(!errs.length, 'JS errors: ' + (errs.join('; ') || 'none'));
    await b.close();
  }
  // ----- phone: long content, keyboard, dark -----
  for (const look of LOOKS) {
    for (const theme of ['light', 'dark']) {
      const {b, p, errs} = await srv({page: 'app/index.html', viewport: {width: 390, height: 844}, wait: 1500, initArg: {theme, look}, init: (o) => { localStorage.setItem('hub.theme', o.theme); localStorage.setItem('hub.look', o.look) }});
      await ready(p); console.log('phone 390 ' + look + ' ' + theme);
      const n = await p.locator('.tpage').count(); const fails = [], small = new Set();
      for (let k = 0; k < n; k++) {
        await p.evaluate((k) => { const t = document.querySelector('#shell .tpages'); t.querySelectorAll('.tpage').forEach((x) => { x.inert = false }); t.scrollTo({left: k * t.clientWidth, behavior: 'instant'}) }, k); await p.waitForTimeout(1500);
        await inject(p);
        const clipped = await p.evaluate((k) => [...document.querySelectorAll('.tpage')[k].querySelectorAll('.widget')].flatMap((w) => { const R = w.getBoundingClientRect(); return [...w.querySelectorAll('button,a[href],input')].filter((c) => { const r = c.getBoundingClientRect(); return r.width && r.height && getComputedStyle(c).visibility !== 'hidden' && (r.bottom > R.bottom + 1 || r.right > R.right + 1) }).map((c) => w.dataset.type + ' "' + (c.getAttribute('aria-label') || c.textContent).trim().slice(0, 30) + '"') }), k);
        if (clipped.length) fails.push('page ' + (k + 1) + ' cut off: ' + clipped.join(', '));
        for (const s of (await R.targets(p)).fails) small.add('page ' + (k + 1) + ' ' + s);
        for (const s of (await contrast(p)).fails) small.add('page ' + (k + 1) + ' ' + s);
        if (process.env.CI_SHOTS && look === 'precision') await p.screenshot({path: process.env.CI_SHOTS + '/today-' + theme + '-' + (k + 1) + '.png'});
      }
      say(!fails.length, 'no control cut off on any page' + (fails.length ? ': ' + fails.slice(0, 6).join(' | ') : ''));
      say(!small.size, '44 px targets and contrast on every page' + (small.size ? ': ' + [...small].slice(0, 14).join(' | ') : ''));
      say(!errs.length, 'JS errors: ' + (errs.join('; ') || 'none'));
      await b.close();
    }
  }
  // ----- long content and keyboard -----
  {
    const {b, p, errs} = await srv({page: 'app/index.html', viewport: {width: 390, height: 844}, wait: 1500}); await ready(p); console.log('long content and keyboard');
    const long = 'Extraordinarily long task name that keeps going and going, Donaudampfschifffahrtsgesellschaftskapitaen 1234567890123';
    await p.evaluate(async (t) => { for (let i = 0; i < 12; i++) await (await window.__hub.adapter('todo')).add({title: t + ' ' + i, due: window.__hub.today()}); await (await window.__hub.adapter('grocery')).addLines([{name: t}]); }, long);
    await p.locator('[data-act="nav|search"]:visible').first().click(); await p.waitForTimeout(1200); await p.locator('#search-q').fill('extraordinarily'); await p.waitForTimeout(1800);
    say(await p.locator('#ns-list .ns-o').count() > 5 && await p.evaluate(() => document.querySelector('.content').scrollWidth <= document.querySelector('.content').clientWidth + 1 && [...document.querySelectorAll('#ns-list .ns-o')].every((r) => r.getBoundingClientRect().right <= innerWidth)), 'long names in Search stay inside the screen (' + await p.locator('#search-out .row').count() + ' rows)');
    for (const big of [false, true]) {
      await p.evaluate((v) => { v ? document.documentElement.setAttribute('data-text-size', 'large') : document.documentElement.removeAttribute('data-text-size'); location.hash = 'today' }, big); await p.waitForTimeout(3000);
      say(await p.evaluate(() => [...document.querySelectorAll('.tpage')].every((g) => g.scrollWidth <= g.clientWidth + 1 && g.scrollHeight <= g.clientHeight + 1)), (big ? 'Larger text' : 'normal text') + ' with long content: every page fits');
    }
    await p.evaluate(() => document.documentElement.removeAttribute('data-text-size')); await p.waitForTimeout(2000);
    // keyboard only: Tab reaches the banner tools, the dots and Add; Enter works; the focus is visible
    const seen = new Set();
    for (let i = 0; i < 120; i++) { await p.keyboard.press('Tab'); seen.add(await p.evaluate(() => { const e = document.activeElement; return e?.dataset?.act?.split('|')[0] || (e?.classList.contains('tp-ind') ? 'dots' : e?.tagName) })) }
    say(['lay.edit', 'banner.menu', 'weather.open', 'person.menu', 'dots', 'nav', 'hn.me'].every((x) => seen.has(x)), 'Tab reaches banner tools, weather, person, dots, the tabs and Profile (' + [...seen].slice(0, 20).join(', ') + ')');
    await p.locator('[data-act="weather.open"]:visible').first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
    say(await p.locator('.sheet').count() === 1, 'Enter opens the Weather sheet'); await p.keyboard.press('Escape'); await p.waitForTimeout(800);
    say(await p.locator('.sheet:not(.is-leaving)').count() === 0, 'Escape closes it');
    await p.locator('[data-act="lay.edit"]:visible').first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
    await p.locator('[data-act="lay.add"]:visible').first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
    const k = await p.locator('.sheet [data-act="gal.quick|clock"]'); await k.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    say(await p.locator('.toast', {hasText: 'widget added'}).count() === 1, 'keyboard: Edit, Add, + adds a widget');
    say(!errs.length, 'JS errors: ' + (errs.join('; ') || 'none'));
    await b.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
})();
