#!/usr/bin/env node
// Training core jobs with REAL pointer clicks and a tap count.
//   node tools/test/training-taps.js <jobs.json> --page "app/index.html?widgets=training:L" [--widths 390,820,1440] [--looks precision,almanac,daylight] [--max-daily 2] [--max-weekly 3]
// Each job starts from a fresh Today: the address hash is dropped, unless the job says "keepHash": true (it then starts on the --page hash, e.g. #grocery-list).
// A click is one tap; typing is not; a click marked "setup" is a prerequisite and is not counted.
// FAILS when a job breaks, when the clicks it needed differ from its stated "taps", or when a daily job needs more than --max-daily taps.
const fs = require('fs'); const T = require('./lib/taps'); const { open } = require('./lib/open');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const file = argv.find((a, i) => !a.startsWith('--') && !['page', 'widths', 'looks', 'max-daily', 'max-weekly'].includes((argv[i - 1] || '').slice(2)));
const jobs = JSON.parse(fs.readFileSync(file, 'utf8')), page = val('page', 'app/index.html?widgets=training:L'), widths = val('widths', '390,1440').split(',').map(Number), looks = val('looks', 'precision').split(',');
const MAXD = +val('max-daily', 2), MAXW = +val('max-weekly', 3), V = !!process.env.V;
const css = (s) => /^(css=|text=|xpath=|[.#\[]|[a-z][\w-]*[.#\[:>])/i.test(s) || /\s>\s/.test(s);
const loc = (p, s) => (css(s) ? p.locator(s).first() : p.locator('button,a,[role=button],[role=radio],[data-act],label,summary').filter({ hasText: s }).first());
const any = (p, s) => (css(s) ? p.locator(s).first() : p.getByText(s).first());
// Ready = what the job needs is there, checked, never a fixed wait: the widget is on screen, the full Training app is asked for (the first screen is drawn from the peek,
// which does not set window.__training) and has its day, and the widget body says ready.
async function ready(p, page) {
  if (/^app\/.*(todo)/.test(page)) {                          // a real door: the widget draws from its peek first, then the full app comes in
    await p.locator('.widget[data-type="todo"]').first().scrollIntoViewIfNeeded({ timeout: 10000 }).catch(() => {});       // Today draws a widget when it is on screen
    await p.locator('.widget[data-type="todo"][data-state="ready"]').first().waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
    for (let i = 0; i < 30; i++) {                                     // the shell may redraw and drop the scroll: ask again until the add box is there
      if (await p.evaluate(() => !!document.querySelector(innerWidth > 700 && /app\/todo\//.test(location.pathname) ? '.td-lap [data-act^="td.new|"]' : '.widget[data-type="todo"] [data-act^="td.new|"]'))) return;
      await p.locator('.widget[data-type="todo"]').first().scrollIntoViewIfNeeded({ timeout: 1000 }).catch(() => {}); await p.waitForTimeout(500);
    }
    return;
  }
  if (!/training/i.test(page)) return p.waitForTimeout(300);   // only a Training page has these to wait for; elsewhere every wait ran out (about a minute a job)
  const w = p.locator('.widget[data-type="training"]').first();
  await w.waitFor({ state: 'attached', timeout: 15000 }).catch(() => {}); await w.scrollIntoViewIfNeeded().catch(() => {});
  await p.evaluate(async () => { const r = window.__today && window.__today.registry; if (r && r.upgrade) await r.upgrade('training'); }).catch(() => {});
  await p.waitForFunction(() => window.__training && window.__training.model.state && document.querySelector('.widget[data-type="training"][data-state="ready"]'), null, { timeout: 15000 }).catch(() => {});
}
(async () => {
  let fails = 0; const rows = [];
  // a job whose widths none of --widths covers (a laptop job asked for at 390 only, as tapcount-all.js plans one width per file) still runs, once,
  // at 1440 (minWidth) or 390 (maxWidth): a SKIP alone would leave the job uncounted
  const fits = (j, W) => !((j.minWidth && W < j.minWidth) || (j.maxWidth && W > j.maxWidth)), extra = [];
  for (const j of jobs) if (!widths.some((W) => fits(j, W))) { const W = j.minWidth ? Math.max(1440, j.minWidth) : Math.min(390, j.maxWidth || 390); if (!widths.includes(W) && !extra.includes(W)) extra.push(W); }
  for (const look of looks) for (const W of [...widths, ...extra]) {
    const r = await open({ page, look, W, larger: false }); const p = r.p; let n = 0;
    for (const j of jobs) {
      // a job can name its own page ("page") and the widths it is for ("minWidth", "maxWidth"): the laptop jobs run on the Training door at 701 px and up
      if (extra.includes(W) && widths.some((x) => fits(j, x))) continue;      // an added width runs only the jobs that had no width
      if (!fits(j, W)) { rows.push(`SKIP ${look} ${W} | ${j.name} | not for this width`); if (V) console.log(rows[rows.length - 1]); continue; }
      const pg = j.page || page;
      if (!T.chained(j)) { await p.evaluate(async (hash) => { try { history.replaceState(null, '', location.pathname + location.search + hash); localStorage.clear(); sessionStorage.clear(); for (const d of (indexedDB.databases ? await indexedDB.databases() : [])) indexedDB.deleteDatabase(d.name); } catch (e) { /* none */ } }, j.keepHash && pg.includes('#') ? pg.slice(pg.indexOf('#')) : '').catch(() => {}); if (p.url().replace(/[?#].*$/, '') === 'http://hub.test/' + pg.replace(/[?#].*$/, '') && p.url().includes(pg.replace(/#.*$/, ''))) await r.reload(); else { await p.goto('http://hub.test/' + pg); await p.waitForTimeout(1200); await r.apply(); } } await ready(p, pg); let taps = 0, err = null;
      try {
        for (const s of j.steps) {
          if (s.click != null) { const l = loc(p, s.click); await l.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {}); await l.click({ timeout: 3000 }); await p.waitForTimeout(250); if (T.isTap(s)) taps++; }
          else if (s.type) { const l = loc(p, s.type[0]); await l.click({ timeout: 3000 }); await p.keyboard.press('Control+A'); await p.keyboard.type(s.type[1], { delay: 20 }); await p.waitForTimeout(100); }
          else if (s.fill) { await loc(p, s.fill[0]).fill(s.fill[1], { timeout: 3000 }); await p.waitForTimeout(100); }
          else if (s.select) { await loc(p, s.select[0]).selectOption(String(s.select[1]), { timeout: 3000 }); await p.waitForTimeout(150); if (!s.setup && !s.undo) taps++; }      // a choice in a list is one tap
          else if (s.expect != null) await any(p, s.expect).waitFor({ state: 'visible', timeout: 2500 });
          else if (s.toast) { const c = await require('./lib/toast').cover(p); if (c.length) throw new Error(c[0]); }
          else if (s.wait) await p.waitForTimeout(s.wait);
          else if (s.noclip) { const c = await require('./lib/noclip')(p, s.noclip); if (c.length) throw new Error(c.join('; ')); }
          else throw new Error('unknown step');
        }
        if (taps !== j.taps) err = `real taps ${taps}, declared ${j.taps}`;
        else if (j.daily && taps > MAXD) err = `daily job needs ${taps} taps (max ${MAXD}); declared ${j.taps}`;
        else if (!j.once && taps > MAXW) err = `weekly job needs ${taps} taps (max ${MAXW}); declared ${j.taps}`;
      } catch (e) { err = e.message.split('\n')[0].slice(0, 140); }
      if (err) fails++; rows.push(`${err ? 'FAIL' : 'PASS'} ${look} ${W} | ${j.daily ? 'daily ' : 'weekly'} ${taps} tap${taps === 1 ? ' ' : 's'} | ${j.name}${err ? ' | ' + err : ''}`);
      if (err || V) console.log(rows[rows.length - 1]); n++;
    }
    if (r.errs.length) { fails++; console.log(`FAIL ${look} ${W} | JS errors: ${r.errs.join(' | ')}`); }
    await r.b.close();
  }
  const ran = rows.filter((x) => !x.startsWith('SKIP')), total = ran.length, bad = ran.filter((x) => x.startsWith('FAIL')).length, daily = jobs.filter((j) => j.daily).length;
  console.log(`${path()}: ${total} job runs, ${total - bad} passed, ${bad} failed; ${jobs.length} jobs (${daily} daily, max ${Math.max(...jobs.filter((j) => j.daily).map((j) => j.taps))} taps; ${jobs.length - daily} weekly, max ${Math.max(...jobs.filter((j) => !j.daily && !j.once).map((j) => j.taps), 0)} taps)`);
  process.exit(fails ? 1 : 0);
  function path() { return file.replace(/^.*\//, ''); }
})();
