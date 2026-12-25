// The Notes page on the real door (app/index.html#notes), CEO 2026-12-24 (gap 1): the phone gets the whole page above the tab bar: the list, the
// starter offer when empty, a note or list opened over the list with "All notes" to go back. Real clicks, made-up data. Laptop: the page as before.
// Run on GitHub: node tools/ci/submit.js --cmd "node features/notes/test/phone-page.js"
const srv = require('../../../tools/test/srv');
const contrast = require('../../../tools/test/lib/contrast'), inpage = require('../../../tools/test/lib/inpage');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const P = '.nt-lap', S = '.sheet.wsheet:not(.is-leaving) ', shots = process.env.CI_SHOTS;
(async () => {
  for (const W of [390, 1440]) {
    const phone = W < 701, { b, p, errs } = await srv({ page: 'app/index.html#notes', viewport: { width: W, height: phone ? 844 : 900 }, touch: phone, wait: 2500 });
    const T = (ms = 600) => p.waitForTimeout(ms), shot = async (n) => { if (n !== 'error') { await p.evaluate(inpage); const r = await contrast(p); ok(`${W}: ${n} readable${process.env.NODE_OPTIONS && /dark/.test(process.env.NODE_OPTIONS) ? ' (dark)' : ''} (${r.total} texts)`, !r.fails.length, r.fails.slice(0, 3).join('; ')); } if (shots) await p.screenshot({ path: `${shots}/notes-page-${n}-${W}${process.env.NODE_OPTIONS && /dark/.test(process.env.NODE_OPTIONS) ? '-dark' : ''}.png` }); };
    try {
      await p.waitForSelector(P, { timeout: 25000 });
      ok(`${W}: the Notes page opens${phone ? ' full screen' : ''}`, await p.locator(P + (phone ? '.nt-ph' : '')).count() === 1);
      if (phone) {
        const g = await p.evaluate(() => { const pg = document.querySelector('.nt-lap').getBoundingClientRect(), bar = document.querySelector('#app-root [data-tabbar]'), br = bar && bar.getBoundingClientRect(); return { pg: pg.bottom, bar: br ? br.top : null, vis: br ? getComputedStyle(bar).visibility : '' }; });
        ok(`${W}: the page ends above the tab bar, which stays in reach`, g.bar != null && g.pg <= g.bar + 1 && g.vis === 'visible', JSON.stringify(g));
        ok(`${W}: no "Back to Today" (the tab bar is there)`, !(await p.locator(`${P} [data-act="nt.lapback"]`).isVisible()));
      }
      ok(`${W}: empty, it offers a checklist, a note and a template`, await p.locator(`${P} [data-act="nt.lapnew|check"]`).isVisible() && await p.locator(`${P} [data-act="nt.lapnew|note"]`).isVisible());
      await shot('empty');
      await p.click(`${P} [data-act="nt.lapnew|check"]`); await p.fill(`${S}[data-key="newname"]`, 'Picnic'); await p.press(`${S}[data-key="newname"]`, 'Enter'); await T(900);
      if (phone) { ok(`${W}: the new list opens over the list, with a way back`, await p.locator(`${P}[data-open] .ned`).isVisible() && await p.locator(`${P} [data-act="nt.lapdesel"]`).isVisible() && !(await p.locator(`${P} .nl-col`).isVisible())); }
      else ok(`${W}: the new list opens beside the list`, await p.locator(`${P} .ned [data-form^="nt.additem|"]`).isVisible());
      await p.fill(`${P} .ned [data-key="add"]`, 'Rug'); await p.press(`${P} .ned [data-key="add"]`, 'Enter'); await T();
      ok(`${W}: an item is added in the open list`, await p.locator(`${P} .ned :text("Rug")`).count() >= 1);
      await shot('open');
      if (phone) {
        await p.click(`${P} [data-act="nt.lapdesel"]`); await T();
        ok(`${W}: "All notes" goes back to the list`, await p.locator(`${P} .nl-col [data-act^="nt.pick|"]:has-text("Picnic")`).isVisible() && !(await p.locator(`${P} .ned`).isVisible()));
        await p.click(`${P} .nl-col [data-act^="nt.pick|"]:has-text("Picnic")`); await T();
        ok(`${W}: tapping a row opens it again`, await p.locator(`${P}[data-open] .ned`).isVisible());
        await p.click(`${P} [data-act="nt.lapdesel"]`); await T();
      }
      await p.click(`${P} [data-act="nt.laptab|templates"]`); await T();
      ok(`${W}: the tabs work (Templates)`, await p.locator(`${P} .nl-body[data-mode="templates"]`).count() === 1);
      await p.click(`${P} [data-act="nt.laptab|all"]`); await T();
      await p.fill(`${P} .nl-search input`, 'pic'); await T();
      ok(`${W}: search finds the list`, await p.locator(`${P} .nl-col :text("Picnic")`).count() >= 1);
      await shot('list');
      ok(`${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${W}: ran`, false, e.message.split('\n')[0]); await shot('error'); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
