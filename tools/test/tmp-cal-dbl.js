const srv = require(process.cwd() + '/tools/test/srv.js');
const W = '.widget[data-type="calendar"] ';
(async () => {
  const r = await srv({ page: 'features/calendar/dev.html?widgets=calendar:L', viewport: { width: 390, height: 844 }, touch: true, wait: 3000 }), p = r.p;
  await p.locator(W + '[data-act="cal.add"]').first().click(); await p.waitForTimeout(900); await p.locator('.wsheet #f-title').fill('Double tap');
  await p.evaluate(() => { window.__log = []; document.addEventListener('click', (e) => { const t = e.target.closest('[data-act]'); window.__log.push('click ' + e.detail + ' ' + (t && t.dataset.act) + ' ' + e.target.tagName + '.' + e.target.className); }, true); const E = window.__calendar.engine, a = E.add; E.add = (d) => { window.__log.push('add ' + new Error().stack.split('\n').slice(1, 5).join(' < ')); return a(d); }; });
  await p.locator('.wsheet [data-act="cal.f.save"]').dblclick(); await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => window.__log), await p.evaluate(() => window.__calendar.engine.events().filter((e) => e.title === 'Double tap').map((e) => e.id + ' ' + e.start.date + ' ' + e.start.time)), r.errs);
  await r.b.close();
})();
