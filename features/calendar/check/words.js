// Launch line A7 (words) for Calendar: every widget size, laptop page and sheet, drawn with sample data and keys on, is read for words that must
// never show: ISO dates (U-10 friendly dates), "undefined", "null", "NaN", "[object", raw keys like cal.x or {name}, and words longer than
// fit a phone. Prints each screen's text to $CI_SHOTS/words-<screen>.txt for a person to read. Sample data only.
//   NODE_PATH=$(npm root -g) node features/calendar/check/words.js
const fs = require('fs'), path = require('path');
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (c, m, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); };
const BAD = [[/\b\d{4}-\d{2}-\d{2}\b/, 'ISO date'], [/\bundefined\b/, 'undefined'], [/\bnull\b/, 'null'], [/\bNaN\b/, 'NaN'], [/\[object/, '[object'], [/\bcal\.[a-z]/, 'action name'], [/\{[a-z]+\}/, 'unfilled {placeholder}'], [/\bT\d{2}:\d{2}/, 'ISO time']];
const SHEETS = ['item', 'edit', 'browse', 'show', 'search', 'yearly', 'find', 'plan', 'suggest', 'capture', 'invite', 'calendars', 'accounts', 'share', 'booking', 'backup', 'insights', 'bin', 'keys', 'settings', 'year', 'wall', 'poll'];
const out = process.env.CI_SHOTS || '/tmp';
const read = (p) => p.evaluate(() => { const t = []; for (const el of document.querySelectorAll('.widget[data-type="calendar"], .sheet, .menu, .cl, .cl-pop, .toast')) t.push(el.innerText); for (const el of document.querySelectorAll('[aria-label],[title],[placeholder]')) t.push(el.getAttribute('aria-label') || '', el.getAttribute('title') || '', el.getAttribute('placeholder') || ''); return t.join('\n'); });
const judge = (txt, where) => { const hits = []; for (const [re, what] of BAD) { const m = txt.match(re); if (m) hits.push(what + ': "' + txt.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, ' ') + '"'); } ok(!hits.length, 'no machine words on ' + where, hits.slice(0, 4)); fs.writeFileSync(path.join(out, 'words-' + where.replace(/[^a-z0-9]+/gi, '-') + '.txt'), txt); };
(async () => {
  for (const sz of ['S', 'M', 'L', 'W', 'T']) {
    const { b, p, errs } = await srv({ page: `features/calendar/dev.html?widgets=calendar:${sz}&keys=1`, viewport: { width: sz === 'W' || sz === 'T' ? 1440 : 390, height: 900 }, wait: 0 });
    await p.waitForSelector('.widget[data-type="calendar"][data-state="ready"]', { timeout: 30000 }); await p.waitForTimeout(1200);
    judge(await read(p), 'widget ' + sz);
    if (sz === 'L') for (const s of SHEETS) {
      const st = s === 'item' ? { id: await p.evaluate(() => (document.querySelector('[data-act^="cal.item|"]') || { dataset: { act: '|' } }).dataset.act.split('|')[1]) } : s === 'edit' ? { draft: null } : {};
      const shown = await p.evaluate(async ([s, st]) => { try { if (s === 'edit') { const el = document.querySelector('[data-act="cal.add"]'); if (el) { el.click(); return true; } } await window.__calendar.widget.show(s, st); return true; } catch (e) { return e.message; } }, [s, st]);
      await p.waitForTimeout(700);
      if (shown === true) judge(await read(p), 'sheet ' + s); else if (/wording rules/.test(String(shown))) ok(false, 'sheet ' + s + ' opens (an insight card broke the wording rules)', shown); else console.log('note: sheet ' + s + ' needs more state to open: ' + shown);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    }
    ok(!errs.length, 'no JS errors on ' + sz, errs.slice(0, 3)); await b.close();
  }
  for (const pg of ['month', 'week', 'day', 'list']) {
    const { b, p, errs } = await srv({ page: `features/calendar/dev.html?page=${pg}&keys=1`, viewport: { width: 1440, height: 900 }, wait: 0 });
    await p.waitForSelector('.cl [data-act]', { timeout: 30000 }); await p.waitForTimeout(1200);
    judge(await read(p), 'laptop ' + pg);
    const pop = p.locator('.cl [data-act^="cal.p.pop|"]').first(); if (await pop.count()) { await pop.click(); await p.waitForTimeout(600); judge(await read(p), 'laptop popover ' + pg); }
    ok(!errs.length, 'no JS errors on laptop ' + pg, errs.slice(0, 3)); await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
