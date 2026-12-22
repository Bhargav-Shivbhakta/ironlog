#!/usr/bin/env node
// The ui-check rules (13px text, targets, overlap, sideways scroll, contrast), plus keyboard reach and control names, on every Grocery sheet (phone) and laptop page, in light and dark, on the
// family dev page's made-up data.  node tools/test/grocery-sheets-check.js [--themes light,dark] [--looks a,b,c] [--widths 390,820,1440] [--larger] [--only list,shop]
// Dark is the kit's reserved dark scope (?theme=dark).
const { open } = require('./lib/open'), R = require('./lib/rules'), contrast = require('./lib/contrast');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const themes = val('themes', 'light,dark').split(','), looks = val('looks', 'precision,almanac,daylight').split(','), widths = val('widths', '390,820,1440').split(',').map(Number);
const SHEETS = ['list', 'item', 'add', 'pantry', 'shop', 'finish', 'more', 'settings', 'history', 'insights', 'prices', 'products', 'product', 'starter', 'scan', 'receipt', 'ai', 'subs', 'offers', 'photo', 'cook', 'weight',
  'family', 'onway', 'links', 'quickadd', 'automations', 'send', 'kroger', 'smart', 'staples', 'cycle', 'stores', 'useup', 'lunch', 'cappaste', 'capcheck', 'helper', 'browse', 'near'];
const PAGES = ['list', 'shop', 'meals', 'staples', 'pantry', 'cook', 'family', 'automations', 'add', 'send', 'finish', 'prices', 'history', 'insights', 'settings', 'products', 'stores'];
// keyboard and screen reader (LAUNCH A6): every action sits on something Tab reaches, and every control has a name
const access = (p) => p.evaluate(() => {
  const out = [], seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[inert],[aria-hidden="true"]');
  for (const e of document.querySelectorAll('.sheet [data-act], .g-page [data-act], .g-lap [data-act]')) if (seen(e) && !e.matches('.lscrim,.ldim,button,a[href],input,select,textarea,summary,[tabindex]') && !e.querySelector('button,a[href],input')) out.push('no keyboard: ' + e.dataset.act);
  for (const e of document.querySelectorAll(':is(.sheet,.g-page,.g-lap) :is(button,a[href],input:not([type="hidden"]),select,textarea)')) {
    const by = e.getAttribute('aria-labelledby'), name = e.getAttribute('aria-label') || (by && by.split(' ').map((i) => (document.getElementById(i) || {}).textContent || '').join('')) || (e.labels && [...e.labels].map((l) => l.textContent).join('')) || (e.matches('input,select,textarea') ? '' : e.textContent) || e.title;
    if (seen(e) && !String(name || '').trim()) out.push('no name: ' + (e.dataset.act || e.dataset.in || e.dataset.chg || e.id || e.className));
  }
  return out;
});
const only = val('only') && val('only').split(',');
(async () => {
  let fails = 0, seen = 0; const found = new Map();
  for (const theme of themes) for (const look of looks) for (const W of widths) for (const larger of argv.includes('--larger') ? [false, true] : [false]) {
    const r = await open({ page: 'features/grocery/family-dev.html?theme=' + theme, look, W, larger }), p = r.p, label = `${theme} ${look} ${W}${larger ? ' +Larger' : ''}`;
    await p.waitForFunction(() => window.__family, null, { timeout: 15000 });
    await p.evaluate(async () => { const w = window.__grocery; for (const n of ['receipts', 'ai', 'offers', 'photo']) { try { await w.dev.services.setToggle(n, true); } catch { /* not there */ } } await w.widget.ready(); });
    const skipped = [];
    const names = (W > 700 ? PAGES.map((n) => 'page:' + n).concat(SHEETS.filter((n) => !PAGES.includes(n))) : SHEETS).filter((n) => !only || only.includes(n.replace('page:', '')));
    for (const name of names) {
      const res = [];
      try {
        await p.evaluate(async (name) => {
          const w = window.__grocery, g = w.dev.engine;
          if (name.startsWith('page:')) return w.widget.route({ name: 'grocery-' + name.slice(5) });
          const items = await g.linesOf(await g.activeWeek()), products = await g.products();
          await w.widget.show(name, name === 'item' ? (items[0] || {}).id : name === 'product' || name === 'subs' ? (products[0] || {}).id : name === 'cycle' ? 'new' : undefined);
        }, name);
        await p.waitForTimeout(400);
        const up = await p.evaluate(() => !!document.querySelector('.sheet, .g-lap, .g-page'));
        if (!up) { skipped.push(name); continue; }           // no screen came up: listed at the end of the run
        seen++;
        for (const [rule, f] of [['scroll', R.scroll], ['text13', R.text13], ['targets', R.targets], ['overlap', R.overlap]]) for (const x of (await f(p)).fails) res.push(rule + ': ' + x);
        for (const x of (await contrast(p)).fails || []) res.push('contrast: ' + x);
        for (const x of await access(p)) res.push('access: ' + x);
        const wide = await p.evaluate(() => [...document.querySelectorAll('.sheet-body, .lbody, .g-page .sheet-body')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' ' + e.scrollWidth + '>' + e.clientWidth));
        for (const x of wide) res.push('sideways: ' + x);
      } catch (e) { res.push('harness: ' + e.message.split('\n')[0].slice(0, 160)); }
      for (const x of res) { const k = name + ' | ' + x; if (!found.has(k)) { found.set(k, []); console.log('found: ' + k + '  [' + label + ']'); } found.get(k).push(label); fails++; }
      await p.evaluate(async () => { const w = window.__grocery; if (document.querySelector('.g-lap')) await w.widget.route({ name: 'grocery' }); }).catch(() => {});
      for (let i = 0; i < 3 && (await p.$('.sheet:not(.is-leaving)')); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(350); }
      await p.waitForFunction(() => !document.querySelector('.sheet, .g-page'), null, { timeout: 4000 }).catch(async () => { await p.reload(); await p.waitForTimeout(1500); await r.apply(); await p.evaluate(() => window.__grocery.widget.ready()); });
    }
    if (r.errs.length) { fails++; found.set('js | ' + r.errs.join(' | ').slice(0, 300), [label]); }
    await r.b.close(); console.log("done " + label + (skipped.length ? " · no screen: " + skipped.join(", ") : ""));
  }
  for (const [k, where] of found) console.log(`FAIL ${k}  [${where.length}x, e.g. ${where[0]}]`);
  console.log(`${seen} screens checked; ${found.size ? 'RESULT: FAIL (' + found.size + ' different findings)' : 'RESULT: PASS'}`); process.exit(fails ? 1 : 0);
})();
