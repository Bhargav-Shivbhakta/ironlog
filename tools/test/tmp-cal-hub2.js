// Second pass: Hub Calendar page at 390 (opened from Today by a real tap on the widget title) and 1440 (rail), each tap timed at 4x CPU;
// view-only partner on the dev page (the engine's permission answers forced to "view", as the Hub's levelOf default gives).
const srv = require(process.cwd() + '/tools/test/srv.js'), fs = require('fs');
const SH = (process.env.CI_SHOTS || '/tmp/calc-shots') + '/'; fs.mkdirSync(SH, { recursive: true });
const W = '.widget[data-type="calendar"] ';
let fails = 0; const ok = (c, w, m = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + w + (m ? ' | ' + String(m).replace(/\s+/g, ' ').slice(0, 500) : '')); };
const info = (w, m = '') => console.log('INFO ' + w + (m ? ' | ' + String(m).replace(/\s+/g, ' ').slice(0, 700) : ''));
const pause = (p, ms = 500) => p.waitForTimeout(ms);
const OBS = () => { window.__lt = []; window.__ev = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask' }); new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__ev.push([e.name, Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'event', durationThreshold: 16 }); };
async function timed(p, name, fn) { await p.evaluate(() => { window.__lt = []; window.__ev = []; }); await fn(); await pause(p, 1200); const r = await p.evaluate(() => ({ lt: window.__lt.slice(), ev: window.__ev.filter((e) => /pointer(down|up)|click|keydown/.test(e[0])).map((e) => e[2]) })); const lt = Math.max(0, ...r.lt.map((x) => x[1])), ev = Math.max(0, ...r.ev); console.log(`TAP ${name}: longest task ${lt} ms, input-to-paint ${ev} ms`); return [lt, ev]; }
async function hub(width) {
  const tag = 'hub ' + width, r = await srv({ page: 'app/index.html', viewport: { width, height: width > 700 ? 900 : 844 }, touch: width < 701, wait: 5000 }), p = r.p;
  const cdp = await p.context().newCDPSession(p); await p.evaluate(OBS); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const res = [];
  if (width < 701) {
    const head = p.locator(W + '.widget-head:visible'); info('visible calendar widget heads on Today ' + tag, String(await head.count()));
    if (await head.count()) res.push(await timed(p, 'open Calendar from its Today widget', () => head.first().click()));
    else { const any = p.locator('[data-act="open|calendar"]:visible'); info('visible open|calendar ' + tag, String(await any.count())); if (await any.count()) res.push(await timed(p, 'open Calendar (Apps)', () => any.first().click())); else { await p.evaluate(() => { location.hash = '#calendar'; }); await pause(p, 3000); } }
  } else res.push(await timed(p, 'open Calendar from the rail', () => p.locator('[data-act="open|calendar"]:visible').first().click()));
  await pause(p, 2500); info('hash ' + tag, await p.evaluate(() => location.hash));
  await p.screenshot({ path: SH + 'hub2-' + width + '.png' });
  const tap = async (name, sel) => { const l = p.locator(sel).first(); if (!(await l.count())) { info('missing ' + name); return; } res.push(await timed(p, name, () => l.click())); };
  if (width < 701) { for (const v of ['day', 'week', 'month', 'list']) await tap('view ' + v, W + `[data-act="cal.view|L|${v}"]`); await tap('Add', W + '[data-act="cal.add"]'); await p.keyboard.press('Escape'); await pause(p); }
  else {
    await p.screenshot({ path: SH + 'hub-lap-empty.png' });
    await tap('Add', '.cl [data-act="cal.add"]'); await pause(p, 800); await p.fill('#f-title', 'Dentist'); await tap('save the new event', '.wsheet [data-act="cal.f.save"]'); await pause(p, 1500);
    await p.screenshot({ path: SH + 'hub-lap-month.png' });
    await tap('next month', '.cl [data-act="cal.mo|1"]'); await tap('previous month', '.cl [data-act="cal.mo|-1"]');
    for (const v of ['week', 'day', 'list', 'month']) { await tap('view ' + v, `.cl [data-act="cal.p.tab|${v}"]`); await pause(p, 600); await p.screenshot({ path: SH + 'hub-lap-tab-' + v + '.png' }); }
    await tap('open an item', '.cl .evc'); await p.screenshot({ path: SH + 'hub-lap-pop.png' }); await p.keyboard.press('Escape'); await pause(p);
    await tap('Show', '.cl [data-act="cal.p.show"]'); await p.keyboard.press('Escape'); await pause(p);
    await tap('More menu', '.cl [data-act^="cal.menu|more"]'); await p.keyboard.press('Escape'); await pause(p);
  }
  if (width < 701) { await tap('More menu', W + '[data-act^="cal.menu|more"]'); await p.keyboard.press('Escape'); await pause(p);
  await tap('open an item', W + '[data-act^="cal.item|"]:visible'); await p.keyboard.press('Escape'); await pause(p); }
  res.push(await timed(p, 'scroll', async () => { await p.mouse.wheel(0, 500); await pause(p, 300); await p.mouse.wheel(0, -500); }));
  const lt = Math.max(...res.map((x) => x[0])), ev = Math.max(...res.map((x) => x[1]));
  ok(lt <= 50, 'A10 no task over 50 ms on open, taps and scroll (4x CPU) ' + tag, 'worst ' + lt + ' ms'); ok(ev <= 100, 'A10 tap feedback <= 100 ms (4x CPU) ' + tag, 'worst ' + ev + ' ms');
  // on the laptop page: what can be done without leaving the page
  const acts = await p.evaluate((W) => [...new Set([...document.querySelectorAll((innerWidth > 700 ? '.cl ' : W) + '[data-act]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-act').split('|').slice(0, 2).join('|')))], W);
  info('controls on the Calendar page ' + tag, acts.join(', '));
  ok(acts.includes('cal.add'), 'A3 the Calendar page itself has Add ' + tag); ok(acts.some((a) => a.startsWith('cal.view') || a.startsWith('cal.p.tab')), 'A3 the Calendar page offers Day / Week / Month / List ' + tag);
  ok(!r.errs.length, 'no JS errors ' + tag, r.errs.join(' / ')); await r.b.close();
}
async function viewOnly() {
  const r = await srv({ page: 'features/calendar/dev.html?widgets=calendar:W', viewport: { width: 1440, height: 900 }, wait: 2500 }), p = r.p;
  await p.evaluate(() => { const E = window.__calendar.engine, me = 'alex'; E.canEditPartner = () => false; E.mayChange = (e) => !e || !e.owner || e.owner === me; });
  await p.locator(W + '[data-act="cal.wk|1"]').click(); await pause(p); await p.locator(W + '[data-act="cal.wk|-1"]').click(); await pause(p, 800);   // redraw with the view-only answers
  const row = p.locator(W + '[data-act^="cal.item|"]', { hasText: 'Pottery' }).first();
  ok(!(await row.getAttribute('data-drag')), 'A9 view-only: the partner’s event cannot be dragged');
  await row.click(); await pause(p, 800); const acts = await p.evaluate(() => [...document.querySelectorAll('.sheet [data-act]')].map((e) => e.getAttribute('data-act').split('|')[0]));
  info('partner event sheet actions', acts.join(', ')); ok(!acts.some((a) => /cal\.(edit|del|move|sheet)$/.test(a) && a !== 'cal.sheet') && !acts.includes('cal.edit') && !acts.includes('cal.del') && !acts.includes('cal.move'), 'A9 view-only: no Edit, Delete or Move on the partner’s event', acts.join(', '));
  await p.screenshot({ path: SH + 'viewonly-sheet.png' }); await p.keyboard.press('Escape'); await pause(p);
  await p.locator(W + '[data-act^="cal.menu|more"]').click(); await pause(p); await p.locator('.cmenu [data-act="cal.sheet|show"]').click(); await pause(p, 700); await p.keyboard.press('Escape'); await pause(p);
  // Add on the Wide dev widget is in the More menu? fall back to the N key
  await p.keyboard.press('n'); await pause(p, 800); const add = await p.locator('.sheet').innerText().catch(() => '');
  ok(add && !/Whose calendar/.test(add), 'A9 view-only: Add offers no "Whose calendar"', add.slice(0, 80));
  ok(!r.errs.length, 'no JS errors (view-only)', r.errs.join(' / ')); await r.b.close();
}
(async () => { for (const s of [() => hub(390), () => hub(1440), viewOnly]) { try { await s(); } catch (e) { fails++; console.log('FAIL crashed | ' + e.message.split('\n').slice(0, 3).join(' ')); } } console.log(fails ? fails + ' FAIL' : 'ALL PASS'); })();
