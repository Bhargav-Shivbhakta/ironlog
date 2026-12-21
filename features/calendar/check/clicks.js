// Real clicks on the dev page for the controls that live behind a view, a menu or a sheet (ui-check only sees the first view).
//   node features/calendar/check/clicks.js      (run from the repo root; on GitHub: node tools/ci/submit.js --cmd "...")
// Prints PASS / FAIL lines and ends with exit 1 on any FAIL. Screenshots go to $CI_SHOTS. Sample data only.
const srv = require(process.cwd() + '/tools/test/srv.js'), fs = require('fs');
const SH = (process.env.CI_SHOTS || '/tmp/calendar-shots') + '/'; fs.mkdirSync(SH, { recursive: true });
const W = '.widget[data-type="calendar"] ';
let fails = 0;
const ok = (c, what, more = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + what + (more ? ' | ' + String(more).replace(/\s+/g, ' ').slice(0, 300) : '')); };

async function open(size, width, large) {
  const r = await srv({ page: 'features/calendar/dev.html?widgets=calendar:' + size, viewport: { width, height: 900 }, wait: 2200 });
  if (large) { await r.p.evaluate(() => document.documentElement.setAttribute('data-text-size', 'large')); await r.p.setViewportSize({ width: width - 1, height: 900 }); await r.p.waitForTimeout(600); }
  return r;
}
const pause = (p, ms = 450) => p.waitForTimeout(ms);
const click = async (p, sel) => { await p.locator(sel).first().click({ timeout: 4000 }); await pause(p); };
const has = async (p, sel) => (await p.locator(sel).count()) > 0;
const text = (p, sel) => p.locator(sel).first().innerText({ timeout: 3000 }).catch(() => '');
const closeSheet = async (p) => { await p.keyboard.press('Escape'); await pause(p, 600); };
const menu = async (p, act) => { await click(p, W + '[data-act^="cal.menu|more"]'); await click(p, '.cmenu [data-act="' + act + '"]'); };
// nothing in the widget body sticks out of it, is cut by its own box, or is too small to press
const layout = (p) => p.evaluate((W) => {
  const b = document.querySelector(W + '.widget-body'), br = b.getBoundingClientRect();
  const shown = [...b.querySelectorAll('button,h4,.wsub,.wd')].filter((e) => e.getClientRects().length && !e.closest('.tg-scroll') && !e.closest('.tg-week') && !e.closest('[hidden]'));
  const out = shown.filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > br.bottom + 1 || r.right > br.right + 13; }).map((e) => e.className || e.tagName);
  const cut = shown.filter((e) => e.matches('.vseg button,.wc-tm,.mgrid') && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.slice(0, 20) + ' ' + e.scrollWidth + '>' + e.clientWidth);
  const g = b.querySelector('.mgrid'); if (g && g.getBoundingClientRect().width > br.width + 1) cut.push('month grid ' + Math.round(g.getBoundingClientRect().width) + '>' + Math.round(br.width));
  const small = shown.filter((e) => e.tagName === 'BUTTON' && !e.matches('.weekstrip button,.mgrid button,.tg-b,.tg-a,.tg-dh') && (e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 39)).map((e) => e.className);
  const h = document.querySelector(W + '.widget-head'); if (h) for (const e of [h, ...h.querySelectorAll('*')]) if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1) cut.push('head ' + e.textContent.slice(0, 20));
  const over = [...b.querySelectorAll('.wkl')].filter((e) => e.scrollHeight > e.clientHeight + 0.5).map((e) => 'week ' + e.scrollHeight + '>' + e.clientHeight);
  cut.push(...over);
  return { out: out.slice(0, 5), cut: cut.slice(0, 5), small: small.slice(0, 5) };
}, W);
const fits = async (p, name) => { const l = await layout(p); ok(!l.out.length && !l.cut.length && !l.small.length, 'fits: ' + name, JSON.stringify(l)); await p.screenshot({ path: SH + name.replace(/[^a-z0-9]+/gi, '-') + '.png' }); };
const state = (p, f) => p.evaluate(f);
const toast = async (p) => { await pause(p, 500); return text(p, '.toast'); };
const ISO = /\d{4}-\d{2}-\d{2}/;

async function phone(large) {
  const tag = '390' + (large ? ' larger' : ''), r = await open('L', 390, large), p = r.p;
  for (const v of ['list', 'day', 'week', 'month']) { await click(p, W + `[data-act="cal.view|L|${v}"]`); await fits(p, 'L ' + v + ' ' + tag); }
  // Month: every cell is a day, tapping it shows that day
  await click(p, W + '[data-act="cal.lday|2026-12-18"]');
  ok(await has(p, W + '.tg') && /Movie night/.test(await text(p, W + '.widget-body')), 'L month: tapping 18 shows that day ' + tag);
  ok(await has(p, W + '.vrow [data-act="cal.today"]'), 'L: Today button when another day is shown ' + tag); await fits(p, 'L other day ' + tag);
  await click(p, W + '.vrow [data-act="cal.today"]'); ok(!(await has(p, W + '[data-act="cal.today"]')), 'L: Today goes back ' + tag);
  // Week: seven days in sight, the hidden things counted
  await click(p, W + '[data-act="cal.view|L|week"]');
  const wk = await state(p, () => [...document.querySelectorAll('.wkd')].map((d) => { const rows = [...d.querySelectorAll('.ev')], m = d.querySelector('.wkd-more'); return { all: rows.length, hidden: rows.filter((x) => x.hidden).length, more: m && !m.hidden ? m.textContent : '' }; }));
  ok(wk.length === 7 && wk.every((d) => d.more === (d.hidden ? '+' + d.hidden : '')), 'L week: 7 days, each says +n for what it hides ' + tag, JSON.stringify(wk));
  if (!large) {
    await menu(p, 'cal.grid'); ok((await p.locator(W + '.tg-week .tg-col').count()) === 7, 'L week as an hour grid ' + tag); await fits(p, 'L week grid ' + tag);
    await menu(p, 'cal.grid'); ok(await has(p, W + '.wkl'), 'L week back to rows');
  }
  ok(!r.errs.length, 'no JS errors ' + tag, r.errs.join(' / ')); await r.b.close();
}

async function controls() {
  const r = await open('L', 390), p = r.p;
  // the More menu has a panel
  await click(p, W + '[data-act^="cal.menu|more"]');
  const m = await state(p, () => { const x = document.querySelector('.cmenu'), s = getComputedStyle(x), b = x.getBoundingClientRect(); return { bg: s.backgroundColor, radius: parseFloat(s.borderTopLeftRadius), in: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth, low: [...x.querySelectorAll('button')].filter((q) => q.getBoundingClientRect().height < 43.5).length, n: x.querySelectorAll('button').length }; });
  ok(m.bg !== 'rgba(0, 0, 0, 0)' && m.radius >= 12 && m.in && !m.low && m.n >= 19, 'More menu is a styled panel inside the screen', JSON.stringify(m)); await p.screenshot({ path: SH + 'menu.png' });
  await p.keyboard.press('Escape'); await pause(p);
  // Today in the List after moving a week
  await click(p, W + '[data-act="cal.wk|1"]'); ok(await has(p, W + '[data-act="cal.today"]'), 'L list: Today button after next week'); await click(p, W + '[data-act="cal.today"]');
  // add: colour, whose calendar, ends, 5 and 15 minutes
  await click(p, W + '[data-act="cal.add"]');
  for (const a of ['cal.f.set|alerts|5', 'cal.f.set|alerts|15', 'cal.f.set|color|#E0574E', 'cal.f.set|whose|partner']) ok(await has(p, `.sheet [data-act="${a}"]`), 'form offers ' + a);
  await p.fill('.sheet #f-title', 'Swim lesson'); await click(p, '.sheet [data-act="cal.f.set|rep|weekly"]'); await click(p, '.sheet [data-act="cal.f.set|color|#E0574E"]'); await click(p, '.sheet [data-act="cal.f.set|alerts|15"]');
  await p.fill('.sheet #f-until', '1 December'); await p.fill('.sheet #f-until', '1 Dec 2026'); await click(p, '.sheet [data-act="cal.f.save"]');
  ok(/before the first date/.test(await text(p, '.sheet')), 'ends before the first day is refused');
  await p.fill('.sheet #f-until', '24 December'); await click(p, '.sheet [data-act="cal.f.save"]');
  const t1 = await toast(p); ok(/Swim lesson/.test(t1) && !ISO.test(t1), 'toast says the day in words', t1);
  const e1 = await state(p, () => window.__calendar.engine.events().find((e) => e.title === 'Swim lesson'));
  ok(e1 && e1.repeat.until === '2026-12-24' && e1.color === '#E0574E' && e1.alerts[0] === 15, 'saved with end day, colour and 15 min', JSON.stringify(e1 && { r: e1.repeat, c: e1.color, a: e1.alerts }));
  ok((await state(p, () => [...document.querySelectorAll('.widget [style*="--evc:#E0574E"]')].length)) > 0, 'the colour shows on the card');
  await click(p, W + '[data-act="cal.add"]'); await p.fill('.sheet #f-title', 'Sam errand'); await click(p, '.sheet [data-act="cal.f.set|whose|partner"]'); await click(p, '.sheet [data-act="cal.f.save"]'); await pause(p, 800);
  ok(await state(p, () => window.__calendar.engine.partnerEvents().some((e) => e.title === 'Sam errand') && !window.__calendar.engine.events().some((e) => e.title === 'Sam errand')), 'an event on the partner’s calendar alone');
  // Show: all and none
  await menu(p, 'cal.sheet|show'); await click(p, '.sheet [data-act="cal.showall|0"]');
  ok((await state(p, () => Object.values(window.__calendar.engine.settings().filters.show).filter(Boolean).length)) <= 2, 'Clear all'); await click(p, '.sheet [data-act="cal.showall|1"]');
  ok(await state(p, () => ['event', 'task', 'chore', 'routine', 'sub'].every((k) => window.__calendar.engine.settings().filters.show[k] === true)), 'Show all'); await closeSheet(p);
  // birthdays and yearly days, and their kinds
  await menu(p, 'cal.sheet|yearly');
  let s = await text(p, '.sheet'); ok(/Jo/.test(s) && /Our anniversary/.test(s) && /January/.test(s), 'yearly sheet lists every day, far ones too', s);
  await click(p, '.sheet [data-act="cal.add|reminder"]'); await p.fill('.sheet #f-title', 'Kim'); await click(p, '.sheet [data-act="cal.f.set|month|3"]'); await p.fill('.sheet #f-rday', '9'); await click(p, '.sheet [data-act="cal.f.save"]');
  const t2 = await toast(p); ok(/Kim/.test(t2) && /9 Mar/.test(t2), 'yearly day added, in words', t2);
  await menu(p, 'cal.sheet|yearly'); ok(/Kim/.test(await text(p, '.sheet')), 'Kim (March) is listed');
  const kim = await state(p, () => window.__calendar.engine.state().occasions.find((o) => o.name === 'Kim').id);
  await p.locator('.sheet [data-act^="cal.item|occ:' + kim + '"]').first().click(); await pause(p, 700); ok(/Kim/.test(await text(p, '.sheet')) && !/gone/i.test(await text(p, '.sheet')), 'a far yearly day opens'); await closeSheet(p);
  await menu(p, 'cal.sheet|yearly'); await click(p, `.sheet [data-act="cal.edit|${kim}|reminder"]`); await p.fill('.sheet #f-title', 'Kim B'); await click(p, '.sheet [data-act="cal.f.save"]'); await pause(p, 600);
  ok(await state(p, () => window.__calendar.engine.state().occasions.some((o) => o.name === 'Kim B')), 'a yearly day is edited');
  await menu(p, 'cal.sheet|yearly'); await click(p, `.sheet [data-act="cal.yearly.del|${kim}"]`); ok(!/Kim B/.test(await text(p, '.sheet-body')), 'a yearly day is deleted');
  await p.fill('.sheet #kind-in', 'Memorial'); await click(p, '.sheet form[data-form="cal.kind.add"] button'); ok(/Memorial/.test(await text(p, '.sheet-body')), 'a kind is added');
  const k = await state(p, () => window.__calendar.engine.categories().find((c) => c.name === 'Memorial').id);
  await click(p, `.sheet [data-act="cal.kind.ask|${k}"]`); await click(p, `.sheet [data-act="cal.kind.del|${k}"]`); ok(!/Memorial/.test(await text(p, '.sheet-body')), 'a kind is deleted after a confirm');
  await p.screenshot({ path: SH + 'yearly.png' }); await closeSheet(p);
  // tasks, chores and routine blocks lead to their apps
  await click(p, W + '[data-act="cal.view|L|week"]');
  const openSheetFor = async (sel) => { await state(p, `(() => { const x = [...document.querySelectorAll('.wkd [data-act^="${sel}"]')][0]; if (x) x.click(); })()`); await pause(p, 700); };
  await openSheetFor('cal.item|task:'); ok(await has(p, '.sheet [data-act^="cal.app|todo|"]'), 'a task has Open in To-Do'); await closeSheet(p);
  await openSheetFor('cal.item|chore:'); ok(await has(p, '.sheet [data-act^="cal.app|chores|"]'), 'a chore row shows and has Open in Chores'); await closeSheet(p);
  await state(p, () => { const x = [...document.querySelectorAll('.wkd')][1].querySelector('[data-act^="cal.item|routine:"]'); if (x) x.click(); }); await pause(p, 700);
  ok(await has(p, '.sheet [data-act="cal.app|todo|tk7"]'), 'a routine block opens its linked task'); await closeSheet(p);
  // the partner's event can be edited and deleted
  await state(p, () => { const x = [...document.querySelectorAll('.wkd [data-act^="cal.item|"]')].find((e) => /Pottery/.test(e.textContent)); if (x) x.click(); }); await pause(p, 700);
  ok(await has(p, '.sheet [data-act^="cal.edit|"]'), 'the partner’s event has Edit'); await closeSheet(p);
  ok(!r.errs.length, 'no JS errors (controls)', r.errs.join(' / ')); await r.b.close();
}

async function wide(size, width, large) {
  const tag = size + ' ' + width + (large ? ' larger' : ''), r = await open(size, width, large), p = r.p;
  await fits(p, tag);
  if (size === 'W' && width > 700) { await click(p, W + '[data-act="cal.wk|1"]'); ok(await has(p, W + '.lun [data-act="cal.today"]'), 'Wide: Today button ' + tag); await click(p, W + '.lun [data-act="cal.today"]'); ok(!(await has(p, W + '.lun [data-act="cal.today"]')), 'Wide: Today goes back ' + tag); }
  ok(!r.errs.length, 'no JS errors ' + tag, r.errs.join(' / ')); await r.b.close();
}

(async () => {
  for (const step of [() => phone(false), () => phone(true), controls, () => wide('W', 820, true), () => wide('W', 1440, false), () => wide('T', 820, false), () => wide('T', 1440, true)]) {
    try { await step(); } catch (e) { fails++; console.log('FAIL crashed | ' + e.message.split('\n').slice(0, 3).join(' ')); }
  }
  console.log(fails ? fails + ' FAIL' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
