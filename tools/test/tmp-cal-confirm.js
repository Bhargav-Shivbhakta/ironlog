// Calendar confirm 2026-12-22 (verifier probe). Real pointer clicks (locator.click) on the dev page and on the Hub. Made-up data only.
//   node tools/test/tmp-calc-confirm.js [part]   part: dev | wide | hub | all (default all). Screenshots to $CI_SHOTS.
const srv = require(process.cwd() + '/tools/test/srv.js'), fs = require('fs');
const SH = (process.env.CI_SHOTS || '/tmp/calc-shots') + '/'; fs.mkdirSync(SH, { recursive: true });
const W = '.widget[data-type="calendar"] ';
let fails = 0;
const ok = (c, what, more = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + what + (more ? ' | ' + String(more).replace(/\s+/g, ' ').slice(0, 400) : '')); };
const info = (what, more = '') => console.log('INFO ' + what + (more ? ' | ' + String(more).replace(/\s+/g, ' ').slice(0, 600) : ''));
const pause = (p, ms = 450) => p.waitForTimeout(ms);
const click = async (p, sel, o = {}) => { await p.locator(sel).first().click({ timeout: 5000, ...o }); await pause(p); };
const tryClick = async (p, sel) => { try { await click(p, sel); return true; } catch (e) { return false; } };
const has = async (p, sel) => (await p.locator(sel).count()) > 0;
const vis = async (p, sel) => { try { return await p.locator(sel).first().isVisible(); } catch { return false; } };
const text = (p, sel) => p.locator(sel).first().innerText({ timeout: 3000 }).catch(() => '');
const esc = async (p) => { await p.keyboard.press('Escape'); await pause(p, 600); };
const toast = async (p) => { await pause(p, 600); return text(p, '.toast'); };
const hard = (c) => c.filter((x) => !x.startsWith('ellipsis')), soft = (c) => c.filter((x) => x.startsWith('ellipsis'));
const ISO = /\d{4}-\d{2}-\d{2}/;
const more = async (p) => { await click(p, W + '[data-act^="cal.menu|more"]'); };
const menu = async (p, act) => { await more(p); await click(p, '.cmenu [data-act="' + act + '"]'); };
const shot = (p, n) => p.screenshot({ path: SH + n.replace(/[^a-z0-9]+/gi, '-') + '.png' });
// is an element really on screen inside the widget body (not cut off by it)?
const inBody = (p, sel) => p.evaluate(([W, sel]) => { const b = document.querySelector(W + '.widget-body') || document.querySelector(W), br = b.getBoundingClientRect(), e = document.querySelector(sel); if (!e || !e.getClientRects().length) return 'missing'; const r = e.getBoundingClientRect(); return r.top >= br.top - 1 && r.bottom <= br.bottom + 1 && r.bottom <= innerHeight ? 'in' : `out ${Math.round(r.top)}-${Math.round(r.bottom)} vs ${Math.round(br.top)}-${Math.round(br.bottom)}`; }, [W, sel]);
const clipped = (p) => p.evaluate((W) => { const out = []; for (const e of document.querySelectorAll(W + '*')) { if (!e.getClientRects().length || e.closest('[hidden]') || e.closest('.tg-scroll') || e.closest('.sr-only') || e.matches('.sr-only')) continue; const cs = getComputedStyle(e); if (e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && (cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis')) out.push((cs.textOverflow === 'ellipsis' ? 'ellipsis ' : 'CUT ') + e.textContent.trim().slice(0, 24) + ' ' + e.scrollWidth + '>' + e.clientWidth); } const g = document.querySelector(W + '.mgrid'), b = document.querySelector(W + '.widget-body'); if (g && b && g.getBoundingClientRect().width > b.getBoundingClientRect().width + 1) out.push('mgrid ' + Math.round(g.getBoundingClientRect().width) + '>' + Math.round(b.getBoundingClientRect().width)); for (const s of document.querySelectorAll(W + '.vseg')) if (s.scrollWidth > s.clientWidth + 1) out.push('vseg ' + s.scrollWidth + '>' + s.clientWidth); return out; }, W);

async function open(page, width, o = {}) {
  const r = await srv({ page, viewport: { width, height: o.h || (width > 700 ? 900 : 844) }, wait: o.wait || 2500, touch: !!o.touch });
  if (o.large) { await r.p.evaluate(() => document.documentElement.setAttribute('data-text-size', 'large')); await r.p.setViewportSize({ width: width - 1, height: o.h || (width > 700 ? 900 : 844) }); await pause(r.p, 700); }
  return r;
}
const eng = (p, f) => p.evaluate(f);

async function devPhone(large) {
  const tag = '390' + (large ? ' larger' : ''), r = await open('features/calendar/dev.html?widgets=calendar:L', 390, { large }), p = r.p;
  // #1 menu panel
  await more(p);
  const m = await p.evaluate(() => { const x = document.querySelector('.cmenu'), s = getComputedStyle(x), b = x.getBoundingClientRect(); return { bg: s.backgroundColor, radius: parseFloat(s.borderTopLeftRadius), shadow: s.boxShadow !== 'none', in: b.top >= 0 && b.bottom <= innerHeight + 1 && b.left >= 0 && b.right <= innerWidth, scroll: x.scrollHeight > x.clientHeight ? getComputedStyle(x).overflowY : 'fits', n: x.querySelectorAll('button').length }; });
  ok(m.bg !== 'rgba(0, 0, 0, 0)' && m.radius >= 8 && m.in, '#1 More menu is a styled panel on screen ' + tag, JSON.stringify(m)); await shot(p, 'menu ' + tag);
  // the last item is reachable by a real click
  ok(await vis(p, '.cmenu [data-act="cal.open|calendar"]') || (await p.locator('.cmenu [data-act="cal.open|calendar"]').scrollIntoViewIfNeeded().then(() => true).catch(() => false)), '#1 last menu item reachable ' + tag);
  await esc(p); ok(!(await vis(p, '.cmenu')), '#1 Escape closes the menu ' + tag);
  // #2 Month and Week: footer/body not cut, tap a day shows it
  for (const v of ['list', 'day', 'week', 'month']) {
    await click(p, W + `[data-act="cal.view|L|${v}"]`); const c = await clipped(p);
    const lastBtn = await p.evaluate((W) => { const b = document.querySelector(W + '.widget-body'), br = b.getBoundingClientRect(); const all = [...b.querySelectorAll('button,.wsub,h4')].filter((e) => e.getClientRects().length && !e.closest('[hidden]') && !e.closest('.tg-scroll') && !e.closest('.tg-week')); return all.filter((e) => e.getBoundingClientRect().bottom > br.bottom + 1).map((e) => (e.className || e.tagName) + ':' + e.textContent.trim().slice(0, 14)).slice(0, 4); }, W);
    ok(!lastBtn.length, `#2 ${v}: nothing cut at the bottom ` + tag, lastBtn.join(', ')); ok(!hard(c).length, `#5 ${v}: no cut text ` + tag, hard(c).join(', ')); if (soft(c).length) info(`#5 ${v}: ellipsis ` + tag, soft(c).join(', '));
    await shot(p, 'L ' + v + ' ' + tag);
  }
  await click(p, W + '[data-act="cal.view|L|month"]');
  const cells = p.locator(W + '[data-act^="cal.lday|"]'); const n = await cells.count(); const tgt = cells.nth(Math.min(n - 1, 17)); const date = (await tgt.getAttribute('data-act')).split('|')[1];
  await tgt.click(); await pause(p, 600);
  const body = await text(p, W + '.widget-body'), dl = await p.evaluate((W) => { const b = document.querySelector(W + '.widget-body'); const x = b.querySelector('.tg, .dl, .ev, .empty'); return x ? x.className : 'none'; }, W);
  ok(dl !== 'none', '#2 Month: tapping a day shows that day ' + tag, date + ' ' + dl + ' :: ' + body.slice(0, 120)); await shot(p, 'L month tapped ' + tag);
  // #6h Today button
  ok(await vis(p, W + '[data-act="cal.today"]'), '#6h L: Today button after picking another day ' + tag);
  await click(p, W + '[data-act="cal.today"]'); ok(!(await vis(p, W + '[data-act="cal.today"]')), '#6h L: Today goes back ' + tag);
  // #3 Week +n
  await click(p, W + '[data-act="cal.view|L|week"]');
  const wk = await p.evaluate(() => [...document.querySelectorAll('.wkd')].map((d) => { const rows = [...d.querySelectorAll('.ev')], m = d.querySelector('.wkd-more'); return { all: rows.length, hidden: rows.filter((x) => x.hidden || !x.getClientRects().length).length, more: m && !m.hidden && m.getClientRects().length ? m.textContent.trim() : '' }; }));
  ok(wk.length === 7 && wk.every((d) => !d.hidden || /\d/.test(d.more)), '#3 L Week: a day that hides rows says how many ' + tag, JSON.stringify(wk));
  const mb = p.locator(W + '.wkd-more:visible'); if (await mb.count()) { await mb.first().click(); await pause(p, 700); ok(await has(p, '.sheet') || /more/i.test(await text(p, W)), '#3 the +n opens the hidden rows ' + tag, (await text(p, '.sheet')).slice(0, 100)); await esc(p); }
  // #4 hour grid on L
  await menu(p, 'cal.grid'); ok((await p.locator(W + '.tg-week .tg-col, ' + W + '.tg-col').count()) >= 7, '#4 L Week as an hour grid draws 7 columns ' + tag); await shot(p, 'L week grid ' + tag);
  const c4 = await clipped(p); ok(!hard(c4).length, '#5 L hour grid: no cut text ' + tag, hard(c4).join(', ')); if (soft(c4).length) info('#5 L hour grid ellipsis ' + tag, soft(c4).join(', '));
  await menu(p, 'cal.grid'); ok(await has(p, W + '.wkl'), '#4 back to rows ' + tag);
  ok(!r.errs.length, 'no JS errors (dev phone ' + tag + ')', r.errs.join(' / ')); await r.b.close();
}

async function devControls() {
  const r = await open('features/calendar/dev.html?widgets=calendar:L', 390), p = r.p;
  // #6h Today in the List after moving a week
  await click(p, W + '[data-act="cal.wk|1"]'); ok(await vis(p, W + '[data-act="cal.today"]'), '#6h L list: Today button after next week'); await click(p, W + '[data-act="cal.today"]');
  // #6c/d/e/f the Add form
  await click(p, W + '[data-act="cal.add"]');
  for (const a of ['cal.f.set|alerts|5', 'cal.f.set|alerts|15', 'cal.f.set|color|#E0574E', 'cal.f.set|whose|partner']) ok(await has(p, `.sheet [data-act="${a}"]`), '#6 form offers ' + a);
  await p.locator('.sheet #f-title').fill('Swim lesson'); await click(p, '.sheet [data-act="cal.f.set|rep|weekly"]');
  ok(await vis(p, '.sheet #f-until'), '#6e an Ends field under Repeat');
  await click(p, '.sheet [data-act="cal.f.set|color|#E0574E"]'); await click(p, '.sheet [data-act="cal.f.set|alerts|15"]');
  await p.locator('.sheet #f-until').fill('1 February'); await shot(p, 'add form filled');
  const sheetTxt = await text(p, '.sheet'); ok(!ISO.test(sheetTxt), '#8 the Add form shows no ISO dates', (sheetTxt.match(ISO) || [''])[0]);
  await click(p, '.sheet [data-act="cal.f.save"]');
  const t1 = await toast(p); ok(/Swim lesson/.test(t1) && !ISO.test(t1), '#8 save toast in words', t1);
  const e1 = await eng(p, () => window.__calendar.engine.events().find((e) => e.title === 'Swim lesson'));
  ok(e1 && /^\d{4}-02-01$/.test(e1.repeat && e1.repeat.until) && e1.color === '#E0574E' && e1.alerts[0] === 15, '#6c/e/f saved with end "1 February", colour, 15 min', JSON.stringify(e1 && { r: e1.repeat, c: e1.color, a: e1.alerts }));
  ok((await p.evaluate(() => document.querySelectorAll('.widget [style*="--evc:#E0574E"]').length)) > 0, '#6c the colour shows on the card');
  // #6e change the end of an existing event
  await p.locator(W + '.ev', { hasText: 'Swim lesson' }).first().click().catch(() => {}); await pause(p, 700);
  if (await has(p, '.sheet [data-act^="cal.edit|"]')) { await click(p, '.sheet [data-act^="cal.edit|"]'); if (await has(p, '.sheet #f-until')) { await p.locator('.sheet #f-until').fill('8 February'); await click(p, '.sheet [data-act="cal.f.save"]'); await pause(p, 700); } }
  await esc(p);
  const e1b = await eng(p, () => (window.__calendar.engine.events().find((e) => e.title === 'Swim lesson') || {}).repeat);
  ok(e1b && /-02-08$/.test(e1b.until), '#6e an existing event’s end can be changed', JSON.stringify(e1b));
  // #6e plain words "until 1 February"
  await click(p, W + '[data-act="cal.add"]');
  if (await has(p, '.sheet #f-quick')) { await p.locator('.sheet #f-quick').fill('Yoga every Monday at 7pm until 1 February'); await pause(p, 900); const pv = await text(p, '.sheet'); ok(!/until 1 February/i.test((pv.match(/Yoga[^\n]*/) || [''])[0]) && !ISO.test(pv), '#6e/#8 plain words: "until 1 February" is read, preview in words', pv.slice(0, 260)); }
  await esc(p);
  // #6d an event on the partner's calendar alone
  await click(p, W + '[data-act="cal.add"]'); await p.locator('.sheet #f-title').fill('Sam errand'); await click(p, '.sheet [data-act="cal.f.set|whose|partner"]'); await click(p, '.sheet [data-act="cal.f.save"]'); await pause(p, 900);
  ok(await eng(p, () => window.__calendar.engine.partnerEvents().some((e) => e.title === 'Sam errand') && !window.__calendar.engine.events().some((e) => e.title === 'Sam errand')), '#6d an event on the partner’s calendar alone');
  // #6g Show all / Clear all
  await menu(p, 'cal.sheet|show');
  const sa = await has(p, '.sheet [data-act="cal.showall|0"]'); ok(sa, '#6g Show sheet has Clear all', (await text(p, '.sheet')).slice(0, 200));
  if (sa) { await click(p, '.sheet [data-act="cal.showall|0"]'); ok(await has(p, '.sheet [data-act="cal.showall|1"]'), '#6g then Show all is offered'); const off = await eng(p, () => Object.entries(window.__calendar.engine.settings().filters.show).filter(([k, v]) => v && k !== 'dim').map(([k]) => k)); ok(off.length <= 1, '#6g Clear all turns them off', off.join(',')); await click(p, '.sheet [data-act="cal.showall|1"]'); ok(await eng(p, () => ['event', 'task', 'chore', 'routine'].every((k) => window.__calendar.engine.settings().filters.show[k] === true)), '#6g Show all'); }
  await esc(p);
  // #6a/#6b birthdays sheet, kinds
  await menu(p, 'cal.sheet|yearly');
  let s = await text(p, '.sheet'); ok(/January|February|March|April|May|June|July|August|September|October|November/.test(s), '#6a yearly sheet lists days by month, far ones too', s.slice(0, 200));
  await click(p, '.sheet [data-act="cal.add|reminder"]'); await p.locator('.sheet #f-title').fill('Kim'); await click(p, '.sheet [data-act="cal.f.set|month|3"]'); await p.locator('.sheet #f-rday').fill('14'); await click(p, '.sheet [data-act="cal.f.save"]');
  const t2 = await toast(p); ok(/Kim/.test(t2) && !ISO.test(t2) && !/14\/3/.test(t2), '#8 yearly day toast in words', t2);
  await menu(p, 'cal.sheet|yearly'); s = await text(p, '.sheet'); ok(/Kim/.test(s), '#6a Kim (14 March) is listed');
  if (await has(p, '.sheet #kind-in')) { await p.locator('.sheet #kind-in').fill('Memorial'); await click(p, '.sheet form[data-form="cal.kind.add"] button'); ok(/Memorial/.test(await text(p, '.sheet')), '#6b a kind is added');
    const k = await eng(p, () => (window.__calendar.engine.categories().find((c) => c.name === 'Memorial') || {}).id);
    if (await tryClick(p, `.sheet [data-act="cal.kind.ask|${k}"]`)) { await tryClick(p, `.sheet [data-act="cal.kind.del|${k}"]`); } ok(!/Memorial/.test(await text(p, '.sheet')), '#6b a kind is deleted after a confirm'); } else ok(false, '#6b kind field present');
  await shot(p, 'yearly'); await esc(p);
  // #7 chores show; #6i task Open in To-Do with the id
  await click(p, W + '[data-act="cal.view|L|week"]');
  const nChore = await p.locator(W + '[data-act^="cal.item|chore"]').count(); ok(nChore > 0, '#7 sample chores show as rows', 'rows ' + nChore);
  const ch = p.locator(W + '[data-act^="cal.item|chore"]:visible'); if (await ch.count()) { await ch.first().click(); await pause(p, 700); ok(await has(p, '.sheet [data-act^="cal.app|chores"]'), '#7 a chore sheet has Open in Chores', (await text(p, '.sheet')).slice(0, 120)); await shot(p, 'chore sheet'); await esc(p); }
  const tk = p.locator(W + '[data-act^="cal.item|task"]:visible'); if (await tk.count()) { await tk.first().click(); await pause(p, 700); const a = await p.locator('.sheet [data-act^="cal.app|todo|"]').first().getAttribute('data-act').catch(() => null); ok(!!a && a.split('|')[2], '#6i a task sheet has Open in To-Do with its id', a + ' :: ' + (await text(p, '.sheet')).slice(0, 120)); await shot(p, 'task sheet'); await esc(p); } else ok(false, '#6i a task row is visible in Week');
  // #8 words: settings hint lines, holidays line, insights
  await menu(p, 'cal.sheet|settings'); await pause(p, 600);
  const hints = await p.evaluate(() => [...document.querySelectorAll('.sheet .row-sub, .sheet .f-help, .sheet .wsub, .sheet .tog-sub, .sheet small')].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim()).filter(Boolean));
  info('#8 Settings lines under options (' + hints.length + ')', hints.join(' / ')); await shot(p, 'settings'); await esc(p);
  await menu(p, 'cal.sheet|calendars'); const cl = await text(p, '.sheet'); ok(!/free holiday data|festival|religious/i.test(cl), '#8 holidays line is plain', cl.slice(0, 160)); await esc(p);
  await menu(p, 'cal.sheet|insights'); await pause(p, 900); const ins = await text(p, '.sheet'); ok(!ISO.test(ins), '#8 insights in words', ins.slice(0, 300)); await esc(p);
  // #8 drag toast in words (L week grid drag is on W; check move by sheet: Tomorrow)
  const ev = p.locator(W + '[data-act^="cal.item|"]:visible', { hasText: 'Swim lesson' }); await click(p, W + '[data-act="cal.view|L|list"]');
  const evr = p.locator(W + '.ev:visible', { hasText: 'Swim lesson' }).first(); await evr.click(); await pause(p, 700);
  if (await tryClick(p, '.sheet [data-act^="cal.move|"]')) { const t3 = await toast(p); ok(!ISO.test(t3), '#8 move toast in words', t3); if (/Undo/.test(t3)) { await click(p, '.toast button'); ok(true, 'A8 Undo button on move toast'); } } else info('no Move button on the first row sheet', (await text(p, '.sheet')).slice(0, 160));
  await esc(p);
  // A8: double tap on Add does not make two
  await click(p, W + '[data-act="cal.add"]'); await p.locator('.sheet #f-title').fill('Double tap'); await p.locator('.sheet [data-act="cal.f.save"]').dblclick(); await pause(p, 1200);
  const dd = await eng(p, () => window.__calendar.engine.events().filter((e) => e.title === 'Double tap').length); ok(dd === 1, 'A8 a double tap on Add saves one event', 'count ' + dd);
  // A8: delete + Undo
  await p.locator(W + '.ev:visible', { hasText: 'Double tap' }).first().click().catch(() => {}); await pause(p, 600);
  if (await tryClick(p, '.sheet [data-act^="cal.del"]')) { await tryClick(p, '.sheet [data-act^="cal.del"]'); const t4 = await toast(p); ok(/Undo/i.test(t4), 'A8 delete toast has Undo', t4); await tryClick(p, '.toast [data-act], .toast button'); await pause(p, 800); ok(await eng(p, () => window.__calendar.engine.events().some((e) => e.title === 'Double tap')), 'A8 Undo brings the event back'); } else info('delete', (await text(p, '.sheet')).slice(0, 200));
  await esc(p);
  // A6 keyboard: Tab to Add, Enter opens the sheet, Escape closes and focus returns
  await p.locator(W + '[data-act="cal.add"]').focus(); await p.keyboard.press('Enter'); await pause(p, 700); const opened = await vis(p, '.sheet'); await p.keyboard.press('Escape'); await pause(p, 600);
  const back = await p.evaluate(() => (document.activeElement && document.activeElement.getAttribute('data-act')) || document.activeElement.tagName);
  ok(opened && !(await vis(p, '.sheet')), 'A6 Enter opens Add and Escape closes it', 'focus back on ' + back);
  // A6 unlabeled controls in widget and the Add sheet
  await click(p, W + '[data-act="cal.add"]');
  const unl = await p.evaluate(() => [...document.querySelectorAll('.widget[data-type="calendar"] button, .widget[data-type="calendar"] input, .sheet button, .sheet input, .sheet textarea')].filter((e) => e.getClientRects().length).filter((e) => { const n = (e.getAttribute('aria-label') || e.textContent || '').trim() || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.getAttribute('aria-labelledby') || e.getAttribute('title') || e.placeholder; return !n; }).map((e) => e.outerHTML.slice(0, 90)));
  ok(!unl.length, 'A6 every visible control has a name (widget + Add sheet)', unl.join(' | ')); await esc(p);
  // A6 tab order: walk 40 tabs in the widget, all visible and in reading order
  await p.locator(W + '.widget-head button, ' + W + 'button').first().focus(); const order = [];
  for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); order.push(await p.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.left), e.getClientRects().length > 0, (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 12)]; })); }
  const invisible = order.filter((o) => !o[2]); ok(!invisible.length, 'A6 Tab never lands on a hidden control', JSON.stringify(invisible.slice(0, 4))); info('A6 tab order (top,left,label)', order.slice(0, 16).map((o) => o[0] + ',' + o[1] + ' ' + o[3]).join(' > '));
  ok(!r.errs.length, 'no JS errors (dev controls)', r.errs.join(' / ')); await r.b.close();
}

async function devWide() {
  for (const [size, width, large] of [['W', 820, true], ['W', 1440, false], ['W', 1440, true], ['T', 820, false], ['T', 1440, true], ['L', 1440, false]]) {
    const tag = size + ' ' + width + (large ? ' larger' : ''), r = await open('features/calendar/dev.html?widgets=calendar:' + size, width, { large }), p = r.p;
    const c = await clipped(p); ok(!hard(c).length, '#5 no cut text ' + tag, hard(c).join(', ')); if (soft(c).length) info('#5 ellipsis ' + tag, soft(c).join(', ')); await shot(p, 'dev ' + tag);
    if (size === 'W') { await click(p, W + '[data-act="cal.wk|1"]'); ok(await vis(p, W + '[data-act="cal.today"]'), '#6h Wide: Today button after next week ' + tag); await click(p, W + '[data-act="cal.today"]'); ok(!(await vis(p, W + '[data-act="cal.today"]')), '#6h Wide: Today goes back ' + tag); }
    if (size === 'W' && width === 1440 && !large) { await more(p); const m = await p.evaluate(() => { const x = document.querySelector('.cmenu'), s = getComputedStyle(x), b = x.getBoundingClientRect(); return { bg: s.backgroundColor, radius: parseFloat(s.borderTopLeftRadius), in: b.bottom <= innerHeight + 1 && b.right <= innerWidth }; }); ok(m.bg !== 'rgba(0, 0, 0, 0)' && m.in, '#1 More menu styled on Wide 1440', JSON.stringify(m)); await shot(p, 'W menu 1440'); await esc(p); }
    ok(!r.errs.length, 'no JS errors ' + tag, r.errs.join(' / ')); await r.b.close();
  }
}

// The real Hub: Calendar page at 390 and 1440 (A3, A4, A9 view-only, A6 keyboard, A10 long tasks at 4x CPU)
async function hub(width) {
  const tag = 'hub ' + width, r = await open('app/index.html', width, { wait: 4500, touch: width < 701 }), p = r.p;
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.evaluate(() => { window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: false }); } catch (e) {} window.__ev = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__ev.push([e.name, Math.round(e.duration)]))).observe({ type: 'event', durationThreshold: 16 }); } catch (e) {} });
  // open Calendar the way a person does: the nav item (laptop) or the widget header (phone)
  const t0 = Date.now();
  const opener = width > 700 ? '.rail [data-act="open|calendar"], nav [data-act="open|calendar"], [data-act="open|calendar"]' : W + '.widget-head, [data-act="open|calendar"]';
  await p.locator(opener).first().click(); await p.waitForSelector(W, { timeout: 8000 }); await pause(p, 1500);
  const pg = await p.evaluate((W) => { const w = document.querySelector('.page ' + W) || [...document.querySelectorAll(W)].pop(), b = w.getBoundingClientRect(), main = (w.closest('main') || document.body).getBoundingClientRect(); return { hash: location.hash, title: document.title, size: w.getAttribute('data-size'), w: Math.round(b.width), h: Math.round(b.height), main: Math.round(main.width), vw: innerWidth, vh: innerHeight }; }, W);
  info('A3 Calendar page ' + tag, JSON.stringify(pg) + ' opened in ' + (Date.now() - t0) + ' ms (4x CPU)'); await shot(p, tag + ' calendar page');
  ok(pg.hash === '#calendar', 'A4 deep link #calendar ' + tag, pg.hash);
  if (width > 700) ok(pg.w >= pg.main * 0.9 && pg.size !== 'L', 'A3 laptop page is full width, not a phone widget ' + tag, JSON.stringify(pg));
  // nav colour (A4)
  const nav = await p.evaluate(() => { const a = document.querySelector('[aria-current="page"], .is-active, .active'); const cs = a ? getComputedStyle(a) : null; return { el: a ? a.textContent.trim().slice(0, 20) : '-', bg: cs && cs.backgroundColor, color: cs && cs.color, app: document.documentElement.getAttribute('data-app') || document.body.getAttribute('data-app') }; });
  info('A4 nav state ' + tag, JSON.stringify(nav));
  // views offered on this page
  const views = await p.evaluate((W) => [...document.querySelectorAll(W + '[data-act^="cal.view|"], ' + W + '[data-act^="cal.browse"], ' + W + '[data-act^="cal.menu"]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-act')), W);
  info('A3 views and menus on the page ' + tag, views.join(', '));
  // A9 view-only partner (Hub default levelOf view): partner rows offer no edit/delete/move, and Add offers no "Whose calendar"
  const prt = await p.evaluate((W) => [...document.querySelectorAll(W + '[data-act^="cal.item|"]')].filter((e) => /Sam/.test(e.textContent)).map((e) => e.getAttribute('data-act') + ' ' + e.textContent.trim().slice(0, 30)).slice(0, 5), W);
  info('A9 rows that mention the partner ' + tag, prt.join(' / '));
  const pev = await p.evaluate(() => { const E = window.__hub && window.__hub.engines; return null; });
  await click(p, W + '[data-act="cal.add"]').catch(() => {}); await pause(p, 600);
  const addTxt = await text(p, '.sheet'); ok(!/Whose calendar/.test(addTxt), 'A9 view-only: Add offers no "Whose calendar" ' + tag, (addTxt.match(/Whose calendar[^\n]*\n[^\n]*/) || [''])[0]);
  await shot(p, tag + ' add'); await esc(p);
  // keyboard (A6): Escape closed the sheet; back
  ok(!(await vis(p, '.sheet')), 'A6 Escape closes the Add sheet ' + tag);
  // A10 taps: view switch / sheet at 4x CPU
  await p.evaluate(() => { window.__lt = []; window.__ev = []; });
  if (width < 701) { for (const v of ['day', 'week', 'month', 'list']) await tryClick(p, W + `[data-act="cal.view|L|${v}"]`); }
  else { await tryClick(p, W + '[data-act="cal.wk|1"]'); await tryClick(p, W + '[data-act="cal.wk|-1"]'); }
  await tryClick(p, W + '[data-act^="cal.menu|more"]'); await esc(p);
  const it = p.locator(W + '[data-act^="cal.item|"]:visible').first(); await it.click().catch(() => {}); await pause(p, 900); await esc(p);
  await p.mouse.wheel(0, 600); await pause(p, 500); await p.mouse.wheel(0, -600); await pause(p, 500);
  const perf = await p.evaluate(() => ({ lt: window.__lt.slice(), ev: window.__ev.slice() }));
  const worst = Math.max(0, ...perf.lt.map((x) => x[1])), evw = Math.max(0, ...perf.ev.map((x) => x[1]));
  ok(worst <= 50, 'A10 no task over 50 ms on taps and scroll at 4x CPU ' + tag, 'long tasks ' + JSON.stringify(perf.lt));
  ok(evw <= 100, 'A10 tap feedback <= 100 ms at 4x CPU ' + tag, 'worst event ' + evw + ' ' + JSON.stringify(perf.ev.slice(0, 8)));
  // the item sheet of a partner's event (view-only)
  const pr = p.locator(W + '[data-act^="cal.item|"]:visible', { hasText: /Sam/ }); if (await pr.count()) { await pr.first().click(); await pause(p, 700); const s = await text(p, '.sheet'); info('A9 partner-row sheet ' + tag, s.slice(0, 200)); await esc(p); }
  // Back: browser back returns to Today; reload of #calendar opens Calendar
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await p.goBack(); await pause(p, 1500); const hb = await p.evaluate(() => location.hash); ok(hb !== '#calendar', 'A4 browser Back leaves Calendar ' + tag, 'hash ' + hb);
  await p.goForward(); await pause(p, 1500);
  await p.reload(); await pause(p, 4500); ok((await p.evaluate(() => location.hash)) === '#calendar' && await has(p, W), 'A4 reload of #calendar opens Calendar ' + tag);
  if (await has(p, '[data-act="nav|today"], [data-act="open|today"], a[href="#today"]')) info('A4 Back to Today control present');
  await tryClick(p, 'button:has-text("Back to Today"), [data-act="open|today"], [data-act="nav|today"]'); await pause(p, 1200); info('A4 after Back to Today', await p.evaluate(() => location.hash || '(none)'));
  ok(!r.errs.length, 'no JS errors ' + tag, r.errs.join(' / ')); await r.b.close();
}

async function reducedMotion() {
  const { chromium } = require('playwright');
  const r = await open('features/calendar/dev.html?widgets=calendar:L', 390); const p = r.p; await p.emulateMedia({ reducedMotion: 'reduce' }); await pause(p);
  await click(p, W + '[data-act="cal.add"]'); await pause(p, 300);
  const an = await p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('.sheet, .sheet *, .widget *')) { const cs = getComputedStyle(e); const d = (parseFloat(cs.transitionDuration) || 0) + (parseFloat(cs.animationDuration) || 0); if (d > 0.05) out.push((e.className || e.tagName) + ' ' + cs.transitionDuration + '/' + cs.animationDuration); } return out.slice(0, 6); });
  ok(!an.length, 'A6 reduced motion: no transitions or animations over 50 ms', an.join(' | ')); await r.b.close();
}

(async () => {
  const part = process.argv[2] || 'all';
  const steps = { dev: [() => devPhone(false), () => devPhone(true), devControls, reducedMotion], wide: [devWide], hub: [() => hub(390), () => hub(1440)] };
  for (const step of part === 'all' ? [...steps.dev, ...steps.wide, ...steps.hub] : steps[part]) { try { await step(); } catch (e) { fails++; console.log('FAIL crashed | ' + e.message.split('\n').slice(0, 3).join(' ')); } }
  console.log(fails ? fails + ' FAIL' : 'ALL PASS');
})();
