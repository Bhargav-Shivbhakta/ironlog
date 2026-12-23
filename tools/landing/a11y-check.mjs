#!/usr/bin/env node
// The landing pages for people who do not use a mouse or do not want motion, plus an axe-core WCAG 2.1 AA scan when axe-core is installed.
//   Keyboard: Tab from the top reaches the last footer link, every stop is visible on screen with a focus ring, nothing traps the focus.
//   Reduced motion: with the system setting on, the page says so (html.rm), no animation runs forever, and every heading reads after a scroll.
//   axe: no serious or critical violation (colour contrast is left to tools/test/contrast.js and buttons.js, which measure real pixels).
//   NODE_PATH=$(npm root -g) node tools/landing/a11y-check.mjs --base http://127.0.0.1:8941 [--pages site/index.html,...] [--widths 390,1440]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let axe = null; try { axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch (_) { /* not installed here */ }
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const BASE = arg('base', 'http://127.0.0.1:8941');
const pages = arg('pages', 'site/index.html,site/landing/mix/,site/landing/c1/,site/landing/c2/,site/landing/c3/').split(',');
const widths = arg('widths', '390,1440').split(',').map(Number);
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const b = await chromium.launch();
async function page(pg, W, reduce) {
  const ctx = await b.newContext({ viewport: { width: W, height: W > 700 ? 900 : 844 }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await ctx.route('https://firestore.googleapis.com/**', (r) => r.abort());
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 204 }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${BASE}/${pg}`, { waitUntil: 'load' });
  for (let t = 0; t < 150 && !(await p.evaluate(() => document.documentElement.dataset.lpMounted !== undefined)); t++) await p.waitForTimeout(100);   // a poll, not waitForFunction: the page's CSP forbids eval
  await p.waitForTimeout(500);
  return { p, ctx, errs };
}
for (const pg of pages) for (const W of widths) {
  // keyboard
  { const { p, ctx, errs } = await page(pg, W, false);
    const last = await p.evaluate(() => { const all = [...document.querySelectorAll('footer a[href], footer button')].filter((e) => e.offsetParent !== null && !e.hidden); const l = all[all.length - 1]; if (l) l.dataset.lastStop = '1'; return all.length; });
    const stops = [], bad = []; let reached = false, same = 0, prev = null;
    for (let i = 0; i < 400 && !reached; i++) {
      await p.keyboard.press('Tab'); await p.waitForTimeout(i < 3 ? 120 : 40);
      const s = await p.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return null;
        const r = e.getBoundingClientRect(), cs = getComputedStyle(e), vh = innerHeight, vw = innerWidth;
        // a ring: the element or one of its two parents (a field's bar, :focus-within) looks different focused than not
        const look = () => [e, e.parentElement, e.parentElement && e.parentElement.parentElement].filter(Boolean).map((x) => { const c = getComputedStyle(x); return [c.outlineStyle, c.outlineWidth, c.outlineColor, c.boxShadow, c.borderColor, c.backgroundColor].join('|'); }).join('/');
        const on = look(); e.blur(); const off = look(); e.focus();
        const ring = on !== off;
        const shown = r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
        let hiddenBy = null; for (let a = e; a; a = a.parentElement) { if (a.inert || a.getAttribute('aria-hidden') === 'true') { hiddenBy = a.tagName.toLowerCase() + '.' + a.className; break; } }
        if (!e.__sid) e.__sid = (window.__sid = (window.__sid || 0) + 1);
        return { id: e.__sid, key: (e.closest('[data-ls]') || {}).dataset?.ls + ' ' + e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' ' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24), ring, shown, hiddenBy, last: e.dataset.lastStop === '1' };
      });
      if (!s) continue;
      if (s.id === prev) { if (++same > 3) { bad.push('focus stuck on ' + s.key); break; } } else same = 0;
      prev = s.id; stops.push(s.key);
      if (!s.shown) bad.push('off screen: ' + s.key); else if (!s.ring) bad.push('no focus ring: ' + s.key);
      if (s.hiddenBy) bad.push('focusable inside hidden ' + s.hiddenBy + ': ' + s.key);
      if (s.last) reached = true;
    }
    ok(reached && !bad.length && !errs.length, `${pg} ${W} keyboard: ${stops.length} stops${reached ? ', reaches the footer' : ', NEVER reaches the last footer link (' + last + ' footer links)'}${bad.length ? ': ' + [...new Set(bad)].slice(0, 5).join('; ') : ''}${errs.length ? ' errors ' + errs.slice(0, 2) : ''}`);
    if (axe) {
      await p.evaluate(axe);   // through the debugger, so the page's CSP (no inline script) still holds
      const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, rules: { 'color-contrast': { enabled: false } } })).violations
        .filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`));
      ok(!v.length, `${pg} ${W} axe WCAG 2.1 AA: ${v.length ? v.join(' | ') : 'no serious or critical violations'}`);
    }
    await ctx.close(); }
  // reduced motion
  { const { p, ctx, errs } = await page(pg, W, true);
    await p.evaluate(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } });
    await p.waitForTimeout(400);
    const s = await p.evaluate(() => {
      const forever = document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity).map((a) => (a.effect.target && (a.effect.target.closest('[data-ls]') || {}).dataset?.ls) + ' ' + (a.animationName || a.constructor.name));
      // every heading should read where it stands once its section has been seen (opacity and visibility on it and its parents)
      const faint = [...document.querySelectorAll('[data-ls]:not([hidden]) h1, [data-ls]:not([hidden]) h2')].filter((h) => {
        h.scrollIntoView({ block: 'center' });
        let o = 1; for (let a = h; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.visibility === 'hidden' || cs.display === 'none') return false; o *= parseFloat(cs.opacity); }
        return o < 0.9;
      }).map((h) => (h.closest('[data-ls]') || {}).dataset?.ls + ': ' + h.textContent.trim().slice(0, 30));
      return { rm: document.documentElement.classList.contains('rm'), forever: [...new Set(forever)], faint };
    });
    ok(s.rm && !s.forever.length && !s.faint.length && !errs.length, `${pg} ${W} reduced motion: ${s.rm ? 'html.rm set' : 'html.rm NOT set'}${s.forever.length ? '; runs forever: ' + s.forever.slice(0, 4).join(', ') : ''}${s.faint.length ? '; faint headings: ' + s.faint.slice(0, 4).join(', ') : ''}${errs.length ? ' errors ' + errs.slice(0, 2) : ''}`);
    await ctx.close(); }
}
// the system's dark setting: the landing has one designed look (each section paints its own paper, color-scheme "only light"), so a
// visitor in dark mode sees the same page; prove it pixel for pixel on the first screen and the price, with motion off
for (const pg of pages) for (const W of widths) {
  const shot = async (scheme) => { const ctx = await b.newContext({ viewport: { width: W, height: W > 700 ? 900 : 844 }, colorScheme: scheme, reducedMotion: 'reduce' });
    await ctx.route('https://firestore.googleapis.com/**', (r) => r.abort()); await ctx.route('**/api/**', (r) => r.fulfill({ status: 204 }));
    await ctx.addInitScript(() => { Date.now = () => 1766400000000; });
    const p = await ctx.newPage(); await p.goto(`${BASE}/${pg}`, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200);
    const cs = await p.evaluate(() => (document.querySelector('meta[name="color-scheme"]') || {}).content);
    const a = await p.screenshot(); await p.evaluate(() => { const e = document.getElementById('price'); if (e) e.scrollIntoView(); }); await p.waitForTimeout(500);
    const c = await p.screenshot(); await ctx.close(); return { cs, a, c }; };
  let L = await shot('light'), D = await shot('dark');
  if (!(L.a.equals(D.a) && L.c.equals(D.c))) { L = await shot('light'); D = await shot('dark'); }   // once more: a late font or frame on a busy runner
  ok(D.cs === 'only light' && L.a.equals(D.a) && L.c.equals(D.c), `${pg} ${W} dark setting: ${D.cs === 'only light' ? 'opts out of forced dark' : 'color-scheme is ' + D.cs}, ${L.a.equals(D.a) && L.c.equals(D.c) ? 'the same page' : 'the page CHANGES in dark mode'}`);
}
if (!axe) console.log('NOTE axe-core is not installed here: the axe scan did not run');
await b.close();
console.log(fails ? `RESULT: FAIL (${fails})` : 'RESULT: PASS');
process.exit(fails ? 1 : 0);
