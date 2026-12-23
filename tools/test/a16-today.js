#!/usr/bin/env node
// No double information on Today (LAUNCH A16, lead 2026-12-23), on every phone page and the laptop board:
//  1. a row of the day's pick ("things matter today") never repeats what a widget on the same screen visibly shows;
//  2. Calendar M never repeats a block that a Schedule widget on the same screen visibly shows.
//   node tools/test/a16-today.js [--widths 390,1440] [--hour 9]        exit 1 on any repeat, or when no pick row was shown at all (nothing checked)
// The day's pick shows from 4 to 12 o'clock, so the page's clock is set to --hour (default 9) today; time keeps running from there.
const srv = require('./srv.js');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const widths = arg('--widths', '390,1440').split(',').map(Number), hour = +arg('--hour', '9');
// the page's Date, moved to <hour>:00 today (local), still ticking
const clockAt = (h) => { const R = Date, off = (() => { const d = new R(); d.setHours(h, 0, 0, 0); return d.getTime() - R.now(); })();
  class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } }
  globalThis.Date = D; };
(async () => {
  let bad = 0, picksSeen = 0;
  for (const w of widths) {
    const phone = w <= 700;
    const { b, p, errs } = await srv({ page: 'app/index.html', viewport: { width: w, height: phone ? 844 : 900 }, touch: phone, wait: 5000, init: clockAt, initArg: hour });
    const check = () => p.evaluate(() => {
      const key = (t) => String(t || '').trim().toLowerCase().replace(/^pay\s+/, '').replace(/\s+/g, ' ');
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); };
      const inBox = (e) => { const wd = e.closest('.widget'), r = e.getBoundingClientRect(), bx = wd.getBoundingClientRect(); return r.bottom <= bx.bottom + 1 && r.top >= bx.top - 1; };
      const screen = (phone) => phone ? [...document.querySelectorAll('.tpage')].find((pg) => { const r = pg.getBoundingClientRect(); return r.left >= -2 && r.left < 10; }) || document : document;
      const sc = screen(innerWidth <= 700), out = [];
      const widgetRows = (sel) => [...sc.querySelectorAll(sel)].filter((e) => !e.children.length && e.textContent.trim() && vis(e) && inBox(e));
      const shown = new Map(); for (const e of widgetRows('.widget .widget-body *')) { const k = key(e.textContent); if (!shown.has(k)) shown.set(k, e.closest('.widget').dataset.type); }
      for (const r of [...sc.querySelectorAll('.day-card[data-card="pick"] .day-row, .day-card[data-card="picks"] .day-row')].filter(vis)) { const k = key(r.querySelector('b')?.textContent); if (k && shown.has(k)) out.push(`pick row "${k}" is also in the ${shown.get(k)} widget`); }
      const sched = new Set(widgetRows('.widget[data-type="schedule"] .widget-body *').map((e) => key(e.textContent)));
      for (const t of [...sc.querySelectorAll('.widget[data-type="calendar"][data-size="M"] .ev .tt')].filter((e) => vis(e) && inBox(e))) { const k = key(t.textContent); if (sched.has(k)) out.push(`Calendar M row "${k}" is also in the Schedule widget`); }
      const picks = [...sc.querySelectorAll('.day-card[data-card="pick"] .day-row, .day-card[data-card="picks"] .day-row')].filter(vis).length;
      return { out, picks, widgets: [...sc.querySelectorAll('.widget')].filter(vis).map((x) => x.dataset.type + ':' + x.dataset.size) };
    });
    const pages = phone ? await p.evaluate(() => document.querySelectorAll('.tpage').length || 1) : 1;
    for (let i = 0; i < pages; i++) {
      if (phone) { await p.evaluate((i) => { const c = document.querySelector('.tpage')?.parentElement; if (c) c.scrollLeft = i * c.clientWidth; }, i); await p.waitForTimeout(800); }
      const r = await check();
      console.log(`${r.out.length ? 'FAIL' : 'PASS'} ${w} ${phone ? `page ${i + 1}/${pages}` : 'board'}: ${r.picks} pick rows shown; widgets ${r.widgets.join(' ')}`);
      for (const o of r.out) console.log('  ' + o);
      bad += r.out.length; picksSeen += r.picks;
    }
    if (errs.length) { console.log('  JS errors: ' + errs.slice(0, 3).join(' | ')); bad += errs.length; }
    await b.close();
  }
  if (!picksSeen) { console.log(`FAIL no pick row was shown at ${hour}:00 on any screen: nothing was checked`); bad++; }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', e.message.split('\n')[0]); process.exit(1); });
