// Real browser, made-up data: the note sheet's Font and List style are kit selects, and while the partner's lists are on screen nothing creates one.
const srv = require('../../../tools/test/srv'), contrast = require('../../../tools/test/lib/contrast'), R = require('../../../tools/test/lib/rules');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const sheet = '.sheet.wsheet:not(.is-leaving)', SHOTS = process.env.CI_SHOTS || process.env.SHOTS || '';
const CREATE = /^nt\.(new|tpl\||add\||lapnew|importfiles)|new list/i;
(async () => {
  for (const [W, theme, large] of [[390, 'light', 0], [390, 'dark', 1], [1440, 'light', 0], [1024, 'dark', 1]]) {
    const lap = W > 700, tag = `${W} ${theme}${large ? ' Larger' : ''}`;
    const { b, p, errs } = await srv({ page: `features/notes/dev.html?widgets=notes:L&keys=1&theme=${theme}${lap ? '&lap=1' : ''}`, viewport: { width: W, height: 900 }, touch: !lap, wait: 1500 });
    try {
      await p.evaluate(([t, l]) => { if (t === 'dark') document.documentElement.dataset.theme = 'dark'; if (l) document.documentElement.dataset.textSize = 'large'; }, [theme, large]);
      if (lap) { await p.click('.nt-lap [data-act="nt.laptab|notes"]'); await p.waitForTimeout(500); await p.click('.nt-lap .ncard >> nth=0'); }
      else { await p.click('.widget [data-act="nt.search"]'); await p.click(`${sheet} [data-act^="nt.pick|"]:has(.row-title:text-is("Ideas"))`); await p.click(`${sheet} .nt-ed`); }   // the toolbar shows while editing
      const sel = lap ? '.nt-lap select.nl-select' : `${sheet} .nt-fmtbar select`;
      await p.waitForSelector(sel); await p.waitForTimeout(700);
      const s = await p.locator(sel).evaluateAll((x) => x.map((e) => ({ kit: e.matches('.input.select') && !!e.closest('.select-wrap').querySelector('.chev'), h: e.getBoundingClientRect().height, cut: e.scrollWidth > e.clientWidth + 1 })));
      ok(`${tag}: Font and List style are kit selects`, s.length === 2 && s.every((x) => x.kit && x.h >= (lap ? 32 : 43.5) && !x.cut), JSON.stringify(s));
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/notes-select-${W}-${theme}.png` });
      await p.evaluate(require('../../../tools/test/lib/inpage'));
      const bad = [...(await contrast(p)).fails, ...(await R.targets(p)).fails, ...(await R.scroll(p)).fails];
      ok(`${tag}: note open, contrast, targets, no sideways scroll`, !bad.length, bad.slice(0, 4).join('; '));
      // the partner's screen
      if (!lap) { await p.click(`${sheet} [aria-label="Close"]`); await p.waitForTimeout(600); await p.click('.widget [data-act^="nt.menu|more"]'); await p.click('[role="menuitem"]:has-text("Notes settings")'); } else await p.keyboard.press('Control+Comma');
      await p.waitForSelector(sheet); await p.waitForTimeout(500); await p.locator(`${sheet} label:has-text("Switch person") input, ${sheet} [data-act*="switchPerson"]`).first().click(); await p.waitForTimeout(600); await p.click(`${sheet} [aria-label="Close"]`); await p.waitForTimeout(800);
      if (lap) await p.click('.nt-lap .nl-who [data-act$="|sam"]'); else { await p.click('.widget [data-act="nt.menu|person"]'); await p.click('[role="menuitem"]:has-text("Sam")'); }
      await p.waitForTimeout(1200);
      const offered = () => p.evaluate((re) => [...document.querySelectorAll('button,label,input')].filter((e) => e.getClientRects().length).map((e) => e.dataset.act || e.dataset.chg || e.getAttribute('aria-label') || '').filter((t) => new RegExp(re, 'i').test(t)), CREATE.source);
      let o = await offered(); ok(`${tag}: partner view offers nothing that creates`, !o.length, o.join(', '));
      if (lap) { await p.click('.nt-lap [data-act="nt.laptab|templates"]'); await p.waitForTimeout(600); o = await offered(); ok(`${tag}: partner view, templates have no Use`, !o.length, o.join(', ')); }
      else { await p.click('.widget [data-act="nt.search"]'); await p.waitForSelector(sheet); await p.waitForTimeout(500); o = await offered(); ok(`${tag}: partner view, All sheet has no New`, !o.length, o.join(', ')); }
    } catch (e) { ok(tag + ' run', false, e.message.split('\n').slice(0, 5).join(' | ')); }
    ok(tag + ' no errors', !errs.length, errs.slice(0, 3).join(' | ')); await b.close();
  }
  console.log('TOTAL FAIL ' + fails); process.exit(fails ? 1 : 0);
})();
