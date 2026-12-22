#!/usr/bin/env node
/* Do two release builds draw the same screens? For a build change that must not change anything on screen (chunking, CSS splitting).
     NODE_PATH=$(npm root -g) node tools/perf/shotdiff.js <dist-before> <dist-after> [--doors today,training] [--themed today,budget] [--shots dir]
   Every door at 390 and 1440 (saved default look), and the --themed doors also: dark, system-dark ("auto"), Almanac, Daylight, Daylight dark, a theme and a
   look changed while the page is open, and the Add sheet. Clock, random numbers and motion are frozen. A pair that differs is shot again (a late load is not a
   difference). Also reports page errors and missing files of the after build. Exit 1 on any difference. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { PNG } = require('pngjs');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const [A, B] = argv.slice(0, 2).map((d) => path.resolve(d)), SHOTS = arg('shots', process.env.CI_SHOTS || '');
const DOORS = arg('doors', 'today,training,diet,todo,schedule,grocery,budget,skin,chores,pledge,water,clock').split(','), THEMED = arg('themed', 'today,training,budget,grocery').split(',');
const STUB = fs.readFileSync(path.resolve(__dirname, '../test/fbstub.js'), 'utf8'), MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const VARIANTS = { base: {}, dark: { ls: { theme: 'dark' } }, auto: { ls: { theme: 'auto' }, scheme: 'dark' }, almanac: { ls: { look: 'almanac' } }, daylight: { ls: { look: 'daylight' } }, 'daylight-dark': { ls: { look: 'daylight', theme: 'dark' } },
  'switch-dark': { set: [['data-theme', 'dark']] }, 'switch-almanac': { set: [['data-look', 'daylight'], ['data-look', 'almanac']] }, 'switch-back': { ls: { look: 'daylight', theme: 'dark' }, set: [['data-look', 'precision'], ['data-theme', 'light']] }, sheet: { key: 'Control+Shift+N' }, 'sheet-dark': { ls: { theme: 'dark' }, key: 'Control+Shift+N' } };
const FREEZE = (ls) => { const D = Date, T = 1797930000000; const t0 = performance.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T + Math.floor((performance.now() - t0) / 1000); } };
  let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; try { for (const [k, v] of Object.entries(ls)) localStorage.setItem('hub.' + k, v); } catch {} };
async function shot(b, root, door, width, v, bad, styles) {
  const ctx = await b.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, hasTouch: width < 700, isMobile: width < 700, reducedMotion: 'reduce', colorScheme: v.scheme || 'light', timezoneId: 'UTC', serviceWorkers: 'block' });
  await ctx.addInitScript(FREEZE, v.ls || {});
  await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(u.href) ? STUB : '' });
    const f = path.join(root, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { if (bad) bad.push('404 ' + u.pathname); return r.fulfill({ status: 404, body: '' }); } r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }); });
  const p = await ctx.newPage(); if (bad) p.on('pageerror', (e) => bad.push('error ' + e.message));
  const route = ['notes', 'calendar'].includes(door);      // routes of app/index.html
  if (door === 'training-today') await p.goto('http://hub.test/app/training/index.html?seed=0#today'); else await p.goto('http://hub.test/' + (door === 'today' || route ? 'app/index.html' : `app/${door}/index.html`) + '?seed=0' + (route ? '#' + door : ''));
  await p.waitForSelector('#app-root[data-ready]', { timeout: 60000 }).catch(() => bad && bad.push('never ready')); await p.waitForTimeout(3500);
  for (const [k, x] of v.set || []) { await p.evaluate(([a, c]) => document.documentElement.setAttribute(a, c), [k, x]); await p.waitForTimeout(2500); }
  if (v.key) { await p.keyboard.press(v.key); await p.waitForTimeout(2000); if (bad && !(await p.locator('.sheet').count())) bad.push('the Add sheet did not open'); }
  await p.evaluate(() => document.fonts.ready);
  // the styles every element ends up with (colours, boxes, type): says whether a pixel difference is the CSS or only how an edge was rasterised
  if (styles) styles.push(...(await p.evaluate(() => [...document.body.querySelectorAll('*')].filter((e) => !/^(SCRIPT|STYLE|LINK)$/.test(e.tagName)).map((e, i) => { const c = getComputedStyle(e); return i + ' ' + e.tagName + '.' + (e.getAttribute('class') || '') + ' ' + [...c].filter((k) => !/^--/.test(k)).map((k) => k + ':' + c.getPropertyValue(k).replace(/url\([^)]*\)/g, 'url()')).join(';'); }))));
  const png = await p.screenshot({ animations: 'disabled', caret: 'hide' }); await ctx.close(); return png;
}
const diff = (a, b) => { const x = PNG.sync.read(a), y = PNG.sync.read(b); if (x.width !== y.width || x.height !== y.height) return -1; let n = 0; for (let i = 0; i < x.data.length; i += 4) if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 6) n++; return n; };
(async () => {
  const b = await chromium.launch(), out = []; let same = 0, total = 0;
  for (const door of DOORS) for (const width of [390, 1440]) for (const [name, v] of Object.entries(VARIANTS)) {
    if (name !== 'base' && !THEMED.includes(door)) continue;
    total++; const bad = []; let a, c, n;
    for (let i = 0; i < 3; i++) { bad.length = 0; a = await shot(b, A, door, width, v); c = await shot(b, B, door, width, v, bad); n = diff(a, c); if (!n) break; }
    const tag = `${door}-${width}-${name}`;
    if (!n) same++; else { const sa = [], sc = []; await shot(b, A, door, width, v, null, sa); await shot(b, B, door, width, v, null, sc);
      const changed = []; for (let i = 0; i < Math.max(sa.length, sc.length); i++) if (sa[i] !== sc[i]) { const x = (sa[i] || '').split(';'), y = new Set((sc[i] || '').split(';')); changed.push(`${(sa[i] || sc[i] || '').split(' ').slice(0, 2).join(' ')} ${x.filter((d) => !y.has(d)).slice(0, 3).join(';')}`.slice(0, 200)); }
      out.push(`DIFF ${tag}: ${n} px; elements with different computed styles: ${changed.length}${changed.length ? ' e.g. ' + changed.slice(0, 3).join(' || ') : ''}`); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, tag + '-before.png'), a); fs.writeFileSync(path.join(SHOTS, tag + '-after.png'), c); } }
    if (bad.length) out.push(`${tag}: ${[...new Set(bad)].slice(0, 4).join(' | ')}`);
    console.log(`${tag} ${n ? 'DIFF ' + n : 'same'}${bad.length ? ' [' + [...new Set(bad)].slice(0, 2).join(' | ') + ']' : ''}`);
  }
  await b.close(); console.log(`\n${same}/${total} screens identical\n${out.join('\n')}`); if (same < total) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
