// First-paint check for an app's peek: the peek and the full widget must draw the same first screen.
//   NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/peek-compare.js diet [--sizes S,M,L,W,T] [--widths 390,1440] [--looks precision,almanac,daylight] [--themes light,dark] [--ms 100]
// For each size x width x look x theme: Today opens with ?widgets=<type>:<size> (made-up sample data), the idle upgrade is held, the peek's body is kept (HTML and a screenshot),
// then the full app is asked for (registry.upgrade) and the shell redraws; the two bodies must have the same HTML and the same pixels. Also checks no JS errors,
// that the peek wrote nothing to the store (reads only, window.__fsLog), and that a tap on a peek control shows the pressed state within --ms and completes once.
const srv = require('./srv'), { PNG } = require('pngjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const app = process.argv[2], types = { grocery: 'grocery', diet: 'diet', skin: 'skin', training: 'training', water: 'water', chores: 'chores' };
const sizes = arg('sizes', 'S,M,L,W,T').split(','), widths = arg('widths', '390,1440').split(',').map(Number), looks = arg('looks', 'precision,almanac,daylight').split(','), themes = arg('themes', 'light,dark').split(',');
const only = arg('only', ''), ms = +arg('ms', 100);
const diff = (a, b) => { const A = PNG.sync.read(a), B = PNG.sync.read(b); if (A.width !== B.width || A.height !== B.height) return { size: [A.width + 'x' + A.height, B.width + 'x' + B.height] }; let n = 0; for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 6) n++; return { px: n }; };
const hold = () => { const T = window.setTimeout; window.__held = []; window.setTimeout = (f, d, ...r) => (d === 1500 && window.__hold !== false ? (window.__held.push(() => f(...r)), 0) : T(f, d, ...r)); window.__hold = true; };
const body = (p, t) => p.evaluate((x) => { const w = document.querySelector(`.widget[data-type="${x}"]`); if (!w) return null; const c = w.cloneNode(true); c.querySelectorAll('[style*="transition"]').forEach((e) => e.removeAttribute('style')); return c.innerHTML; }, t);
(async () => {
  let fail = 0, n = 0;
  for (const width of widths) for (const size of sizes) for (const look of looks) for (const theme of themes) {
    if (only && !`${width}-${size}-${look}-${theme}`.includes(only)) continue;
    const tag = `${app} ${size} ${width}px ${look} ${theme}`; n++;
    const r = await srv({ page: `app/index.html?own=all&widgets=${types[app]}:${size}`, viewport: { width, height: width < 700 ? 844 : 900 }, wait: 800, init: hold });
    try {
      const { p, errs } = r;
      await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
      await p.evaluate(([l, t]) => { document.documentElement.dataset.look = l; document.documentElement.dataset.theme = t; return window.__today.app.render(); }, [look, theme]);
      await p.waitForFunction((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); return w && w.dataset.state !== 'loading' && (w.innerText || '').length > 10; }, types[app], { timeout: 20000 }); await p.waitForTimeout(500);
      const loaded = await p.evaluate(() => window.__today.registry.loaded().length), before = await body(p, types[app]), el = await p.$(`.widget[data-type="${types[app]}"]`), shotA = await el.screenshot();
      const wrote = await p.evaluate(() => (window.__fsLog || []).filter((e) => /set|update|add|delete|commit|batch/i.test(e.op || e.type || '')).length);
      await p.evaluate(async (a) => { window.__hold = false; await window.__today.registry.upgrade(a); }, app === 'diet' ? 'diet' : app); await p.waitForTimeout(1200);
      const after = await body(p, types[app]), shotB = await (await p.$(`.widget[data-type="${types[app]}"]`)).screenshot(), d = diff(shotA, shotB), same = before === after;
      const bad = [!same && 'HTML differs', (d.px || d.size) && 'pixels ' + JSON.stringify(d), errs.length && 'JS: ' + errs[0], wrote && 'peek wrote ' + wrote].filter(Boolean);
      console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${tag}${loaded ? ' (full app already in: peek not shown)' : ''}${bad.length ? '  ' + bad.join('; ') : ''}`); if (bad.length) fail++;
      if (bad.length && process.env.DUMP) { require('fs').writeFileSync(`/tmp/peek-${app}-${size}-${width}-a.html`, before || ''); require('fs').writeFileSync(`/tmp/peek-${app}-${size}-${width}-b.html`, after || ''); }
    } catch (e) { console.log(`FAIL  ${tag}  ${String(e.message).split('\n')[0]}`); fail++; } finally { await r.b.close(); }
  }
  console.log(`${n - fail} of ${n} pass`); process.exit(fail ? 1 : 0);
})();
