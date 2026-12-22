#!/usr/bin/env node
// Checks every Diet sheet and the setup (not only the widget at rest): overlap, text >= 13 px, touch targets, scroll, contrast, and the long-content pass (text overflow and clipping).
//   NODE_PATH=$(npm root -g) node features/diet/sheets-check.cjs [--widths 390,820,1440] [--looks precision,almanac,daylight] [--larger] [--long] [--keys] [--dark]
// --long uses ?long=1&many=1 (German-length words, a 45-letter word, 5-digit kcal, 100-row lists). Exit code 1 when anything fails.
const { open } = require('../../tools/test/lib/open'); const R = require('../../tools/test/lib/rules'); const contrast = require('../../tools/test/lib/contrast');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; }, flag = (n) => argv.includes('--' + n);
const only = val('only', ''), widths = val('widths', '390,820,1440').split(',').map(Number), looks = val('looks', 'precision,almanac,daylight').split(','), long = flag('long');
const q = (s) => `[data-act="${s}"]`, sh = ':is(.sheet, .d-page) ';
const menu = [`.widget[data-type="diet"] ${q('d.menu')}`];
const via = (name) => [...menu, sh + q('d.sheet|' + name)];
const VIEWS = [
  ['widget', []], ['day', [`.widget[data-type="diet"] ${q('d.sheet|day')}`]], ['meal', [`.widget[data-type="diet"] .dw-mrow .t`]], ['week', via('week')], ['habits', via('habits')], ['pantry', via('pantry')], ['plan', via('plan')], ['weekly', via('weekly')], ['settings', via('settings')], ['insights', via('insights')],
  ['log', [`.widget[data-type="diet"] ${q('d.sheet|log')}`]], ['log-numbers', [`.widget[data-type="diet"] ${q('d.sheet|log')}`, sh + q('d.l.tab|num')]], ['log-open', [`.widget[data-type="diet"] ${q('d.sheet|log')}`, sh + '[data-act^="d.l.open|f:"]']],
  ['allergy-check', [`.widget[data-type="diet"] ${q('d.sheet|log')}`, '@fill:[data-lq]:peanut', sh + '[data-act^="d.l.log|f:"]']], ['new-food', [`.widget[data-type="diet"] ${q('d.sheet|log')}`, sh + q('d.l.new|scan')]], ['allergies', [...via('settings'), sh + q('d.sheet|allergies')]],
  ...[['library'], ['recipes', 'd.sheet|recipes'], ['foods', 'd.sheet|foods'], ['slots', 'd.sheet|slots'], ['history', 'd.sheet|history'], ['progress', 'd.sheet|progress'], ['goals', 'd.sheet|goals'], ['cook', 'd.sheet|cook'], ['programme', 'd.sheet|programme'], ['backup', 'd.sheet|backup']].map(([n, a]) => ['app-' + n, a ? [...via('library'), sh + q(a)] : via('library')]),
  ['app-recipe-new', [...via('library'), sh + q('d.sheet|recipes'), sh + q('d.a.recipe|'), '@fill:[data-ap="rec.name"]:Chili', sh + '[data-act^="d.a.ri.add|"]', sh + q('d.a.pot')]],
  ['app-recipe-edit', [...via('library'), sh + q('d.sheet|recipes'), sh + ':is([data-act^="d.a.recipe|r-"], [data-act^="d.x.rv|"])', '@opt:[data-act^="d.x.redit|"]']],   // laptop: a recipe's page, then Edit
  ['app-food-new', [...via('library'), sh + q('d.sheet|foods'), sh + q('d.a.food|'), sh + q('d.a.al|allergens|milk')]],
  ['app-slot', [...via('library'), sh + q('d.sheet|slots'), sh + q('d.a.slot|')]],
  ['app-cook-result', [...via('library'), sh + q('d.sheet|cook'), sh + q('d.a.cg.new'), '@fill:[data-ap="cook.guest.name"]:Sam', sh + q('d.a.cg|peanuts'), sh + q('d.a.cg.save'), sh + q('d.a.cgo') + ':visible', sh + '[data-act^="d.a.cr|"]']],
  ['cook-menu', via('cook')], ['yield', via('yield')], ['app-slot-schedule', [...via('library'), sh + q('d.sheet|slots'), sh + q('d.a.slot|'), sh + q('d.a.sch')]],
  ['app-programme-new', [...via('library'), sh + q('d.sheet|programme'), sh + q('d.a.pgnew')]],
  ['low', [`.widget[data-type="diet"] .dw-pan ${q('d.sheet|low')}`]],
];
// the first-run setup (opens on its own with ?setup=0): before we start, steps 1 to 6, the protein rule, pace zones, the allergy question, Why? sheets
const P = '.su-overlay .su-foot .btn--primary', ahead = (n) => (n <= 4 ? Array(n).fill(P) : [P, P, P, P, so('d.sheet|allergies'), sh + q('d.al.none'), sh + q('d.al.done'), ...Array(n - 4).fill(P)]);
const so = (a) => '.su-overlay ' + q(a);
const SETUP = [['setup-before', []], ['setup-why-ask', [so('d.su.why|ask')]], ['setup-1', ahead(1)], ['setup-2', ahead(2)], ['setup-pace-faster', [...ahead(2), '@range:.su-overlay [data-pace]:1']], ['setup-3', ahead(3)], ['setup-4', ahead(4)],
  ['setup-allergy', [...ahead(4), so('d.sheet|allergies')]], ['setup-allergy-picked', [...ahead(4), so('d.sheet|allergies'), sh + q('d.al.tog|peanuts')]], ['setup-5', ahead(5)], ['setup-6', ahead(6)], ['setup-protein-rule', [...ahead(2), '.su-overlay .su-rule:last-of-type']], ['setup-why-protein', [...ahead(2), so('d.su.why|protein')]]];
const overflow = () => { const out = []; const root = document.querySelector('.sheet-body') || document.body;
  for (const el of document.querySelectorAll('.sheet *, .d-page *, .widget *, .su-overlay *')) { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('svg')) continue; const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const host = el.closest('.sheet,.d-page,.widget,.su-overlay'); if (host) { const h = host.getBoundingClientRect(); if (r.right > h.right + 1 && !el.closest('[class*="scroll"]') && cs.position !== 'fixed') out.push('past the right edge: ' + (el.className || el.tagName) + ' "' + (el.textContent || '').trim().slice(0, 30) + '"'); }
    if (el.children.length === 0 && (el.textContent || '').trim()) { if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'visible' && cs.display !== 'inline') out.push('clipped sideways: ' + (el.className || el.tagName) + ' "' + el.textContent.trim().slice(0, 30) + '"'); if (cs.textOverflow === 'ellipsis') out.push('ellipsis hides text: ' + (el.className || el.tagName)); if (cs.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 2) out.push('clipped height: ' + (el.className || el.tagName) + ' "' + el.textContent.trim().slice(0, 30) + '"'); } }
  return out.slice(0, 8); };
(async () => {
  let fails = 0; const page = 'features/diet/dev.html?widgets=diet:L' + (long ? '&long=1&many=1' : '') + (flag('keys') ? '&keys=1' : '') + (flag('partner') ? '&partner=1&hour=12' : '') + (flag('dark') ? '&theme=dark' : '');
  for (const look of looks) for (const W of widths) for (const larger of flag('larger') ? [false, true] : [false]) {
   for (const group of [{ page, views: VIEWS }, { page: page + '&setup=0', views: SETUP }]) {
    const label = look + ' ' + W + (larger ? ' +Larger' : '') + (long ? ' long' : '') + (group.views === SETUP ? ' setup' : ''), r = await open({ page: group.page, look, W, larger }), p = r.p, res = [];
    for (const [name, steps] of group.views) { if (only && !only.split(',').includes(name)) continue;
      await p.evaluate(() => history.replaceState(null, '', location.pathname + location.search)).catch(() => {});   // a page route stays in the address: clear it so the reload starts clean
      await r.reload(); let ok = true;
      for (const s of steps) { try { if (s.startsWith('@range:')) { const i = s.lastIndexOf(':'), sel = s.slice(7, i), v = s.slice(i + 1); await p.locator(sel).first().evaluate((el, x) => { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, v); } else if (s.startsWith('@fill:')) { const i = s.lastIndexOf(':'), sel = s.slice(6, i), v = s.slice(i + 1); await p.locator(sel).first().fill(v); } else if (s.startsWith('@opt:')) { const o = p.locator(s.slice(5)).first(); if (await o.count()) await o.click({ timeout: 3000 }); } else await p.locator(s).first().click({ timeout: 3000 }); await p.waitForTimeout(450); } catch (e) { res.push(`${name}: could not open (${s.slice(0, 50)}) ${process.env.WHY ? String(e.message).slice(0, 700) : ''}`); ok = false; break; } }
      if (!ok) { fails++; continue; }
      if (group.views === SETUP || await p.locator('.d-page').count()) await p.addStyleTag({ content: '.widget,.dev-theme{visibility:hidden}' });   // the widget is under the full-screen setup: not part of what is seen
      if (await p.locator('.sheet').count()) await p.addStyleTag({ content: '[inert],.d-page{visibility:hidden}' });   // what a sheet covers (behind its scrim) is not part of what is seen
      const bad = [];
      for (const [n, f] of [['overlap', () => R.overlap(p)], ['text13', () => R.text13(p)], ['targets', () => R.targets(p)], ['contrast', () => contrast(p)]]) { try { const x = await f(); (x.fails || []).slice(0, 3).forEach((m) => bad.push(n + ': ' + m)); } catch (e) { bad.push(n + ' harness: ' + e.message.split('\n')[0]); } }
      (await p.evaluate(overflow)).forEach((m) => bad.push('overflow: ' + m));
      if (bad.length) { fails++; res.push(`${name}: FAIL`); bad.slice(0, 6).forEach((b) => res.push('   ' + b)); } else res.push(`${name}: pass`);
    }
    if (r.errs.length) { fails++; res.push('JS errors: ' + r.errs.join(' | ')); }
    console.log(label + '\n' + res.map((x) => '  ' + x).join('\n')); await r.b.close();
   }
  }
  console.log(fails ? `RESULT: FAIL (${fails})` : 'RESULT: PASS'); process.exit(fails ? 1 : 0);
})();
