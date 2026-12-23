#!/usr/bin/env node
// One screen shows one time format (LAUNCH A7, lead 2026-12-23): every visible time of day on the Today door (each phone page,
// the laptop board) is written the way core/ui/time-text.js writes it, for the Time setting Auto (the browser's en-US: 12-hour),
// 12 and 24. Prints each stray time with the widget it is in.
//   node tools/test/time-format.js [--widths 390,1440] [--hours auto,12,24] [--page app/todo/index.html]      exit 1 on any stray time
// --page: another door (an app's own page; launch-check runs it on each app's door), default the Today door app/index.html
const srv = require('./srv.js');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const widths = arg('--widths', '390,1440').split(',').map(Number), modes = arg('--hours', 'auto,12,24').split(','), page = arg('--page', 'app/index.html');
// a time of day: "7:30 AM", "7:30 pm", "6 pm", "07:30", "19:05" (not "12:30:15", not "2.5", not "3 of 11")
// "PM" is ended by anything but a letter: an element's text runs its children together ("5:30 PM2 h left"), so \b would miss it
const T12 = /\b(1[0-2]|0?[1-9])(:[0-5]\d)?\s?[AaPp]\.?[Mm](?![A-Za-z])/g, T24 = /(^|[^\d:.])([01]?\d|2[0-3]):([0-5]\d)(?![\d:]|\s?[AaPp]\.?[Mm](?![A-Za-z]))/g;
(async () => {
  let bad = 0;
  for (const hours of modes) for (const w of widths) {
    const phone = w <= 700;
    const { b, p, errs } = await srv({ page, viewport: { width: w, height: phone ? 844 : 900 }, touch: phone, wait: 4500,
      init: (h) => { if (h !== 'auto') localStorage.setItem('hub.hours', h); }, initArg: hours });
    const want = await p.evaluate(async () => { const m = await import('/core/ui/time-text.js'); return { h24: m.hour24(), sample: m.timeText('07:05') }; });
    const scan = () => p.evaluate(({ T12s, T24s }) => {
      const T12 = new RegExp(T12s, 'g'), T24 = new RegExp(T24s, 'g'), out = [], walk = document.createTreeWalker(document.querySelector('#app-root') || document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) {
        const el = n.parentElement, t = n.parentElement.closest('[data-time-raw], .hn-clock, [aria-hidden="true"], script, style') ? '' : el.textContent.replace(/\s+/g, ' ').trim();
        if (!t || !el.getClientRects().length) continue; const r = el.getBoundingClientRect(); if (r.right <= 0 || r.left >= innerWidth || r.bottom <= 0) continue;
        const where = (el.closest('.widget')?.dataset.type) || (el.closest('.hn-side, .hn-bar') ? 'nav' : el.closest('.day-text, .td-hero, .today, .tpage') ? 'today' : el.closest('[class]')?.className?.slice?.(0, 24) || '?');
        for (const m of t.matchAll(T12)) out.push({ kind: '12', text: m[0], where, line: t.slice(0, 60) });
        for (const m of t.matchAll(T24)) out.push({ kind: '24', text: (m[2] + ':' + m[3]), where, line: t.slice(0, 60) });
      }
      return out;
    }, { T12s: T12.source, T24s: T24.source });
    let found = [];
    if (phone) { const n = await p.evaluate(() => document.querySelectorAll('.tpage').length || 1); for (let i = 0; i < n; i++) { await p.evaluate((i) => { const c = document.querySelector('.tpage')?.parentElement; if (c) c.scrollLeft = i * c.clientWidth; }, i); await p.waitForTimeout(600); found = found.concat(await scan()); } }
    else { found = await scan(); }
    // the same element is read once per text node: keep each (where, text, line) once
    const seen = new Set(); found = found.filter((f) => { const k = f.where + f.text + f.line; if (seen.has(k)) return false; seen.add(k); return true; });
    const stray = found.filter((f) => (want.h24 ? f.kind === '12' : f.kind === '24' || /^\d{1,2}\s?[ap]/i.test(f.text) || /[ap]m$/.test(f.text)));
    const byWhere = {}; for (const f of found) byWhere[f.where] = (byWhere[f.where] || 0) + 1;
    console.log(`${stray.length || errs.length ? 'FAIL' : 'PASS'} ${page === 'app/index.html' ? '' : page + ' '}hours=${hours} ${w}: ${found.length} times, want ${want.h24 ? '24-hour' : '12-hour'} like "${want.sample}" | ${JSON.stringify(byWhere)}`);
    for (const f of stray) console.log(`  stray ${f.kind}-hour "${f.text}" in ${f.where}: ${f.line}`);
    if (errs.length) console.log('  JS errors: ' + errs.slice(0, 3).join(' | '));
    bad += stray.length + errs.length;
    await b.close();
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('ERR', e.message.split('\n')[0]); process.exit(1); });
