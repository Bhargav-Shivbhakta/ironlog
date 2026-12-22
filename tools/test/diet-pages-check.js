// Diet's own pages and new tools, through ui-check's rules (overlap/clipping, text size, targets, sideways scroll, contrast, JS errors).
//   node tools/test/diet-pages-check.js [--page app/diet/index.html] [--look precision] [--widths 390,820,1024,1440] [--themes light,dark] [--larger 0,1]
// Screens that fail are saved to $CI_SHOTS (or /tmp/diet-pages-shots).
const fs = require('fs'), path = require('path');
const { open } = require('./lib/open'), R = require('./lib/rules'), contrast = require('./lib/contrast');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const PAGE = arg('page', 'app/diet/index.html'), LOOK = arg('look', 'precision'), SHOTS = process.env.CI_SHOTS || '/tmp/diet-pages-shots';
const list = (k, d) => arg(k, d).split(',');
const act = async (p, a, wait = 900) => { await p.evaluate((x) => { const b = document.createElement('button'); b.dataset.act = x; document.body.append(b); b.click(); b.remove(); }, a); await p.waitForTimeout(wait); };
const top = '.sheet:not(.is-leaving) .sheet-body, .d-page .d-main, .d-page .d-cols';
const PASTE = '200 g red lentils\n1 1/2 cups rice\n2 onions\n1 tbsp olive oil\na handful of something nobody has';
// [name, what to do, laptop only]
const VIEWS = [
  ['day', (p) => act(p, 'd.sheet|dayp'), true], ['meals', (p) => act(p, 'd.sheet|mealsp'), true], ['recipes', (p) => act(p, 'd.sheet|recipes')],
  ['recipe', async (p) => { await act(p, 'd.sheet|recipes'); const c = await p.$('.dk-rcp'); if (!c) return 'skip'; await c.click(); await p.waitForTimeout(900); }, true],
  ['cook', (p) => act(p, 'd.sheet|cook', 1400)],
  ['cooking', async (p) => { await act(p, 'd.sheet|cook', 1400); const b = await p.$('[data-act="d.x.cstart"]'); if (!b) return 'skip'; await b.click(); await p.waitForTimeout(900); }, true],
  ['progress', (p) => act(p, 'd.sheet|progress', 1400)], ['progress-year', async (p) => { await act(p, 'd.sheet|progress', 1400); await act(p, 'd.a.range|365', 1400); }],
  ['nutrients', (p) => act(p, 'd.sheet|nutrients')], ['fasting', (p) => act(p, 'd.sheet|fasting')], ['meds', (p) => act(p, 'd.sheet|meds')],
  ['import', (p) => act(p, 'd.sheet|importer')],
  ['import-check', async (p) => { await act(p, 'd.sheet|importer'); const t = await p.waitForSelector('textarea[data-mo="imp.text"]', { timeout: 8000 }).catch(() => null); if (!t) return 'skip'; await t.fill(PASTE); await act(p, 'd.x.iread'); }],
  ['report', (p) => act(p, 'd.sheet|report', 1400)], ['log', (p) => act(p, 'd.sheet|log')], ['settings', (p) => act(p, 'd.sheet|settings')],
];
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  let bad = 0, screens = 0; const seen = new Map();
  for (const W of list('widths', '390,820,1024,1440').map(Number)) for (const theme of list('themes', 'light,dark')) for (const large of list('larger', '0,1').map(Number)) {
    const tag = `${LOOK} ${W} ${theme}${large ? ' larger' : ''}`;
    for (const [name, go, wideOnly] of VIEWS) {
      if (wideOnly && W <= 700) continue;
      const r = await open({ page: PAGE, look: LOOK, W, larger: !!large }), p = r.p, fails = [];
      try {
        await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
        await p.waitForSelector('.widget[data-type="diet"] [data-act^="d."], .d-page', { state: 'attached', timeout: 30000 }); await p.waitForTimeout(600);
        if ((await go(p)) === 'skip') { console.log(`${tag} | ${name} | not reachable`); await r.b.close(); continue; }
        screens++;
        // what a Diet page covers completely (inert) is not on screen; ui-check's overlap rule only knows sheets as a cover, so hide it
        await p.evaluate(() => { for (const e of document.querySelectorAll('[inert]')) e.style.visibility = 'hidden'; });
        for (const [k, f] of [['overlap', R.overlap], ['text13', R.text13], ['targets', R.targets], ['scroll', R.scroll]]) for (const x of (await f(p)).fails) fails.push(k + ': ' + x);
        const wide = await p.evaluate((q) => { const e = [...document.querySelectorAll(q)].pop(); return e ? e.scrollWidth - e.clientWidth : 0; }, top);
        if (wide > 1) fails.push('scroll: the page body is ' + wide + 'px wider than its box');
        for (let i = 0; i < 8; i++) {                                   // contrast of each screenful of the view, not only the first
          for (const x of (await contrast(p)).fails) fails.push('contrast: ' + x);
          if (!(await p.evaluate(([q, n]) => { const all = [...document.querySelectorAll(q)].filter((e) => e.scrollHeight > e.clientHeight + 4), e = all.pop(); if (!e) return false; const was = e.scrollTop; e.scrollTop = was + e.clientHeight * 0.8; return e.scrollTop > was + 4; }, [top, i]))) break;
          await p.waitForTimeout(200);
        }
      } catch (e) { fails.push('harness: ' + e.message.split('\n')[0]); }
      for (const x of r.errs) fails.push('js: ' + x);
      const uniq = [...new Set(fails)];
      if (uniq.length) {
        bad++; console.log(`${tag} | ${name} | FAIL ${uniq.length}`);
        for (const x of uniq.slice(0, 8)) { console.log('    ' + x); seen.set(name + ' | ' + x, (seen.get(name + ' | ' + x) || 0) + 1); }
        await p.screenshot({ path: path.join(SHOTS, `${name}-${tag.replace(/ /g, '-')}.png`) }).catch(() => {});
      }
      await r.b.close();
    }
  }
  console.log('\nDistinct failures:'); for (const [k, n] of seen) console.log(`  ${n}x ${k}`);
  console.log(`RESULT: ${bad ? 'FAIL' : 'PASS'} (${bad} of ${screens} screens fail)`); process.exit(bad ? 1 : 0);
})();
