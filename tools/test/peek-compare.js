// First-paint check for an app's peek: the peek and the full widget must draw the same first screen.
//   NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/peek-compare.js diet [--sizes S,M,L,W,T] [--widths 390,1440] [--looks precision,almanac,daylight] [--themes light,dark] [--css training] [--kept] [--save dir | --against dir]
// For each size x width x look x theme: Today opens with ?widgets=<type>:<size> (made-up sample data), the idle upgrade is held, the peek's body is kept (HTML and a screenshot),
// then the full app is asked for (registry.upgrade) and the shell redraws; the two bodies must have the same HTML and the same pixels. Also checks no JS errors,
// that the peek wrote nothing to the store (reads only, window.__fsLog), and that a tap on a peek control shows the pressed state within --ms and completes once.
const srv = require('./srv'), { PNG } = require('pngjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const app = process.argv[2], types = { grocery: 'grocery', diet: 'diet', skin: 'skin', training: 'training', water: 'water', chores: 'chores', clock: 'clock' };
const sizes = arg('sizes', 'S,M,L,W,T').split(','), widths = arg('widths', '390,1440').split(',').map(Number), looks = arg('looks', 'precision,almanac,daylight').split(','), themes = arg('themes', 'light,dark').split(',');
const KEPT = process.argv.includes('--kept'), REMEMBER = ['clock', ...(KEPT ? [app] : [])], clock = arg('at', ['clock'].includes(app) ? '09:05!' : ''), only = arg('only', ''), ms = +arg('ms', 100), save = arg('save', ''), against = arg('against', ''), fs = require('fs');
// (the outer 1 px ring is left out too: where the card meets the page, a fraction of a pixel of scroll moves its anti-aliasing; the four 24 px corners are left out: outside the card's rounded edge the page behind it shows, which is not the widget)
const diff = (a, b) => { const A = PNG.sync.read(a), B = PNG.sync.read(b); if (A.width !== B.width || A.height !== B.height) return { size: [A.width + 'x' + A.height, B.width + 'x' + B.height] }; let n = 0, x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (let i = 0; i < A.data.length; i += 4) if (((i >> 2) % A.width > 0) && ((i >> 2) % A.width < A.width - 1) && (i >> 2) >= A.width && (i >> 2) < A.width * (A.height - 1) && Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 6) { const k = i / 4, x = k % A.width, y = (k / A.width) | 0; if ((x < 24 || x >= A.width - 24) && (y < 24 || y >= A.height - 24)) continue; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return n ? { px: n, box: [x0, y0, x1, y1] } : { px: 0 }; };
const keepCss = arg('css', '') ? arg('css', '').split(',') : [];          // --css training: also keep these apps' stylesheets (every other app's is removed, so the page is the same on every run)
const hold = (keepCss) => { const at = keepCss.find((x) => x[0] === '@'); keepCss = keepCss.filter((x) => x[0] !== '@'); if (at) { const D = Date, n = new D(), t = new D(n); t.setHours(+at.slice(1, 3), +at.slice(4, 6), 0, 0); const off = t - n, fz = at.endsWith('!') ? +t : 0; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(fz || D.now() + off); } static now() { return fz || D.now() + off; } }; } const T = window.setTimeout; window.__held = []; window.setTimeout = (f, d, ...r) => (d === 1500 && window.__hold !== false ? (window.__held.push(() => f(...r)), 0) : T(f, d, ...r)); window.__hold = true; const rm = (l) => { if (l.tagName === 'LINK' && /\/features\/([a-z]+)\/[^/]+\.css/.test(l.href || '') && !keepCss.includes(RegExp.$1)) l.remove(); }; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(rm))).observe(document, { childList: true, subtree: true }); document.addEventListener('DOMContentLoaded', () => { for (const a of keepCss.slice(2)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/features/' + a + '/' + a + '.css'; document.head.append(l); } }); };
const unfix = (p) => p.evaluate(() => { document.querySelectorAll('.shell').forEach((e) => e.classList.remove('c-scrolled', 'tabs-min')); return document.querySelectorAll('body *').forEach((e) => { if (!e.closest('.widget') && (getComputedStyle(e).position === 'fixed' || e.matches('.sky, .sky *, canvas, .topbar, .tabbar-wrap, .tabbar-wrap *'))) e.style.setProperty('display', 'none', 'important'); }); });   // the tab bar and the add button float over a widget near the bottom of the page, and the animated sky shows through the glass cards: keep both out of the pictures
// The same steps before each of the two pictures: fonts and the icon sprite are in, the card is painted again from scratch, its animations have ended, it is in the middle of the screen,
// and nothing floats over it (the header bar lies over the page's scroller, so a card taller than the room below it would be photographed partly behind it)
const settle = async (p, t) => {
  await p.evaluate(async (x) => {
    const w = document.querySelector(`.widget[data-type="${x}"]`), frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    w.style.display = 'none'; await frame(); w.style.removeProperty('display'); if (!w.getAttribute('style')) w.removeAttribute('style'); await frame();
    await document.fonts.ready;
    const urls = new Set([...w.querySelectorAll('use')].map((u) => (u.getAttribute('href') || u.getAttribute('xlink:href') || '').split('#')[0]).filter(Boolean)); await Promise.all([...urls].map((u) => fetch(u).then((r) => r.text()).catch(() => {})));
    const ends = document.getAnimations().filter((a) => a.effect && w.contains(a.effect.target) && a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {}));
    await Promise.race([Promise.all(ends), new Promise((ok) => setTimeout(ok, 3000))]);
    w.scrollIntoView({ block: 'center' });
  }, t);
  await p.waitForTimeout(600); await unfix(p); await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
};
const styles = (p, t) => p.evaluate((x) => { const w = document.querySelector(`.widget[data-type="${x}"]`), out = []; const K = ['color', 'fontFamily', 'fontSize', 'fontWeight', 'fontVariationSettings', 'fontOpticalSizing', 'letterSpacing', 'textRendering', 'transform', 'willChange', 'backdropFilter', 'opacity', 'filter', 'isolation', 'contain', 'contentVisibility', 'position', 'zIndex', 'background', 'overflow', 'animationName', 'transition']; [w, ...w.querySelectorAll('*')].forEach((e, i) => { const c = getComputedStyle(e); out.push(i + ' ' + (e.className && e.className.baseVal === undefined ? e.className : e.tagName) + ' ' + K.map((k) => c[k]).join('|')); const par = e.parentElement; }); return { out, K, anc: (() => { const r = []; for (let e = w.parentElement; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e); r.push(e.className + ' ' + K.map((k) => c[k]).join('|')); } return r; })() }; }, t);
const body = (p, t) => p.evaluate((x) => { const w = document.querySelector(`.widget[data-type="${x}"]`); if (!w) return null; const c = w.cloneNode(true); c.querySelectorAll('[style*="transition"]').forEach((e) => e.removeAttribute('style')); return c.innerHTML.replace(/(d-plan-|\bv:)[\w-]+/g, 'ID'); }, t);

// made-up data for an app whose sample hub starts empty (Skin, Training): a routine with stock, a month of ticks, tonight's check-in. Written through the hub's own store, then Today redraws.
const SEED = { training: async (today) => {
  const h = window.__hub, { seedSample } = await import('/features/training/sample.js'); await seedSample({ engine: await h.engine('training'), store: h.store }, today);
}, skin: async (today) => {
  const st = window.__hub.store, S = await import('/engines/skin/starters.js'), R = await import('/engines/skin/routine.js'), A = await import('/engines/skin/civil.js'), plan = S.build('clear', { start: A.addDays(today, -60) });
  const ids = ['cl', 'mo', 'sp']; plan.routines.forEach((r) => r.steps.forEach((x, i) => { if (i < 3) x.product = ids[i]; if (i === 0) x.wait = 2; }));
  await st.create('skinPlan', { json: JSON.stringify(plan) }, { id: 'plan' });
  for (const [id, name, cap, rem, size] of [['cl', 'Gentle cleanser', 100, 22, '150 ml'], ['mo', 'Daily moisturiser', 100, 80, '50 ml'], ['sp', 'Sun fluid', 50, 0, '40 ml']]) await st.create('skinProducts', { name, capacity: cap, size, remaining: rem, refills: 0, opened: A.addDays(today, -30) }, { id });
  const secs = R.sectionsFor(plan, today, {});
  for (let i = 1; i <= 40; i++) { const d = A.addDays(today, -i), steps = {}; for (const sc of secs) for (const x of sc.steps) if (i % 9 !== 0 || sc.slot !== 'pm') steps[sc.key + ':' + x.id] = { done: true, at: 1 }; await st.create('skinDone', { date: d, steps }, { id: d }); }
  const first = secs[0]; await st.create('skinDone', { date: today, steps: { [first.key + ':' + first.steps[0].id]: { done: true, at: 1 } } }, { id: today });
  await st.create('skinTracking', { date: today, fields: JSON.stringify({ overall: 'better', reactions: ['Redness'], savedAt: 'x' }) }, { id: today });
  await st.create('skinCheckins', { date: A.addDays(today, -2), kind: 'pimples', value: 3 });
  const E = await window.__hub.engine('skin'); if (E && E.reload) await E.reload();          // the engine keeps what it read when the hub started: read again
} };
// --taps: a real tap on a peek control (before the full app is in): the pressed state shows within --ms, and the tap completes exactly once (also when tapped twice at once)
async function taps() {
  const type = types[app], sel = { diet: '.widget[data-type="diet"] .dw-mrow:has-text("Lunch") [data-act^="d.eat|"]', skin: '.widget[data-type="skin"] [data-act="k.tick|am-moist~0"]', training: '.widget[data-type="training"] [data-act="t.tick|0|0"]' }[app], what = { skin: 'steps done', training: 'sets logged' }[app] || 'lunch eaten', toastRe = { skin: /done/, training: /logged|best/ }[app] || /logged/; let bad = 0;
  for (const [width, twice] of [[390, false], [390, true], [1440, false]]) {
    const r = await srv({ page: `app/index.html?own=all&widgets=${type}:${width < 700 ? 'L' : 'W'}`, viewport: { width, height: 900 }, wait: 800, init: hold, initArg: ['today', app, ...(app === 'skin' ? ['@08:00'] : [])] }), { p, errs } = r, tag = `${app} tap ${width}px${twice ? ' double' : ''}`;
    try {
      await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
      if (SEED[app]) await p.evaluate(SEED[app], await p.evaluate(() => window.__hub.today()));
      await p.evaluate(async (t) => { await window.__today.store.setPref('pages', false); await window.__today.app.render(); document.querySelector(`.widget[data-type="${t}"]`).scrollIntoView({ block: 'center' }); }, type);
      await p.waitForSelector(sel, { timeout: 20000 }); await p.waitForTimeout(1200);
      await p.evaluate((src) => { const re = new RegExp(src); window.__t = { down: 0, pressed: 0, toasts: [] }; const seen = new WeakSet(); document.addEventListener('pointerdown', () => { window.__t.down = performance.now(); }, true);
        new MutationObserver((ms) => ms.forEach((m) => { if (m.type === 'attributes' && m.target.classList && m.target.classList.contains('is-pressed') && !window.__t.pressed) window.__t.pressed = performance.now(); m.addedNodes && m.addedNodes.forEach((x) => { if (x.textContent && re.test(x.textContent) && x.classList && x.classList.contains('toast') && !seen.has(x)) { seen.add(x); window.__t.toasts.push(x.textContent); } }); })).observe(document, { attributes: true, subtree: true, childList: true, attributeFilter: ['class'] }); }, toastRe.source);
      const full0 = await p.evaluate(() => window.__today.registry.loaded().includes('diet'));
      if (['skin', 'training'].includes(app) && twice) await p.evaluate((q) => { const e = document.querySelector(q); e.click(); e.click(); }, sel);          // a tick toggles, so the second tap must be the same held tap (a real second tap after the app is in would untick)
      else { await p.click(sel); if (twice) await p.click(sel, { timeout: 500 }).catch(() => {}); } await p.waitForTimeout(6000);
      const t = await p.evaluate(() => window.__t), eaten = app === 'training' ? await p.evaluate(async () => { const h = window.__hub, e = await h.engine('training'), d = await e.dayFor(h.today()), w = await e.workout(h.today(), 'regular', d); return ((w && w.exercises) || []).reduce((n, x) => n + x.sets.length, 0); })
        : app === 'skin' ? await p.evaluate(async () => { const h = window.__hub, r = await h.store.get({ kind: 'skinDone', id: h.today() }); return Object.keys((r && r.steps) || {}).length - 1; })
        : await p.evaluate(async () => { const h = window.__hub, rows = await h.store.query('diary', [['status', '==', 'eaten']]); return rows.filter((x) => x.name === 'Lunch').length; });
      const delay = t.pressed ? Math.max(0, t.pressed - t.down) : null, probs = [full0 && 'full app was already in', delay == null && !(['skin', 'training'].includes(app) && twice) && 'no pressed state', delay > ms - 0 && `pressed after ${delay | 0} ms`, eaten !== 1 && `${what} ${eaten} times`, t.toasts.length !== 1 && `${t.toasts.length} toasts: ${t.toasts.join(' / ')}`, errs.length && 'JS: ' + errs[0]].filter(Boolean);
      console.log(`${probs.length ? 'FAIL' : 'PASS'}  ${tag}  pressed ${delay == null ? '-' : delay.toFixed(0) + ' ms'}, ${what} ${eaten}, ${t.toasts.length} toast${probs.length ? '  ' + probs.join('; ') : ''}`); if (probs.length) bad++;
    } catch (e) { console.log(`FAIL  ${tag}  ${String(e.message).split('\n')[0]}`); bad++; } finally { await r.b.close(); }
  }
  console.log(bad ? `${bad} tap checks failed` : 'tap checks pass'); process.exit(bad ? 1 : 0);
}
(async () => {
  if (process.argv.includes('--taps')) return taps();
  let fail = 0, n = 0;
  for (const width of widths) for (const size of sizes) for (const look of looks) for (const theme of themes) {
    if (only && !`${width}-${size}-${look}-${theme}`.includes(only)) continue;
    const tag = `${app} ${size} ${width}px ${look} ${theme}`; n++;
    const r = await srv({ page: `app/index.html?own=all&widgets=${types[app]}:${size}`, viewport: { width, height: width < 700 ? 844 : 900 }, wait: 800, init: hold, initArg: ['today', app, ...keepCss, ...(clock ? ['@' + clock] : [])] });
    try {
      const { p, errs } = r;
      await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
      if (SEED[app]) await p.evaluate(SEED[app], await p.evaluate(() => window.__hub.today()));
      if (REMEMBER.includes(app)) {          // an app whose peek is built from what its widget last drew: draw the full widget once so the snapshot is saved, then reload; the page now shows the peek
        await p.evaluate(async ([l, t]) => { document.documentElement.dataset.look = l; document.documentElement.dataset.theme = t; await window.__today.store.setPref('pages', false); await window.__today.app.render(); }, [look, theme]);
        await p.evaluate((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); if (w) w.scrollIntoView({ block: 'center' }); }, types[app]);
        await p.waitForFunction((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); return w && w.dataset.state !== 'loading' && (w.innerText || '').length > 4; }, types[app], { timeout: 20000 }); await p.waitForTimeout(800);
        if (KEPT) { await p.evaluate(async (a) => { window.__hold = false; await window.__today.registry.upgrade(a); }, app); await p.waitForTimeout(1500); p.__reqs = []; p.on('request', (q) => p.__reqs.push(q.url().replace(/^https?:\/\/[^/]+/, ''))); }   // --kept: an app whose full widget keeps the state its peek draws from (Training: peek-snap.js)
        await p.reload(); await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
      }
      await p.evaluate(async ([l, t]) => { document.documentElement.dataset.look = l; document.documentElement.dataset.theme = t; await window.__today.store.setPref('pages', false); await window.__today.app.render(); }, [look, theme]);
      await p.evaluate((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); if (w) w.scrollIntoView({ block: 'center' }); }, types[app]);
      await p.waitForFunction((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); return w && w.dataset.state !== 'loading' && (w.innerText || '').length > 10; }, types[app], { timeout: 20000 }); await p.waitForTimeout(500);
      if (REMEMBER.includes(app)) { await p.evaluate(async () => { await window.__today.app.render(); }); await p.waitForTimeout(1500); await p.evaluate((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); if (w) w.scrollIntoView({ block: 'center' }); }, types[app]); await p.waitForTimeout(300); }   // the first draw after a reload is not yet settled (text anti-aliasing differs from every later draw, the peek's and the full widget's alike): draw once more
      if (KEPT) { const got = p.__reqs || [], reads = got.filter((n) => n === `/features/${app}/peek-read.js`); if (process.env.DUMP) console.log('   loaded: ' + got.filter((n) => /training/.test(n)).join(' ')); if (reads.length) { console.log(`FAIL  ${tag}  the peek loaded its reads (no kept state used): ${reads.join(', ')}`); fail++; continue; } }
      const loaded = await p.evaluate((t) => window.__today.registry.loaded().includes(t), types[app]), before = await body(p, types[app]), el = (await settle(p, types[app]), await p.$(`.widget[data-type="${types[app]}"]`)), shotA = await el.screenshot();
      const stA = process.env.DUMP ? await styles(p, types[app]) : null, wrote = 0, tagOf = (t) => p.evaluate((x) => { const w = document.querySelector(`.widget[data-type="${x}"]`); return w ? w.outerHTML.slice(0, w.outerHTML.indexOf('>') + 1) + ' h=' + w.getBoundingClientRect().height : null; }, t); const tagA = await tagOf(types[app]);
      if (process.env.A2) { await p.evaluate(async () => { await window.__today.app.render(); }); await p.waitForTimeout(1500); await p.evaluate((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); if (w) w.scrollIntoView({ block: 'center' }); }, types[app]); await p.waitForTimeout(300); await unfix(p); const a2 = await (await p.$(`.widget[data-type="${types[app]}"]`)).screenshot(); console.log('   A2 (peek redrawn, still the peek) vs A:', JSON.stringify(diff(shotA, a2)), ' loaded:', await p.evaluate((t) => window.__today.registry.loaded().includes(t), types[app])); global.__a2 = a2; }
      await p.evaluate(async (a) => { window.__hold = false; await window.__today.registry.upgrade(a); }, app); await p.waitForTimeout(1500);
      await settle(p, types[app]); const after = await body(p, types[app]), shotB = await (await p.$(`.widget[data-type="${types[app]}"]`)).screenshot(), d = diff(shotA, shotB), same = before === after;
      if (global.__a2) console.log('   A2 vs B:', JSON.stringify(diff(global.__a2, shotB)));
      const key = `${save || against}/${app}-${size}-${width}-${look}-${theme}.png`; if (save) { fs.mkdirSync(save, { recursive: true }); fs.writeFileSync(key, shotB); }
      const was = against && fs.existsSync(key) ? diff(fs.readFileSync(key), shotB) : null;
      const bad = [was && (was.size || was.px > 0.0005 * PNG.sync.read(shotB).width * PNG.sync.read(shotB).height) && 'full widget changed vs ' + against + ' ' + JSON.stringify(was), !same && 'HTML differs', (d.size || d.px > 0.0005 * (shotA.length / 4 > 0 ? PNG.sync.read(shotA).width * PNG.sync.read(shotA).height : 1)) && 'pixels ' + JSON.stringify(d), errs.length && 'JS: ' + errs[0], wrote && 'peek wrote ' + wrote].filter(Boolean);
      console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${tag}${loaded ? ' (full app already in: peek not shown)' : ''}${bad.length ? '  ' + bad.join('; ') : ''}`); if (bad.length) fail++;
      if (bad.length && process.env.DUMP) { { const stB = await styles(p, types[app]); const d1 = stA.out.map((x, i) => x !== stB.out[i] ? 'peek ' + x + '\n   full ' + stB.out[i] : '').filter(Boolean).slice(0, 6), d2 = stA.anc.map((x, i) => x !== stB.anc[i] ? 'ANC peek ' + x + '\n   ANC full ' + stB.anc[i] : '').filter(Boolean); console.log('   style diffs:', stA.K.join('|'), '\n' + d1.join('\n') + '\n' + d2.join('\n')); }
      console.log('   open tag peek: ' + tagA + '\n   open tag full: ' + await tagOf(types[app])); fs.writeFileSync(`${process.env.CI_SHOTS || '/tmp'}/peek-${app}-${size}-${width}-a.png`, shotA); fs.writeFileSync(`${process.env.CI_SHOTS || '/tmp'}/peek-${app}-${size}-${width}-b.png`, shotB); fs.writeFileSync(`${process.env.CI_SHOTS || '/tmp'}/peek-${app}-${size}-${width}-a.html`, before || ''); fs.writeFileSync(`${process.env.CI_SHOTS || '/tmp'}/peek-${app}-${size}-${width}-b.html`, after || ''); }
    } catch (e) { console.log(`FAIL  ${tag}  ${String(e.message).split('\n')[0]}`); fail++; if (process.env.DUMP) { try { console.log('   errs:', JSON.stringify(r.errs).slice(0, 300), 'scrollY/h:', JSON.stringify(await r.p.evaluate(() => [scrollY, document.documentElement.scrollHeight, (window.__today.registry.loaded() || []).join()])), 'snap:', JSON.stringify(await r.p.evaluate(async () => { const v = await window.__hub.kv.get('clk.peek.v1'); return v && Object.keys(v.sizes || {}); }))); console.log('   widget now:', await r.p.evaluate((t) => { const w = document.querySelector(`.widget[data-type="${t}"]`); return w ? w.outerHTML.slice(0, 700) : 'NO WIDGET; root: ' + document.querySelector('#app-root').innerHTML.slice(0, 300); }, types[app])); } catch {} } } finally { await r.b.close(); }
  }
  console.log(`${n - fail} of ${n} pass`); process.exit(fail ? 1 : 0);
})();
