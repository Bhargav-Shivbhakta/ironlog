#!/usr/bin/env node
// Rating gaps 6, 8 and 11 (2026-12-25) in a real browser: quick add on Calendar's own phone page (preview, add, Undo, a word it cannot place opens the
// filled form), side by side on the phone Day and the laptop Week, one heading on #calendar-week, and Today's card without the quick field.
// Also: no sideways overflow, the new text readable (AA from the computed colours), no JS errors. Screenshots in $CI_SHOTS or /tmp/cal-page-quick.
//   node features/calendar/check/page-quick.js        (dark: NODE_OPTIONS=--require=./tools/test/launch/dark.js ...)      exit 1 on any FAIL
const srv = require(process.cwd() + '/tools/test/srv.js'), SH = (process.env.CI_SHOTS || '/tmp/cal-page-quick') + '/'; require('fs').mkdirSync(SH, { recursive: true });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const W = '.wgrid-wrap[data-app-page="calendar"] .widget[data-type="calendar"]', INP = W + ' .cal-qa input';
// contrast of an element's text against the first opaque background behind it (computed colours; the shared check reads pixels)
const contrast = (p, sel) => p.evaluate((sel) => {
  const cv = document.createElement('canvas').getContext('2d'), rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
  const lum = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const out = []; for (const el of document.querySelectorAll(sel)) { if (!el.getClientRects().length) continue; let n = el, bg = null; while (n && n.nodeType === 1) { const c = rgb(getComputedStyle(n).backgroundColor); if (c[3] > 250) { bg = c; break; } n = n.parentElement; } bg = bg || rgb(getComputedStyle(document.body).backgroundColor);
    const fg = rgb(getComputedStyle(el).color), [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); out.push({ text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30), r: (a + 0.05) / (b + 0.05) }); }
  return out; }, sel);
const theme = (p) => p.evaluate(() => document.documentElement.getAttribute('data-theme') || 'light');
const noSideways = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && e.scrollWidth <= e.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }, sel);
(async () => {
  // ---- phone page, 390
  let { b, p, errs } = await srv({ page: 'app/index.html#calendar', viewport: { width: 390, height: 844 }, touch: true, wait: 5000 }); const th = await theme(p);
  ok(await p.isVisible(INP), `390 ${th}: the quick add field is on the page`);
  await p.tap(INP); await p.type(INP, 'Dinner Fri 7pm', { delay: 15 }); await p.waitForTimeout(700);
  const prev = (await p.textContent(W + ' .cal-qa-prev')) || ''; ok(/Fri/.test(prev) && /7:00|19:00/.test(prev), `390 ${th}: the preview says what it understood ("${prev}")`);
  for (const c of await contrast(p, W + ' .cal-qa input, ' + W + ' .cal-qa-prev, ' + W + ' .cal-qa-go')) ok(c.r >= 4.5, `390 ${th}: readable "${c.text}" ${c.r.toFixed(2)}:1`);
  await p.screenshot({ path: `${SH}quick-typed-390-${th}.png` });
  const rows = () => p.evaluate((W) => [...document.querySelectorAll(W + ' .ev')].filter((x) => /Dinner/.test(x.textContent) && !/Schedule/.test(x.textContent)).length, W);
  const before = await rows(); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  const toast = await p.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
  ok(/Added Dinner/.test(toast) && /Undo/.test(toast), `390 ${th}: added at once, toast with Undo ("${toast}")`); ok(await rows() === before + 1, `390 ${th}: the new event is on the page`);
  ok((await p.inputValue(INP)) === '', `390 ${th}: the field is empty again`);
  await p.screenshot({ path: `${SH}quick-added-390-${th}.png` });
  await p.locator('.toast [data-act="undo"]').tap(); await p.waitForTimeout(1500); ok(await rows() === before, `390 ${th}: Undo takes it away again`);
  await p.tap(INP); await p.type(INP, 'Dinner'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  const sheet = await p.evaluate(() => { const s = document.querySelector('.sheet.wsheet[data-sheet-name="edit"]'); return s ? { q: s.querySelector('#f-quick').value, t: s.querySelector('#f-title').value } : null; });
  ok(sheet && sheet.q === 'Dinner' && sheet.t === 'Dinner', `390 ${th}: no day: the full form opens, filled in (${JSON.stringify(sheet)})`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(800);
  await p.tap(W + ' [data-act="cal.view|L|day"]'); await p.waitForTimeout(1200); await p.tap(W + ' [data-act="cal.split"]'); await p.waitForTimeout(1200);
  const cols = await p.evaluate((W) => ({ n: document.querySelectorAll(W + ' .tg-col').length, who: [...document.querySelectorAll(W + ' .tg-who')].map((x) => x.textContent) }), W);
  ok(cols.n === 2 && cols.who.length === 2, `390 ${th}: Day side by side, two columns (${cols.who.join(', ')})`);
  ok(await noSideways(p, W + ' .tg'), `390 ${th}: the two columns fit the screen (no sideways scroll)`);
  for (const c of await contrast(p, W + ' .tg-who b, ' + W + ' .cal-sbs')) ok(c.r >= 4.5, `390 ${th}: readable "${c.text}" ${c.r.toFixed(2)}:1`);
  await p.screenshot({ path: `${SH}day-split-390-${th}.png` });
  ok(!errs.length, `390 ${th}: no JS errors ${errs.slice(0, 2).join(' | ')}`); await b.close();
  // ---- Today's board: the card keeps its old look (no quick field)
  ({ b, p, errs } = await srv({ page: 'app/index.html?widgets=calendar:L', viewport: { width: 390, height: 844 }, touch: true, wait: 5000 }));
  ok(!(await p.evaluate(() => [...document.querySelectorAll('.wgrid .widget[data-type="calendar"] .cal-qa')].some((e) => e.getClientRects().length))), `390 ${th}: Today's Calendar card has no quick field`);
  ok(!errs.length, `390 ${th} Today: no JS errors`); await b.close();
  // ---- laptop page, 1440
  ({ b, p, errs } = await srv({ page: 'app/index.html#calendar-week', viewport: { width: 1440, height: 900 }, wait: 5000 }));
  ok((await p.evaluate(() => [...document.querySelectorAll('h1')].filter((h) => h.getClientRects().length).length)) === 1, `1440 ${th}: one heading on #calendar-week`);
  await p.click('.cl [data-act="cal.p.split"]'); await p.waitForTimeout(1500);
  const wk = await p.evaluate(() => ({ n: document.querySelectorAll('.cl .tg-col').length, days: document.querySelectorAll('.cl .tg-head .tg-dh[data-act]').length, who: document.querySelectorAll('.cl .tg-who').length, clipped: [...document.querySelectorAll('.cl .tg-who b')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent) }));
  ok(wk.n === 14 && wk.days === 7 && wk.who === 14, `1440 ${th}: Week side by side: 7 days, 14 columns (${JSON.stringify(wk)})`); ok(!wk.clipped.length, `1440 ${th}: the You / partner labels fit`);
  ok(await noSideways(p, '.cl'), `1440 ${th}: no sideways scroll on the page`);
  for (const c of await contrast(p, '.cl .tg-split-week .tg-who b, .cl .cl-wkbar .cl-btn')) ok(c.r >= 4.5, `1440 ${th}: readable "${c.text}" ${c.r.toFixed(2)}:1`);
  await p.screenshot({ path: `${SH}week-split-1440-${th}.png` });
  await p.click('.cl [data-act="cal.p.tab|day"]'); await p.waitForTimeout(1500); ok((await p.locator('.cl .tg-col').count()) === 2, `1440 ${th}: the switch stays on for Day`);
  ok(!errs.length, `1440 ${th}: no JS errors ${errs.slice(0, 2).join(' | ')}`); await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
