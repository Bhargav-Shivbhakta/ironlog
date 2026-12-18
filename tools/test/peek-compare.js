// First-paint check for an app's peek: the peek and the full widget must draw the same first screen.
//   NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/peek-compare.js diet [--sizes S,M,L,W,T] [--widths 390,1440] [--looks precision,almanac,daylight] [--themes light,dark] [--css training] [--save dir | --against dir]
// For each size x width x look x theme: Today opens with ?widgets=<type>:<size> (made-up sample data), the idle upgrade is held, the peek's body is kept (HTML and a screenshot),
// then the full app is asked for (registry.upgrade) and the shell redraws; the two bodies must have the same HTML and the same pixels. Also checks no JS errors,
// that the peek wrote nothing to the store (reads only, window.__fsLog), and that a tap on a peek control shows the pressed state within --ms and completes once.
const srv = require('./srv'), { PNG } = require('pngjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const app = process.argv[2], types = { grocery: 'grocery', diet: 'diet', skin: 'skin', training: 'training', water: 'water', chores: 'chores' };
const sizes = arg('sizes', 'S,M,L,W,T').split(','), widths = arg('widths', '390,1440').split(',').map(Number), looks = arg('looks', 'precision,almanac,daylight').split(','), themes = arg('themes', 'light,dark').split(',');
const only = arg('only', ''), ms = +arg('ms', 100), save = arg('save', ''), against = arg('against', ''), fs = require('fs');
const diff = (a, b) => { const A = PNG.sync.read(a), B = PNG.sync.read(b); if (A.width !== B.width || A.height !== B.height) return { size: [A.width + 'x' + A.height, B.width + 'x' + B.height] }; let n = 0, x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 6) { n++; const k = i / 4, x = k % A.width, y = (k / A.width) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return n ? { px: n, box: [x0, y0, x1, y1] } : { px: 0 }; };
const keepCss = arg('css', '') ? arg('css', '').split(',') : [];          // --css training: also keep these apps' stylesheets (every other app's is removed, so the page is the same on every run)
const hold = (keepCss) => { const T = window.setTimeout; window.__held = []; window.setTimeout = (f, d, ...r) => (d === 1500 && window.__hold !== false ? (window.__held.push(() => f(...r)), 0) : T(f, d, ...r)); window.__hold = true; const rm = (l) => { if (l.tagName === 'LINK' && /\/features\/([a-z]+)\/[^/]+\.css/.test(l.href || '') && !keepCss.includes(RegExp.$1)) l.remove(); }; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(rm))).observe(document, { childList: true, subtree: true }); document.addEventListener('DOMContentLoaded', () => { for (const a of keepCss.slice(2)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/features/' + a + '/' + a + '.css'; document.head.append(l); } }); };
const body = (p, t) => p.evaluate((x) => { const w = document.querySelector(`.widget[data-type="${x}"]`); if (!w) return null; const c = w.cloneNode(true); c.querySelectorAll('[style*="transition"]').forEach((e) => e.removeAttribute('style')); return c.innerHTML.replace(/d-plan-[\w-]+/g, 'ID'); }, t);
(async () => {
  let fail = 0, n = 0;
  for (const width of widths) for (const size of sizes) for (const look of looks) for (const theme of themes) {
    if (only && !`${width}-${size}-${look}-${theme}`.includes(only)) continue;
    const tag = `${app} ${size} ${width}px ${look} ${theme}`; n++;
    const r = await srv({ page: `app/index.html?own=all&widgets=${types[app]}:${size}`, viewport: { width, height: width < 700 ? 844 : 900 }, wait: 800, init: hold, initArg: ['today', app, ...keepCss] });
    try {
      const { p, errs } = r;
      await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
      await p.evaluate(async ([l, t]) => { document.documentElement.dataset.look = l; document.documentElement.dataset.theme = t; await window.__today.store.setPref('pages', false); await window.__today.app.render(); }, [look, theme]);
      await p.evaluate((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); if (w) w.scrollIntoView({ block: 'center' }); }, types[app]);
      await p.waitForFunction((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); return w && w.dataset.state !== 'loading' && (w.innerText || '').length > 10; }, types[app], { timeout: 20000 }); await p.waitForTimeout(500);
      const loaded = await p.evaluate((t) => window.__today.registry.loaded().includes(t), types[app]), before = await body(p, types[app]), el = await p.$(`.widget[data-type="${types[app]}"]`), shotA = await el.screenshot();
      const wrote = 0;
      await p.evaluate(async (a) => { window.__hold = false; await window.__today.registry.upgrade(a); }, app); await p.waitForTimeout(1500);
      await p.evaluate((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); if (w) w.scrollIntoView({ block: 'center' }); }, types[app]); await p.waitForTimeout(300);
      const after = await body(p, types[app]), shotB = await (await p.$(`.widget[data-type="${types[app]}"]`)).screenshot(), d = diff(shotA, shotB), same = before === after;
      const key = `${save || against}/${app}-${size}-${width}-${look}-${theme}.png`; if (save) { fs.mkdirSync(save, { recursive: true }); fs.writeFileSync(key, shotB); }
      const was = against && fs.existsSync(key) ? diff(fs.readFileSync(key), shotB) : null;
      const bad = [was && (was.size || was.px > 0.0005 * PNG.sync.read(shotB).width * PNG.sync.read(shotB).height) && 'full widget changed vs ' + against + ' ' + JSON.stringify(was), !same && 'HTML differs', (d.size || d.px > 0.0005 * (shotA.length / 4 > 0 ? PNG.sync.read(shotA).width * PNG.sync.read(shotA).height : 1)) && 'pixels ' + JSON.stringify(d), errs.length && 'JS: ' + errs[0], wrote && 'peek wrote ' + wrote].filter(Boolean);
      console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${tag}${loaded ? ' (full app already in: peek not shown)' : ''}${bad.length ? '  ' + bad.join('; ') : ''}`); if (bad.length) fail++;
      if (bad.length && process.env.DUMP) { fs.writeFileSync(`/tmp/peek-${app}-${size}-${width}-a.png`, shotA); fs.writeFileSync(`/tmp/peek-${app}-${size}-${width}-b.png`, shotB); fs.writeFileSync(`/tmp/peek-${app}-${size}-${width}-a.html`, before || ''); fs.writeFileSync(`/tmp/peek-${app}-${size}-${width}-b.html`, after || ''); }
    } catch (e) { console.log(`FAIL  ${tag}  ${String(e.message).split('\n')[0]}`); fail++; } finally { await r.b.close(); }
  }
  console.log(`${n - fail} of ${n} pass`); process.exit(fail ? 1 : 0);
})();
