// Opens every Schedule sheet on the dev page and fails when any shows "NaN", "undefined" or "[object" in its text or control names, or throws a JS error.
//   NODE_PATH=$(npm root -g) node features/schedule/sheet-sweep.js [--widths 390,1440]
const srv = require('../../tools/test/srv');
const argv = process.argv.slice(2), widths = (argv.includes('--widths') ? argv[argv.indexOf('--widths') + 1] : '390,1440').split(',').map(Number);
const MENU = ['week.open', 'tl.open|0', 'ft.open', 'day.open', 'bt.open', 'gt.open', 'rt.open', 'cat.open', 'am.open', 'sh.open', 'ins.open', 'set.open'];
const DIRECT = ['add.open', 'srch.open', 'rp.open', 'rv.open|morning', 'rv.open|evening', 'sumline'];
const BAD = /\bNaN\b|undefined|\[object|\bnull\b/;
const read = () => { const sh = document.querySelector('.sheet'); if (!sh) return null; return (sh.innerText || '') + ' ' + [...sh.querySelectorAll('[aria-label],[placeholder],[title]')].map((e) => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('placeholder') || '') + ' ' + (e.getAttribute('title') || '')).join(' ') + ' ' + [...sh.querySelectorAll('input,textarea')].map((e) => e.value).join(' '); };
(async () => {
  let bad = 0;
  for (const w of widths) for (const q of ['', '&travel=1', '&empty=1', '&long=1', '&time=06:50']) {
    const r = await srv({ page: 'features/schedule/dev.html?widgets=schedule:L' + q, viewport: { width: w, height: 900 }, wait: 1300 }), p = r.p, out = [];
    const check = async (name) => { await p.waitForTimeout(500); const t = await p.evaluate(read); if (t == null) { out.push(name + ': no sheet'); return; } const m = BAD.exec(t); if (m) out.push(name + ': "' + m[0] + '" in ' + JSON.stringify(t.slice(Math.max(0, m.index - 30), m.index + 30))); await p.keyboard.press('Escape'); await p.waitForTimeout(300); };
    if (q === '&travel=1') { await p.click('[data-act="s.menu|more"]').catch(() => {}); await p.click('.cm-menu [data-act="s.set.open"]').catch(() => {}); await p.waitForTimeout(600); const has = await p.evaluate(() => !!document.querySelector('.sheet [data-act^="s.set.travel"]')); if (!has) out.push('travel pass: the Travel switch is not shown, so the pass checks nothing extra'); await p.keyboard.press('Escape'); }
    for (const a of MENU) { await p.click('[data-act="s.menu|more"]').catch(() => {}); const el = await p.$(`.cm-menu [data-act="s.${a}"]`); if (!el) { out.push(a + ': no menu item'); await p.keyboard.press('Escape'); continue; } await el.click().catch(() => {}); await check(a); }
    for (const a of DIRECT) { const sel = a === 'sumline' ? '.sumline' : `.widget[data-type="schedule"] [data-act="s.${a}"]`; const el = await p.$(sel); if (!el) continue; await el.click().catch(() => {}); await check(a); }
    const row = await p.$('.widget[data-type="schedule"] .wl:not(.ev) .rowbtn'); if (row) { await row.click().catch(() => {}); await check('block sheet'); }
    // a task (edit form) and the week grid
    await p.keyboard.press('Escape'); await p.click('.widget[data-type="schedule"] .sumline').catch(() => {}); await p.waitForTimeout(500); const tn = await p.$('.sheet [data-act^="s.tk.open|"]'); if (tn) { await tn.click().catch(() => {}); await check('task sheet'); } await p.keyboard.press('Escape');
    await p.click('[data-act="s.menu|more"]').catch(() => {}); await p.click('.cm-menu [data-act="s.week.open"]').catch(() => {}); await p.waitForTimeout(500); await p.click('.sheet [data-act="s.week.mode|grid"]').catch(() => {}); await check('week grid'); await p.keyboard.press('Escape');
    // routine editor: a block and the starter list
    await p.click('[data-act="s.menu|more"]').catch(() => {}); await p.click('.cm-menu [data-act="s.rt.open"]').catch(() => {}); await p.waitForTimeout(400);
    for (const sel of ['.sheet [data-act^="s.rt.edit|"]', '.sheet [data-act="s.rt.new"]', '.sheet [data-act="s.rt.starter"]']) { const el = await p.$(sel); if (!el) continue; await el.click().catch(() => {}); await p.waitForTimeout(400); const t = await p.evaluate(read), m = t && BAD.exec(t); if (m) out.push('routine ' + sel + ': "' + m[0] + '"'); }
    if ((r.errs || []).length) out.push('JS errors: ' + r.errs.slice(0, 2));
    console.log(`${out.length ? 'FAIL' : 'PASS'}  ${w}px ${q || 'default'} ${out.slice(0, 5).join(' | ')}`); if (out.length) bad++; await r.b.close();
  }
  process.exit(bad ? 1 : 0);
})();
