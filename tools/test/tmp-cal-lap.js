const srv = require(process.cwd() + '/tools/test/srv.js'), fs = require('fs');
const SH = (process.env.CI_SHOTS || '/tmp/calc-shots') + '/'; fs.mkdirSync(SH, { recursive: true });
let fails = 0; const ok = (c, w, m = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + w + (m ? ' | ' + String(m).replace(/\s+/g, ' ').slice(0, 300) : '')); };
const pause = (p, ms = 500) => p.waitForTimeout(ms);
async function dev(width, theme, larger) {
  const tag = width + '-' + theme + (larger ? '-larger' : '');
  const r = await srv({ page: 'features/calendar/dev.html?widgets=calendar:S', viewport: { width, height: 900 }, wait: 2000 }), p = r.p;
  await p.evaluate(async ([theme, larger]) => {
    document.documentElement.dataset.theme = theme; if (larger) document.documentElement.style.setProperty('--text-scale', '1.15');
    const el = document.createElement('div'); el.className = 'door-screen'; el.dataset.app = 'calendar'; el.style.cssText = 'margin-inline-start:272px;padding:24px 32px;box-sizing:border-box;width:auto!important'; document.body.replaceChildren(el);
    await window.__calendar.widget.mountApp(el, 'month');
  }, [theme, larger]);
  await pause(p, 1200);
  const shot = async (n) => { await p.screenshot({ path: SH + n + '-' + tag + '.png' }); const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(over <= 0, 'no sideways scroll ' + n + ' ' + tag, over); };
  const click = async (sel) => { const l = p.locator(sel).first(); if (!(await l.count())) { ok(false, 'missing ' + sel + ' ' + tag); return false; } await l.click(); await pause(p, 700); return true; };
  const esc = async () => { await p.keyboard.press('Escape'); await pause(p, 500); };
  await shot('month');
  if (await click('.cl .mc .evc:not(.ad)')) await shot('detail'); await esc();
  if (await click('.cl .evc[data-app="todo"]')) await shot('task'); await esc();
  await click('.cl [data-act="cal.p.show"]'); await shot('show'); await esc();
  await click('.cl [data-act^="cal.menu|more"]'); await shot('more'); await esc();
  await click('.cl [data-act="cal.add"]'); await pause(p, 600); await shot('edit'); await esc(); await esc();
  await click('.cl .evc[data-drag]'); if (await click('.cl-pop [data-act^="cal.edit|"]')) { await pause(p, 500); await shot('editold'); await esc(); await esc(); }
  await p.evaluate(async () => { const a = window.__calendar; await a.engine.add({ title: 'Yoga', date: a.engine.ctx().today, startTime: '07:30', minutes: 45, repeat: { freq: 'week' } }); await a.widget.refresh(); }); await pause(p, 800);
  await p.locator('.cl [data-act="cal.p.tab|list"]').click(); await pause(p); if (await click('.cl .lr:has-text("Yoga")')) { await shot('popyoga'); if (await click('.cl-pop [data-act^="cal.sheet|cancel"]')) await shot('delrep'); await esc(); }
  for (const v of ['week', 'day', 'list']) { await click(`.cl [data-act="cal.p.tab|${v}"]`); await pause(p, 600); await shot(v); }
  await click('.cl [data-act="cal.sheet|yearly"]'); await shot('kinds'); await esc();
  if (await click('.cl .lr[data-act*="cal.p.pop"]')) await shot('listpop'); await esc();
  await click('.cl [data-act="cal.p.tab|month"]'); await click('.cl [data-act="cal.mo|1"]'); await click('.cl [data-act="cal.mo|-1"]'); await click('.cl [data-act="cal.today"]');
  await p.keyboard.press('w'); await pause(p, 700); ok(await p.locator('.cl .tg-week').count() === 1, 'W key shows week ' + tag);
  ok(!r.errs.length, 'no JS errors ' + tag, r.errs.join(' / ')); await r.b.close();
}
(async () => { for (const a of [[1440, 'light'], [1440, 'dark'], [1280, 'light', true], [1024, 'light', true], [1024, 'dark', true]]) { try { await dev(...a); } catch (e) { fails++; console.log('FAIL crashed | ' + a + ' ' + e.message.split('\n').slice(0, 4).join(' ')); } } console.log('fails ' + fails); })();
