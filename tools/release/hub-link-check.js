#!/usr/bin/env node
'use strict';
// Browser check of the "Try the new <App>" entry in the OLD Hub (index.html + app/new-app-link.js), at 390 and 1440, with Firebase
// stubbed (tools/test/srv.js). Serves the repo with app/config.js swapped for a copy whose RELEASED list is given, so the shipped file
// is never edited. Checks: nothing drawn with no app released; with ['schedule','chores'] two entries, each >= 44 px tall, text >= 13 px,
// text contrast >= 4.5:1, no sideways scroll, no JS errors; every old control is still there (same count of buttons, links, inputs);
// hidden when signed out or before a profile is picked; links open the new door pages. Screenshots to $CI_SHOTS (or /tmp).
//   node tools/release/hub-link-check.js
const fs = require('fs'), path = require('path'), os = require('os');
const srv = require('../test/srv');
const ROOT = path.join(__dirname, '..', '..');
const SHOTS = process.env.CI_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'hub-link-'));

// --patch <file>: the held live-Hub change (index.html + sw.js) applied to COPIES in the temporary root, never to the working tree
const PATCH = (() => { const i = process.argv.indexOf('--patch'); return i > -1 ? path.resolve(process.argv[i + 1]) : null; })();
const PATCHED = ['index.html', 'sw.js'];
function overlayRoot(released) {   // the repo through symlinks, with app/config.js replaced
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-root-'));
  for (const f of fs.readdirSync(ROOT)) if (f !== 'app' && f !== 'node_modules' && f !== '.git' && !(PATCH && PATCHED.includes(f))) fs.symlinkSync(path.join(ROOT, f), path.join(dir, f));
  if (PATCH) { for (const f of PATCHED) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); require('child_process').execFileSync('patch', ['-p1', '-s', '-d', dir, '-i', PATCH]); }
  fs.mkdirSync(path.join(dir, 'app'));
  for (const f of fs.readdirSync(path.join(ROOT, 'app'))) if (f !== 'config.js') fs.symlinkSync(path.join(ROOT, 'app', f), path.join(dir, 'app', f));
  const src = fs.readFileSync(path.join(ROOT, 'app/config.js'), 'utf8').replace(/var RELEASED = \[[^\]]*\];/, 'var RELEASED = ' + JSON.stringify(released) + ';');
  if (released.length && !src.includes(JSON.stringify(released))) throw new Error('RELEASED line not found in app/config.js');
  fs.writeFileSync(path.join(dir, 'app/config.js'), src); return dir;
}
const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const controls = () => document.querySelectorAll('button, a[href], input, select, textarea, [role=button]').length - document.querySelectorAll('#new-app-links a').length;

async function open(released, width) {
  const root = overlayRoot(released);
  const r = await srv({ root, page: 'index.html', viewport: { width, height: width <= 700 ? 844 : 900 }, touch: width <= 700, wait: 3500, init: () => { try { localStorage.setItem('hub-active-profile', 'Bhargav'); } catch (e) {} } });
  return r;
}
(async () => {
  const fails = [], ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
  for (const width of [390, 1440]) {
    const base = await open([], width);
    const n0 = await base.p.evaluate(controls), none = await base.p.$('#new-app-links');
    ok(!none, `${width}: nothing drawn while no app is released`); await base.b.close();
    const r = await open(['schedule', 'chores'], width), p = r.p;
    ok(r.errs.length === 0, `${width}: no JS errors (${r.errs.slice(0, 2).join(' | ')})`);
    const n1 = await p.evaluate(controls); ok(n1 === n0, `${width}: every old control still there (${n0} -> ${n1})`);
    // phone: the Today page sits behind the phone home screen; open it the way the Hub does, then measure
    if (width <= 700) await p.evaluate(() => { const ph = document.getElementById('ph'); if (ph) ph.classList.add('away'); document.querySelectorAll('.page').forEach((x) => x.classList.toggle('active', x.id === 'page-today')); });
    const links = await p.$$eval('#new-app-links a', (as) => as.map((a) => { const r = a.getBoundingClientRect(), s = getComputedStyle(a), t = a.querySelector('span'), ts = getComputedStyle(t); let bg = s.backgroundColor, el = a; while (/rgba\(0, 0, 0, 0\)|transparent/.test(bg) && el.parentElement) { el = el.parentElement; bg = getComputedStyle(el).backgroundColor; } const ic = getComputedStyle(a.querySelector('svg')).color; return { href: a.getAttribute('href'), text: t.textContent, ic, h: r.height, w: r.width, fs: parseFloat(ts.fontSize), fg: ts.color, bg, clipped: t.scrollWidth > t.clientWidth + 1 }; }));
    ok(links.length === 2 && links[0].text === 'Try the new Schedule' && links[1].text === 'Try the new Chores', `${width}: one entry per released app, in list order`);
    ok(links.every((l) => l.href === 'app/' + (l.text.endsWith('Schedule') ? 'schedule' : 'chores') + '/' && fs.existsSync(path.join(ROOT, l.href, 'index.html'))), `${width}: entries open the new door pages`);
    ok(links.every((l) => l.h >= 44 && l.w >= 44), `${width}: tap targets >= 44 px (${links.map((l) => Math.round(l.h)).join(',')})`);
    ok(links.every((l) => l.fs >= 13 && !l.clipped), `${width}: text >= 13 px and not clipped`);
    ok(links.every((l) => ratio(l.fg, l.bg) >= 4.5), `${width}: text contrast >= 4.5:1 (${links.map((l) => ratio(l.fg, l.bg).toFixed(1)).join(',')})`);
    ok(links.every((l) => ratio(l.ic, l.bg) >= 3), `${width}: icon in the app colour >= 3:1 on its surface (${links.map((l) => ratio(l.ic, l.bg).toFixed(1)).join(',')})`);
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), `${width}: no sideways scroll`);
    await p.evaluate(() => { const n = document.getElementById('new-app-links'); if (n) n.scrollIntoView({ block: 'center' }); });
    await p.screenshot({ path: path.join(SHOTS, `hub-link-${width}.png`) });
    // hidden when signed out, and before a profile is picked
    const out = await p.evaluate(() => { const real = firebase.auth; firebase.auth = () => ({ currentUser: null, onAuthStateChanged() {} }); window.__newAppLinks.render(); const a = !document.getElementById('new-app-links'); firebase.auth = real; localStorage.removeItem('hub-active-profile'); window.__newAppLinks.render(); const b = !document.getElementById('new-app-links'); return [a, b]; });
    ok(out[0], `${width}: hidden when signed out`); ok(out[1], `${width}: hidden before a profile is picked`);
    await r.b.close();
  }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASS', '\nshots:', SHOTS);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
