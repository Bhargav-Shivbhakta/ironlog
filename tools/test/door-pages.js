#!/usr/bin/env node
// The phone pages of Schedule, Calendar and Clock (rating gaps 2026-12-25, the full-page pattern of To-Do and Notes): on the app's own door the widget is the
// page, with no card and one title. Parity: every control the card had is still shown, except its title link (it opened this same page) and "Back to
// Today" (the tab bar's Today does it); Today's board keeps its cards; Clock's quick starts and naps show on its page only.   node tools/test/door-pages.js
const srv = require(process.cwd() + '/tools/test/srv.js'), SH = (process.env.CI_SHOTS || '/tmp/door-pages') + '/'; require('fs').mkdirSync(SH, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const GONE = (app) => ['open|' + app, 'nav|today'];
(async () => {
  for (const app of ['schedule', 'calendar', 'clock']) for (const look of ['precision', 'daylight']) {
    const { b, p, errs } = await srv({ page: 'app/index.html#' + app, viewport: { width: 390, height: 844 }, touch: true, wait: 5000, init: (l) => { try { localStorage.setItem('hub.look', l); } catch (e) {} }, initArg: look });
    const r = await p.evaluate((app) => {
      const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const wrap = document.querySelector(`.wgrid-wrap[data-app-page="${app}"]`), w = wrap && wrap.querySelector(`.widget[data-app="${app}"]`); if (!w) return null;
      const cs = getComputedStyle(w), acts = [...wrap.parentElement.querySelectorAll('[data-act]')], back = document.querySelector('[data-act="nav|today"]');
      // the controls not shown on the page, and on the same widget drawn as the card (the page's attribute off: the old look, e.g. rows past "10 more")
      const hid = () => acts.filter((e) => !vis(e)).map((e) => e.dataset.act);
      return { bg: cs.backgroundColor, shadow: cs.boxShadow, border: cs.borderTopWidth, head: vis(w.querySelector('.widget-head')), back: vis(back), h1: [...document.querySelectorAll('h1')].filter(vis).map((h) => h.textContent.trim()),
        hidden: hid(), card: (() => { wrap.dataset.appPage = 'card-' + app; const h = hid(); wrap.dataset.appPage = app; return h; })(), tools: [...w.querySelectorAll('.wtools [data-act]')].filter(vis).length,
        start: vis(w.querySelector('.ck-start')) };
    }, app);
    if (!r) { ok(false, app + ' ' + look + ': no widget on the door'); await b.close(); continue; }
    ok(r.bg === 'rgba(0, 0, 0, 0)' && r.shadow === 'none' && r.border === '0px', `${app} ${look}: no card (bg ${r.bg}, shadow ${r.shadow}, border ${r.border})`);
    ok(!r.head && r.h1.length === 1, `${app} ${look}: one title (${r.h1.join(', ')})`);
    ok(!r.back, `${app} ${look}: no "Back to Today" (the tab bar's Today is there)`);
    const lost = r.hidden.filter((a) => !GONE(app).includes(a) && !r.card.includes(a)); ok(!lost.length, `${app} ${look}: every other control shown${lost.length ? ' (hidden: ' + lost.join(', ') + ')' : ''}`);
    if (app !== 'clock') ok(r.tools >= 1, `${app} ${look}: the card's tools stay (${r.tools})`);
    if (app === 'clock') ok(r.start, `clock ${look}: no reminders yet, the quick starts show`);
    await p.screenshot({ path: `${SH}${app}-page-${look}-390.png` }); ok(!errs.length, `${app} ${look}: no JS errors ${errs.slice(0, 2).join(' | ')}`); await b.close();
  }
  // Today's board: the cards are as they were, Clock's quick starts are not on it
  const { b, p, errs } = await srv({ page: 'app/index.html', viewport: { width: 390, height: 844 }, touch: true, wait: 5000 });
  const t = await p.evaluate(() => { const vis = (e) => !!e && e.getClientRects().length > 0; const w = document.querySelector('.wgrid .widget[data-app="schedule"]');
    return { card: w ? getComputedStyle(w).backgroundColor : '', head: w ? vis(w.querySelector('.widget-head')) : false, start: [...document.querySelectorAll('.ck-start,.ck-naps')].some(vis) }; });
  ok(t.card && t.card !== 'rgba(0, 0, 0, 0)' && t.head, 'Today: the Schedule widget is still a card with its title (' + t.card + ')');
  ok(!t.start, 'Today: no Clock quick starts or naps on the board'); ok(!errs.length, 'Today: no JS errors'); await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
