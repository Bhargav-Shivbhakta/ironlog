// Real browser, made-up data (gap 10, 2026-12-24): a third level in a checklist. Indent on a sub-item puts it inside the sub-item above,
// it is drawn one step further in, ticking the sub-item ticks it, and Outdent takes it out again. 390 and 1440 (the laptop page's pane).
// Run: bash tools/ci/lock.sh node features/notes/test/list-depth.js
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
(async () => {
  for (const W of [390, 1440]) {
    const lap = W > 700, { b, p, errs } = await srv({ page: `features/notes/dev.html?widgets=notes:L${lap ? '&lap=1' : ''}`, viewport: { width: W, height: 900 }, touch: !lap, wait: 1500 });
    try {
      await p.waitForFunction(() => window.__notes, null, { timeout: 20000 }); const T = (ms = 700) => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
      const [lid, ids] = await E(async () => { const e = window.__notes.engine, id = (await e.newList({ title: 'Trip', items: ['Trip', 'Bag', 'Toiletries'] })).ids.find((x) => e.headOf(x)), it = (t) => e.itemsOf(id).find((x) => x.t === t).id;
        await e.indent(id, it('Bag')); await e.indent(id, it('Toiletries')); return [id, { bag: it('Bag'), toil: it('Toiletries') }]; });
      await E((x) => window.__notes.widget.show('note', { id: x }), lid); await T();
      await p.click(`[data-act="nt.edit|${lid}|${ids.toil}"].nt-txt`); await T();
      await p.click(`[data-act="nt.indent|${lid}|${ids.toil}"]`); await T(900);
      ok(`${W}: Indent on a sub-item puts it inside the one above`, (await E((x) => window.__notes.engine.itemsOf(x[0]).find((i) => i.id === x[1]).parent, [lid, ids.toil])) === ids.bag);
      ok(`${W}: it is drawn one step further in`, await p.locator('.nt-it.sub2').count() === 1 && await p.locator('.nt-it.sub2').isVisible());
      if (!(await p.locator(`[data-act="nt.outdent|${lid}|${ids.toil}"]`).isVisible())) { await p.click(`[data-act="nt.edit|${lid}|${ids.toil}"].nt-txt`); await T(); }          // still open for editing after Indent
      await p.click(`[data-act="nt.outdent|${lid}|${ids.toil}"]`); await T(900);
      ok(`${W}: Outdent takes it out a level`, (await E((x) => window.__notes.engine.itemsOf(x[0]).find((i) => i.id === x[1]).parent, [lid, ids.toil])) !== ids.bag && await p.locator('.nt-it.sub2').count() === 0);
      await E((x) => window.__notes.engine.indent(x[0], x[1]), [lid, ids.toil]); await T();
      await p.click(`.nt-it [data-act="nt.tick|${lid}|${ids.bag}"]`).catch(async () => { await p.locator(`[data-act^="nt.tick|${lid}|${ids.bag}"]`).first().click(); }); await T(900);
      ok(`${W}: ticking the sub-item ticks what is inside it`, await E((x) => window.__notes.engine.itemsOf(x[0]).find((i) => i.id === x[1]).done, [lid, ids.toil]));
      if (process.env.CI_SHOTS) await p.screenshot({ path: `${process.env.CI_SHOTS}/notes-depth-${W}.png` });
      ok(`${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${W}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
