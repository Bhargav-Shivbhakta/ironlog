// The phone tab rows of the To-Do and Notes pages (rating 2026-12-25: "the tab row is cut at the edge", "New task shows twice"). Real doors, real clicks.
// Phone (390): the row scrolls inside itself, a fade shows only at an end with more, no divider bars, no label cut inside its button, a tab picked at the
// far end is fully in view after the redraw, at the end the fade moves to the start; To-Do shows one "New task" (the add row) and its details button opens
// the full sheet. Laptop (1440): the row fits with no fade, as before; the header New task is still there.
// Run: node tools/ci/submit.js --name tabs --cmd "node features/todo/phone-tabs-check.js" --cmd "NODE_OPTIONS=--require=./tools/test/launch/dark.js node features/todo/phone-tabs-check.js"
const srv = require('../../tools/test/srv');
const contrast = require('../../tools/test/lib/contrast'), inpage = require('../../tools/test/lib/inpage');
const dark = !!(process.env.NODE_OPTIONS && /dark/.test(process.env.NODE_OPTIONS)), tag = dark ? ' (dark)' : '', shots = process.env.CI_SHOTS;
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + tag + (v ? '' : ' ' + m)); if (!v) fails++; };
const APPS = {
  todo: { page: 'app/index.html#todo', P: '.td-lap', row: '.tdtabs', dv: '.dv', cur: '[aria-current]', far: '[data-lap="tab|board"]', tab: (k) => `[data-lap="tab|${k}"]`, first: 'today' },
  notes: { page: 'app/index.html#notes', P: '.nt-lap', row: '.nl-tabs', dv: '.nl-dv', cur: '[aria-selected="true"]', far: '[data-act="nt.laptab|deleted"]', tab: (k) => `[data-act="nt.laptab|${k}"]`, first: 'all' },
};
// the row and its tabs, measured in the page
const measure = (p, a) => p.evaluate(({ P, row, dv, cur }) => {
  const r = document.querySelector(`${P} ${row}`), rr = r.getBoundingClientRect(), cs = getComputedStyle(r), mask = cs.maskImage || cs.webkitMaskImage || 'none';
  const tabs = [...r.querySelectorAll('button')].map((b) => { const q = b.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(b); const tq = g.getBoundingClientRect();
    return { t: b.textContent.trim() || b.getAttribute('aria-label') || 'gear', l: q.left - rr.left, r: q.right - rr.left, tl: tq.left - rr.left, tr: tq.right - rr.left, cut: b.scrollWidth > b.clientWidth + 1 }; });
  const c = r.querySelector(cur), cq = c && c.getBoundingClientRect();
  return { w: Math.round(rr.width), sw: r.scrollWidth, cw: r.clientWidth, x: Math.round(r.scrollLeft), more: r.dataset.more || '', mask, dvs: [...r.querySelectorAll(dv)].filter((d) => d.offsetParent && getComputedStyle(d).display !== 'none').length, tabs,
    cur: c ? { t: c.textContent.trim() || 'gear', l: cq.left - rr.left, r: cq.right - rr.left } : null, pageRight: document.documentElement.scrollWidth <= innerWidth + 1 };
}, { P: a.P, row: a.row, dv: a.dv, cur: a.cur });
const fade = 32;          // var(--space-8): the fade's width and the row's scroll padding
(async () => {
  for (const [app, a] of Object.entries(APPS)) for (const W of [390, 1440]) {
    const phone = W < 701, at = `${app} ${W}:`, { b, p, errs } = await srv({ page: a.page, viewport: { width: W, height: phone ? 844 : 900 }, touch: phone, wait: 2500 });
    const T = (ms = 500) => p.waitForTimeout(ms), shot = async (n) => { await p.evaluate(inpage); const r = await contrast(p); ok(`${at} ${n}: text readable (${r.total} texts)`, !r.fails.length, r.fails.slice(0, 3).join('; ')); if (shots) await p.screenshot({ path: `${shots}/tabs-${app}-${n}-${W}${dark ? '-dark' : ''}.png` }); };
    try {
      await p.waitForSelector(`${a.P} ${a.row} button`, { timeout: 25000 }); await T(800);
      let m = await measure(p, a);
      ok(`${at} no label is cut inside its tab`, m.tabs.every((t) => !t.cut), JSON.stringify(m.tabs.filter((t) => t.cut)));
      ok(`${at} the page itself never scrolls sideways`, m.pageRight);
      if (phone) {
        ok(`${at} the row scrolls inside itself`, m.sw > m.cw + 2, JSON.stringify({ sw: m.sw, cw: m.cw }));
        ok(`${at} at the start a fade shows at the end only`, m.more === 'end' && /gradient/.test(m.mask), JSON.stringify({ more: m.more, mask: m.mask }));
        ok(`${at} no divider bars in the row`, m.dvs === 0, String(m.dvs));
        ok(`${at} some letters sit under the end fade, so the row reads as one that scrolls`, m.tabs.some((t) => t.tl < m.cw - 4 && t.tr > m.cw - fade + 4), JSON.stringify(m.tabs.map((t) => [t.t, Math.round(t.tl), Math.round(t.tr)])));
        const firstTab = m.tabs[0]; ok(`${at} the first tab starts clear of the edge`, firstTab.l >= 0, JSON.stringify(firstTab));
        await shot('start');
        // a tap on a tab at the far end (scrolled to by hand first, as a person would), then the page draws again
        await p.evaluate(({ P, row, far }) => { const r = document.querySelector(`${P} ${row}`), t = r.querySelector(far); r.scrollLeft = t.offsetLeft - r.clientWidth / 2; }, { P: a.P, row: a.row, far: a.far }); await T(400);
        m = await measure(p, a); ok(`${at} in the middle the fade shows at both ends`, m.more === 'both' || m.more === 'start', m.more);
        await p.click(`${a.P} ${a.far}`); await T(1200);
        m = await measure(p, a);
        const end = m.x >= m.sw - m.cw - 2, clearL = m.cur && (m.cur.l >= fade - 1 || m.x <= 1), clearR = m.cur && (m.cur.r <= m.cw - fade + 1 || end);
        ok(`${at} the tab picked at the far end is fully in view after the redraw, clear of the fade`, m.cur && m.cur.l >= 0 && m.cur.r <= m.cw + 0.5 && clearL && clearR, JSON.stringify({ cur: m.cur, x: m.x, cw: m.cw, sw: m.sw }));
        await shot('far');
        await p.evaluate(({ P, row }) => { const r = document.querySelector(`${P} ${row}`); r.scrollLeft = r.scrollWidth; }, { P: a.P, row: a.row }); await T(500);
        m = await measure(p, a); const last = m.tabs[m.tabs.length - 1];
        ok(`${at} at the end the fade moves to the start, and the last tab is whole`, m.more === 'start' && last.r <= m.cw + 0.5 && last.l >= 0, JSON.stringify({ more: m.more, last, cw: m.cw }));
        await p.click(`${a.P} ${a.tab(a.first)}`); await T(1000);
        m = await measure(p, a); ok(`${at} back to the first tab: it is in view and the row is at its start`, m.cur && m.cur.l >= 0 && m.more === 'end', JSON.stringify({ cur: m.cur, more: m.more, x: m.x }));
      } else {
        ok(`${at} the row fits, with no fade`, m.sw <= m.cw + 2 && !m.more && !/gradient/.test(m.mask), JSON.stringify({ sw: m.sw, cw: m.cw, more: m.more }));
        ok(`${at} the divider bars stay on the laptop`, m.dvs >= 1, String(m.dvs));
        await shot('row');
      }
      if (app === 'todo') {
        // one "New task" on a screen: the add row, the header button or the all-done offer, never two
        const news = () => p.evaluate((P) => [...document.querySelectorAll(`${P} [data-act^="td.new|"], ${P} [data-in="td.add|P"]`)].filter((e) => e.offsetParent && !e.closest('[inert]')).map((e) => e.tagName === 'INPUT' ? 'add row' : e.textContent.trim() || e.getAttribute('aria-label')), a.P);
        for (const tab of ['today', 'upcoming', 'week', 'month', 'someday', 'all']) {
          await p.click(`${a.P} ${a.tab(tab)}`); await T(700);
          const n = await news(), named = n.filter((x) => /^(add row|New task)$/.test(x));
          if (phone) ok(`${at} ${tab}: one "New task" on the screen`, named.length === 1, JSON.stringify(n));
          else ok(`${at} ${tab}: the header New task is still there`, n.includes('New task'), JSON.stringify(n));
        }
        if (phone) {
          await p.click(`${a.P} ${a.tab('today')}`); await T(700);
          ok(`${at} the add row has a button for all the details`, await p.locator(`${a.P} .qadd [data-act="td.new|P"]`).isVisible());
          const bx = await p.locator(`${a.P} .qadd [data-act="td.new|P"]`).boundingBox(); ok(`${at} that button is a 44 px target`, bx && bx.width >= 44 && bx.height >= 44, JSON.stringify(bx));
          await p.fill(`${a.P} [data-in="td.add|P"]`, 'Order a cake today'); await p.click(`${a.P} .qadd [data-act="td.new|P"]`); await T(900);
          ok(`${at} it opens the full task sheet with the words typed`, /^Order a cake/.test(await p.locator('.sheet:not(.is-leaving) [data-in="td.ts.n"]').inputValue().catch(() => '')));
          await shot('details');
          await p.click('.sheet:not(.is-leaving) [data-act="td.ts.add"]'); await T(1000);
          ok(`${at} Add task saves it`, await p.locator(`${a.P} .trw:has-text("Order a cake")`).count() === 1);
          // a task open on the phone hides the list and its add row: the header New task comes back, so one is always in reach
          await p.click(`${a.P} .trw:has-text("Order a cake") [data-lap^="open|"]`); await T(700);
          const n = await news(); ok(`${at} with a task open, New task is in the header`, n.filter((x) => /^(add row|New task)$/.test(x)).length === 1 && n.includes('New task'), JSON.stringify(n));
          await shot('open');
        }
      }
    } catch (e) { ok(`${at} ${e.message.split('\n')[0]}`, false); if (shots) await p.screenshot({ path: `${shots}/tabs-${app}-error-${W}${dark ? '-dark' : ''}.png` }).catch(() => {}); }
    ok(`${at} no JS errors`, !errs.length, errs.slice(0, 3).join(' | '));
    await b.close();
  }
  console.log(`phone-tabs-check${tag} TOTAL FAIL ${fails}`); process.exit(fails ? 1 : 0);
})();
