#!/usr/bin/env node
// The Training laptop page (features/training/laptop.js, design/laptop-pages-b.html training-*) in the Training door, beside the Hub sidebar: every tab and
// view, the More menu and the side sheets it opens, with the layout, text size, target and contrast checks, and a screenshot of each state.
//   node tools/test/training-laptop-check.js [--widths 1440,1280,1024] [--themes light,dark] [--larger] [--reduced] [--only today,progress] [--shots dir]
// --reduced: prefers-reduced-motion; the exercise demos must then be stills (no <animate> on the page).
// The door mounts the page through doors/app-entry.js (LAPTOP.training); until that line is in, this script mounts it the same way the door does.
const { open } = require('./lib/open'); const R = require('./lib/rules'); const contrast = require('./lib/contrast'); const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; }, flag = (n) => argv.includes('--' + n);
const widths = val('widths', '1440,1280,1024').split(',').map(Number), themes = val('themes', 'light,dark').split(','), only = val('only', '') ? val('only', '').split(',') : null;
const shots = val('shots', process.env.CI_SHOTS || ''); if (shots) fs.mkdirSync(shots, { recursive: true });
const MOUNT = async () => {          // as doors/app-entry.js does for an app with a laptop page: make the screen once, put it back whenever the shell redraws the landing
  const handle = await window.__today.registry.ensure('training'), root = document.getElementById('app-root');
  if (!window.__lapEl) { const el = document.createElement('div'); el.className = 'door-screen lpage'; el.dataset.app = 'training'; window.__lapEl = el; }
  const place = () => { const wrap = root.querySelector('.wgrid-wrap[data-app-page]'); if (wrap && !wrap.contains(window.__lapEl)) wrap.replaceChildren(window.__lapEl); document.documentElement.dataset.laptopPage = 'training'; };
  place(); new MutationObserver(place).observe(root, { childList: true });
  if (!window.__lap) { const { mountLaptop } = await import('/features/training/laptop.js'); window.__lap = await mountLaptop(window.__lapEl, { handle, tab: 'today' }); }
};
const STEPS = [
  ['today', async (p) => p.evaluate(() => window.__lap.go('today'))],
  ['today more menu', async (p, c) => c('[data-lp-more]')],
  ['about this exercise (demo)', async (p, c) => { await p.keyboard.press('Escape'); await c('.door-screen [data-tl^="info|"]'); await p.waitForSelector('.sheet .trdemo', { timeout: 8000 }); }],
  ['detail', async (p, c) => { await p.keyboard.press('Escape'); await p.waitForTimeout(400); await c('.door-screen [data-tl^="detail|"]'); await p.waitForSelector('.door-screen .trdemo', { timeout: 8000 }); }],
  ['progress training', async (p, c) => { await p.evaluate(() => window.__lap.go('progress')); }],
  ['progress body', async (p, c) => c('[data-tl="show|body"]')],
  ['progress food', async (p, c) => c('[data-tl="show|food"]')],
  ['progress 1 year', async (p, c) => { await c('[data-tl="show|training"]'); await c('[data-tl="range|1y"]'); }],
  ['history', async (p) => p.evaluate(() => window.__lap.go('history'))],
  ['history second session', async (p, c) => c('.door-screen [data-tl^="hsel|"] >> nth=1')],
  ['programme', async (p) => p.evaluate(() => window.__lap.go('programme'))],
  ['programme thursday', async (p, c) => c('[data-tl="pday|Thursday"]')],
  ['ready programmes', async (p, c) => c('[data-tl="ready"]')],
  ['ready, no equipment, 3 days', async (p, c) => { await c('[data-tl="rf|kit|none"]'); await c('[data-tl="rf|days|3"]'); }],
];
const SHEETS = [['check-in', 't.sheet|checkin'], ['set options', 't.sheet|setopt|0|0'], ['cardio', 't.sheet|cardio'], ['guided', 't.sheet|guided'], ['plates', 't.sheet|plates'], ['warm-up', 't.sheet|warm'],
  ['programme builder', 't.sheet|programme'], ['partner, buddies and coach', 't.sheet|circle'], ['your data', 't.sheet|csv'], ['quick workout', 't.sheet|quick'], ['all tools', 't.sheet|more']];
(async () => {
  let fails = 0, states = 0; const notes = new Set();
  for (const theme of themes) for (const W of widths) for (const larger of flag('larger') ? [false, true] : [false]) {
    const label = `${theme} ${W}${larger ? ' +Larger' : ''}`, r = await open({ page: 'app/training/index.html', look: 'precision', W, larger }), p = r.p, bad = [];
    if (flag('reduced')) await p.emulateMedia({ reducedMotion: 'reduce' });
    const c = async (s) => { await p.locator(s).first().click({ timeout: 8000 }); await p.waitForTimeout(700); };
    const check = async (name) => {
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme); await p.waitForTimeout(350); states++;
      const res = { overlap: /menu/.test(name) ? {} : await R.overlap(p), text13: await R.text13(p), targets: await R.targets(p), scroll: await R.scroll(p), contrast: /menu/.test(name) ? {} : await contrast(p) };
      for (const [k, v] of Object.entries(res)) for (const f of (v.fails || []).filter((x) => !/sidebar|\[(nav|hn\.|open)\|?/i.test(x)).slice(0, 8)) bad.push(`${name}: ${k}: ${f}`);
      const sx = await p.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.scrollLeft > 0).map((e) => (e.id || e.className || e.tagName) + ':' + e.scrollLeft + '/' + (e.scrollWidth - e.clientWidth)));
      const own = sx.filter((x) => !/^shell:/.test(x)); if (sx.length > own.length) notes.add('the shell (.shell) is ' + sx.find((x) => /^shell:/.test(x)).split('/')[1] + ' px wider than the window: its .topbar, .statusbar and .appbar run past the right edge (shell, not Training)');
      if (sx.length) { if (own.length) bad.push(`${name}: scrolled sideways: ${own.join(', ')}`); await p.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollLeft > 0) e.scrollLeft = 0; })); }
      if (flag('reduced') && await p.locator('.trdemo animate').count()) bad.push(name + ': a demo moves with reduced motion on (' + await p.evaluate(() => { const a = document.querySelector('.trdemo animate'); return 'reduce=' + matchMedia('(prefers-reduced-motion: reduce)').matches + ' in ' + (a.closest('.sheet') ? 'sheet' : 'page') + ' ' + a.parentElement.outerHTML.slice(0, 160); }) + ')');
      if (shots) await p.screenshot({ path: path.join(shots, `${theme}-${W}${larger ? '-L' : ''}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`), fullPage: false });
    };
    try {
      await p.waitForFunction(() => window.__training && window.__training.model.state && window.__today, null, { timeout: 60000 });
      await p.evaluate(() => localStorage.setItem('training.helpSeen', '1'));
      await p.evaluate(MOUNT); await p.waitForSelector('.lp[data-app="training"] .cols', { timeout: 20000 });
      for (const [name, f] of STEPS) { if (only && !only.some((o) => name.startsWith(o))) continue; try { await f(p, c); await p.waitForTimeout(500); await check(name); } catch (e) { bad.push(name + ': harness: ' + e.message.split('\n')[0]); } }
      await p.evaluate(() => window.__lap.go('today')); await p.waitForTimeout(600);
      for (const [name, act] of SHEETS) { if (only && !only.includes('sheets')) continue;
        try { await p.evaluate((a) => { const b = document.createElement('button'); b.dataset.act = a; b.hidden = true; document.body.append(b); b.click(); b.remove(); }, act); await p.waitForSelector('.sheet', { timeout: 6000 }); await p.waitForTimeout(500); await check('sheet ' + name);
          await p.keyboard.press('Escape'); await p.waitForTimeout(400); } catch (e) { bad.push('sheet ' + name + ': harness: ' + e.message.split('\n')[0]); await p.keyboard.press('Escape').catch(() => {}); } }
    } catch (e) { bad.push('harness: ' + e.message.split('\n').slice(0, 3).join(' | ')); }
    for (const e of r.errs) bad.push('js: ' + e);
    fails += bad.length; console.log(label + (bad.length ? ' | FAIL\n  ' + bad.join('\n  ') : ' | PASS'));
    await r.b.close();
  }
  for (const n of notes) console.log('NOTE: ' + n);
  console.log(`RESULT: ${fails ? 'FAIL (' + fails + ')' : 'PASS'} over ${states} states`); process.exit(fails ? 1 : 0);
})();
