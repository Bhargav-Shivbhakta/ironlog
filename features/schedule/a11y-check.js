// axe (WCAG 2.x A/AA + best practice) and a keyboard pass on a dev page. Used for Schedule and Calendar.
//   NODE_PATH=$(npm root -g) node features/schedule/a11y-check.js "features/schedule/dev.html?widgets=schedule:L" [--widths 390,1440] [--axe path/to/axe.min.js]
// Needs axe-core (npm i axe-core --no-save). The landmark/h1 rules are skipped: they belong to the dev page, not the widget.
const srv = require('../../tools/test/srv'), fs = require('fs');
const argv = process.argv.slice(2), page = argv.find((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--widths' && argv[argv.indexOf(a) - 1] !== '--axe');
const val = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const widths = val('widths', '390,1440').split(',').map(Number);
const axePath = val('axe', null) || (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return '/tmp/axe/node_modules/axe-core/axe.min.js'; } })();
const SKIP = ['landmark-one-main', 'page-has-heading-one', 'region', 'landmark-unique'];
(async () => {
  let bad = 0; const axeSrc = fs.readFileSync(axePath, 'utf8');
  for (const w of widths) for (const look of ['precision', 'almanac', 'daylight']) {
    const url = page + (page.includes('?') ? '&' : '?') + 'look=' + look;
    const r = await srv({ page: url, viewport: { width: w, height: w < 700 ? 844 : 900 }, wait: 1200 }), p = r.p;
    await p.evaluate(axeSrc);
    const res = await p.evaluate(async (skip) => { const x = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } }); return x.violations.filter((v) => !skip.includes(v.id)).map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 2).map((n) => n.target.join(' ') + ' :: ' + (n.html || '').slice(0, 120)) })); }, SKIP);
    // keyboard: tab through every stop; each needs a name and a visible focus ring
    const stops = []; await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });
    for (let i = 0; i < 80; i++) {
      await p.keyboard.press('Tab');
      const s = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e), name = (e.getAttribute('aria-label') || e.innerText || e.getAttribute('title') || e.value || '').trim(); const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none'); return { id: e.tagName + '|' + (e.getAttribute('data-act') || e.id || ''), name, ring }; });
      if (!s) break; if (stops.length && stops[0].id === s.id && i > 2) break; stops.push(s);
    }
    const noName = stops.filter((s) => !s.name), noRing = stops.filter((s) => !s.ring);
    // Enter on a row opens its sheet, Tab stays inside it, Escape closes and focus comes back
    let sheet = 'n/a';
    const row = await p.$('.rowbtn, [data-act^="c.item"], [data-act*=".open|"]');
    if (row) {
      await row.focus(); const before = await p.evaluate(() => document.activeElement.getAttribute('data-act')); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
      const open = await p.evaluate(() => { const d = document.querySelector('[role=dialog],.sheet,dialog[open]'); return !!d && d.contains(document.activeElement); });
      let inside = true; for (let i = 0; i < 25; i++) { await p.keyboard.press('Tab'); inside = inside && await p.evaluate(() => { const d = document.querySelector('[role=dialog],.sheet,dialog[open]'); return !d || d.contains(document.activeElement); }); }
      await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      const back = await p.evaluate(() => { const d = document.querySelector('[role=dialog][open],.sheet.open,dialog[open]'); return { closed: !d || getComputedStyle(d).display === 'none' || d.hidden, act: (document.activeElement && document.activeElement.getAttribute('data-act')) || '' }; });
      sheet = `opens=${open} focusStaysInside=${inside} closes=${back.closed} focusBack=${back.act === before}`;
      if (!open || !inside || !back.closed) bad++;
    }
    // Schedule: the Automations sheet (axe, and no "undefined" anywhere in its text or switch names)
    let am = '';
    if (/schedule/.test(page) && await p.$('[data-act="s.menu|more"]')) {
      await p.click('[data-act="s.menu|more"]').catch(() => {}); await p.click('.cm-menu [data-act="s.am.open"]').catch(() => {}); await p.waitForTimeout(600);
      const sheet = await p.evaluate(async (skip) => { const sh = document.querySelector('.sheet'); if (!sh) return { none: true }; const x = await axe.run(sh, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } }); const names = [...sh.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')); return { v: x.violations.filter((v) => !skip.includes(v.id)).map((v) => v.id), undef: /undefined/.test(sh.innerText + names.join(' ')) }; }, SKIP);
      am = sheet.none ? 'sheet did not open' : `axe ${sheet.v.length}${sheet.v.length ? ' (' + sheet.v.join(',') + ')' : ''}, undefined text: ${sheet.undef}`;
      if (sheet.none || sheet.v.length || sheet.undef) bad++;
    }
    if (res.length || noName.length || noRing.length) bad++;
    console.log(`${res.length || noName.length || noRing.length ? 'FAIL' : 'PASS'}  ${w}px ${look}: axe ${res.length} violations; ${stops.length} tab stops, ${noName.length} unnamed, ${noRing.length} without focus ring; sheet: ${sheet}${am ? '; automations: ' + am : ''}`);
    res.forEach((v) => console.log('   axe ' + v.id + ' (' + v.impact + ') x' + v.n + ' ' + v.sample.join(' | ')));
    noName.slice(0, 5).forEach((s) => console.log('   unnamed ' + s.id)); noRing.slice(0, 5).forEach((s) => console.log('   no ring ' + s.id + ' ' + s.name));
    if (r.errs && r.errs.length) { bad++; console.log('   JS errors: ' + r.errs.slice(0, 3).join(' | ')); }
    await r.b.close();
  }
  process.exit(bad ? 1 : 0);
})();
