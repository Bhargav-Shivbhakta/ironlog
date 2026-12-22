const srv = require(process.cwd() + '/tools/test/srv.js'), fs = require('fs');
const SH = (process.env.CI_SHOTS || '/tmp/cal-new') + '/'; fs.mkdirSync(SH, { recursive: true });
const W = '.widget[data-type="calendar"] ';
let fails = 0; const ok = (c, w, m = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + w + (m ? ' | ' + String(m).replace(/\s+/g, ' ').slice(0, 300) : '')); };
(async () => {
  for (const [width, scheme] of [[390, 'light'], [1440, 'dark']]) {
    const r = await srv({ page: 'features/calendar/dev.html?widgets=calendar:L', viewport: { width, height: width > 700 ? 900 : 844 }, touch: width < 701, wait: 3000 }), p = r.p;
    await p.emulateMedia({ colorScheme: scheme });
    const show = async (type, state) => { await p.evaluate(([t, s]) => window.__calendar.widget.show(t, s), [type, state || {}]); await p.waitForTimeout(900); };
    const shot = async (n) => { await p.screenshot({ path: SH + n + '-' + width + '.png' }); const wide = await p.evaluate(() => [...document.querySelectorAll('.wsheet .sheet-body *')].filter((e) => { const b = e.closest('.sheet-body').getBoundingClientRect(), x = e.getBoundingClientRect(); return x.width && (x.right > b.right + 1 || x.left < b.left - 1); }).map((e) => e.className).slice(0, 4)); ok(!wide.length, 'nothing sticks out ' + n + ' ' + width, wide.join()); };
    const close = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(500); };
    await p.evaluate(async () => { const E = window.__calendar.engine; await E.ready(); await E.saveSettings({ toggles: { ...E.settings().toggles, booking: true } }); });
    for (const t of ['year', 'wall', 'poll', 'settings', 'calendars', 'accounts', 'booking', 'share']) { await show(t); await shot(t); await close(); }
    const id = await p.evaluate(async () => { const E = window.__calendar.engine; await E.ready(); await E.saveSettings({ cities: [{ label: 'Tokyo', tz: 'Asia/Tokyo' }] }); const a = await E.add({ title: 'Made-up dentist', date: E.ctx().today, startTime: '18:00', minutes: 30, place: 'High Street' }); await window.__calendar.widget.refresh(); return a.id; });
    await show('item', { id }); await shot('event');
    const body = p.locator('.wsheet .sheet-body');
    await body.locator('#msg-in').fill('I will pick up the form'); await body.locator('[data-form^="cal.msg.form"] button').click(); await p.waitForTimeout(900);
    ok(await p.evaluate((i) => (window.__calendar.engine.byId(i).comments || []).length === 1, id), 'message saved once ' + width);
    await body.locator('#file-in').fill('https://example.com/form.pdf'); await body.locator('[data-form^="cal.file.form"] button').click(); await p.waitForTimeout(900);
    ok(await p.evaluate((i) => (window.__calendar.engine.byId(i).files || []).length === 1, id), 'link saved ' + width);
    await body.locator('[data-act^="cal.travel|"][data-act$="|30"]').click(); await p.waitForTimeout(900);
    ok(/17:25/.test(await body.innerText()), 'leave time shown ' + width, await body.innerText());
    await body.locator('[data-act^="cal.tpl.save"]').click(); await p.waitForTimeout(900); await shot('event-filled'); await close();
    await show('edit', { draft: await p.evaluate(() => ({ type: 'event', id: null, title: '', date: window.__calendar.engine.ctx().today, endDate: '', wk: window.__calendar.engine.ctx().today, allDay: false, start: '09:00', minutes: 60, rep: '', rule: null, until: '', color: '', whose: 'me', alerts: 'default', shared: false, place: '', kind: 'event', tz: '', note: '', notes: '', countdown: false, circleId: '', quick: '', name: '', month: 1, day: '1', circle: 'other', categoryId: 'cat-birthday', remind: 'day', scope: 'home' })) });
    await shot('new-event-with-template'); await p.locator('.wsheet [data-act="cal.tpl.use|0"]').click(); await p.waitForTimeout(500);
    ok((await p.locator('.wsheet #f-title').inputValue()) === 'Made-up dentist', 'template fills the form ' + width); await close();
    await show('year'); await p.locator('.wsheet [data-act^="cal.year.open"]').nth(2).click(); await p.waitForTimeout(900); ok(!(await p.locator('.wsheet').count()), 'tapping a month closes and shows it ' + width);
    await p.locator(W + '[data-act="cal.add"]').first().click(); await p.waitForTimeout(700); await p.locator('.wsheet #f-title').fill('Double tap'); await p.locator('.wsheet [data-act="cal.f.save"]').dblclick(); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => window.__calendar.engine.events().filter((e) => e.title === 'Double tap').length) === 1, 'a double tap on Add saves one event ' + width);
    ok(!(await p.locator('.toast', { hasText: 'went wrong' }).count()), 'no error message after the double tap ' + width);
    await p.locator(W + '[data-act^="cal.menu|more"]').first().click(); await p.waitForTimeout(500); await p.screenshot({ path: SH + 'menu-' + width + '.png' }); await close();
    ok(!r.errs.length, 'no JS errors ' + width, r.errs.join(' / ')); await r.b.close();
  }
  console.log('fails', fails);
})();
