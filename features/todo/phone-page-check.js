// The To-Do page on the real door (app/index.html#todo), CEO 2026-12-24: the phone gets the full page above the tab bar (gap 5), and Month is a tab on
// both (gap 6). Real clicks on made-up tasks. Run on GitHub: node tools/ci/submit.js --cmd "node features/todo/phone-page-check.js"
const srv = require('../../tools/test/srv');
const contrast = require('../../tools/test/lib/contrast'), inpage = require('../../tools/test/lib/inpage');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const P = '.td-lap', shots = process.env.CI_SHOTS;
(async () => {
  for (const W of [390, 1440]) {
    const phone = W < 701, { b, p, errs } = await srv({ page: 'app/index.html#todo', viewport: { width: W, height: phone ? 844 : 900 }, touch: phone, wait: 2500 });
    const T = (ms = 500) => p.waitForTimeout(ms), shot = async (n) => { if (n !== 'error') { await p.evaluate(inpage); const r = await contrast(p); ok(`${W}: ${n} readable${process.env.NODE_OPTIONS && /dark/.test(process.env.NODE_OPTIONS) ? ' (dark)' : ''} (${r.total} texts)`, !r.fails.length, r.fails.slice(0, 3).join('; ')); } if (shots) await p.screenshot({ path: `${shots}/todo-page-${n}-${W}${process.env.NODE_OPTIONS && /dark/.test(process.env.NODE_OPTIONS) ? '-dark' : ''}.png` }); };
    try {
      await p.waitForSelector(P, { timeout: 25000 });
      ok(`${W}: the To-Do page opens${phone ? ' full screen on the phone' : ''}`, await p.locator(P + (phone ? '.td-ph' : '')).count() === 1);
      if (phone) {
        const g = await p.evaluate(() => { const pg = document.querySelector('.td-lap').getBoundingClientRect(), bar = document.querySelector('#app-root [data-tabbar]'), br = bar && bar.getBoundingClientRect(); return { pg: pg.bottom, bar: br ? br.top : null, vis: br ? getComputedStyle(bar).visibility : '', w: pg.width }; });
        ok(`${W}: the page ends above the tab bar, which stays in reach`, g.bar != null && g.pg <= g.bar + 1 && g.vis === 'visible' && g.w >= W - 1, JSON.stringify(g));
        ok(`${W}: no widget card and no second title behind the page`, await p.locator('#app-root .shell-main').evaluate((e) => getComputedStyle(e).visibility) === 'hidden');
      }
      for (const t of ['Buy rice today 11pm', 'Call the dentist tomorrow', 'Fix the bike light']) { await p.fill(`${P} [data-in="td.add|P"]`, t); await p.press(`${P} [data-in="td.add|P"]`, 'Enter'); await T(400); }
      await T(600); await shot('today');
      ok(`${W}: a task typed on the page is added`, await p.locator(`${P} .trw:has-text("Buy rice")`).count() === 1);
      await p.click(`${P} .trw:has-text("Buy rice") [data-lap^="open|"]`); await T();
      ok(`${W}: tapping a task opens it${phone ? ' over the list' : ' beside the list'}`, await p.locator(`${P} .insp`).count() === 1 && (!phone || !(await p.locator(`${P} .main1`).isVisible())));
      await shot('open');
      await p.click(`${P} [data-lap="close"]`); await T();
      ok(`${W}: closing the task goes back to the list`, await p.locator(`${P} .insp`).count() === 0 && await p.locator(`${P} .main1`).isVisible());
      // Month
      await p.click(`${P} [data-lap="tab|month"]`); await T(800);
      ok(`${W}: the Month tab shows the month grid`, await p.locator(`${P} .mgrid .mcell`).count() >= 35);
      const today = await p.evaluate(() => document.querySelector('.td-lap .mcell.today') && document.querySelector('.td-lap .mcell.today').dataset.mday);
      if (phone) ok(`${W}: days show dots, not names`, await p.locator(`${P} .mcell.today .mdots i`).count() === 1 && !(await p.locator(`${P} .mcell.today .mtk`).first().isVisible()));
      else ok(`${W}: days show the task names`, await p.locator(`${P} .mcell.today .mtk:has-text("Buy rice")`).isVisible());
      const tom = await p.evaluate((k) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }, today);
      await p.click(`${P} .mcell[data-mday="${tom}"] .mnum`); await T();
      ok(`${W}: picking a day lists its tasks`, await p.locator(`${P} .mday .trw:has-text("Call the dentist")`).count() === 1);
      ok(`${W}: tasks with no date are listed`, await p.locator(`${P} .mnone .trw:has-text("Fix the bike light")`).count() === 1);
      await shot('month');
      if (!phone) {
        const src = p.locator(`${P} .mnone [data-mdrag]:has-text("Fix the bike light")`), to = p.locator(`${P} .mcell[data-mday="${tom}"]`);
        const a = await src.boundingBox(), c = await to.boundingBox();
        await p.mouse.move(a.x + 40, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + 80, a.y + 20, { steps: 4 }); await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 8 }); await p.mouse.up(); await T(900);
        ok(`${W}: dragging a task with no date onto a day moves it there`, await p.locator(`${P} .mcell[data-mday="${tom}"] .mtk:has-text("Fix the bike light")`).count() === 1, await p.locator('.toast').allInnerTexts().then((x) => x.join('|')));
        const t = p.locator('.toast:not(.is-leaving):has-text("Moved")').last(); await t.locator('button:has-text("Undo")').click(); await T(900);
        ok(`${W}: Undo puts it back with no date`, await p.locator(`${P} .mnone .trw:has-text("Fix the bike light")`).count() === 1);
      }
      await p.click(`${P} [data-lap="month|next"]`); await T(); const t1 = await p.locator(`${P} .mtitle`).innerText(); await p.click(`${P} [data-lap="month|today"]`); await T();
      ok(`${W}: next month and back to today`, t1 !== await p.locator(`${P} .mtitle`).innerText());
      ok(`${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${W}: ran`, false, e.message.split('\n')[0]); await shot('error'); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
