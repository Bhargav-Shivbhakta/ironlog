#!/usr/bin/env node
// Shopping mode, quick capture and Send: screenshots (light and dark, phone and laptop, Larger text), a no-overflow and contrast sweep of every screen,
// and the three things a job file cannot do: a real paste, a chosen photo, a spoken list (the browser's recogniser is faked).  node tools/test/grocery-shop-shots.js
const fs = require('fs'), srv = require('./srv');
const out = process.env.CI_SHOTS || '/tmp/grocery-shots'; fs.mkdirSync(out, { recursive: true });
const PAGE = 'features/grocery/send-dev.html?widgets=grocery:L&hour=12&fake=1&on=receipts';
const S = ':is(.sheet,.g-page)', W = '.widget[data-type="grocery"] ';
let bad = 0; const fail = (m) => { bad++; console.log('FAIL ' + m); };

const audit = (p) => p.evaluate((S) => {
  const root = [...document.querySelectorAll(S)].pop(); if (!root) return ['no sheet open'];
  const out = [], body = root.querySelector('.sheet-body') || root;
  if (body.scrollWidth > body.clientWidth + 1) out.push('sideways scroll ' + body.scrollWidth + ' > ' + body.clientWidth);
  const rgb = (c) => { const m = c.match(/[\d.]+/g) || [0, 0, 0, 0]; const v = c.startsWith('color(') ? m.slice(0, 3).map((x) => x * 255).concat(m[3] ?? 1) : m; return [+v[0], +v[1], +v[2], v[3] === undefined ? 1 : +v[3]]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const bg = (e) => { const chain = []; for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c[3] > 0) { chain.push(c); if (c[3] >= 1) break; } } let base = [255, 255, 255, 1]; for (const c of chain.reverse()) base = over(c, base); return base; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  for (const e of root.querySelectorAll('*')) {
    if (!e.offsetParent || e.closest('[disabled]') || e.closest('.hchips')) continue;
    if (e.matches('button,.chip') && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) out.push('clipped: ' + e.textContent.trim().slice(0, 40));
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) continue;
    const st = getComputedStyle(e), r = e.getBoundingClientRect(), rr = root.getBoundingClientRect();
    if (r.right > rr.right + 1) out.push('past the edge: ' + e.textContent.trim().slice(0, 40));
    const b = bg(e), fg = over(rgb(st.color), b), k = (Math.max(lum(fg), lum(b)) + 0.05) / (Math.min(lum(fg), lum(b)) + 0.05), big = parseFloat(st.fontSize) >= 24 || (parseFloat(st.fontSize) >= 18.66 && +st.fontWeight >= 700);
    if (k < (big ? 3 : 4.5) - 0.05) out.push('contrast ' + k.toFixed(2) + ': ' + e.textContent.trim().slice(0, 40));
  }
  return [...new Set(out)].slice(0, 8);
}, S);

async function run(W_, theme, large, mode) {
  const tag = `${W_}-${theme}${large ? '-larger' : ''}${mode ? '-' + mode : ''}`;
  const r = await srv({ page: PAGE + (theme === 'dark' ? '&theme=dark' : '') + (mode ? '&mode=' + mode : ''), viewport: { width: W_, height: 844 }, touch: W_ <= 700, wait: 1500 }), p = r.p;
  if (large) await p.evaluate(() => document.documentElement.setAttribute('data-text-size', 'large'));
  const reload = async () => { await p.reload(); await p.waitForTimeout(1200); if (large) await p.evaluate(() => document.documentElement.setAttribute('data-text-size', 'large')); };
  const tap = async (s) => { const l = p.locator(s).first(); await l.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {}); await l.click({ timeout: 4000 }); await p.waitForTimeout(450); };
  const shot = async (name) => { await p.waitForTimeout(250); for (const m of await audit(p)) fail(`${tag} ${name}: ${m}`); await p.screenshot({ path: `${out}/${name}-${tag}.png` }); };
  const scene = async (name, fn) => { try { await reload(); await fn(); } catch (e) { fail(`${tag} ${name}: ${e.message.split('\n')[0].slice(0, 160)}`); await p.screenshot({ path: `${out}/failed-${name}-${tag}.png` }).catch(() => {}); } };
  const phone = W_ <= 700;
  if (phone) {
    await scene('shop', async () => { await tap(W + '[data-act="g.list"]'); await shot('list'); await tap(S + ' [data-act="g.shop"]'); await shot('shop'); if (mode !== 'empty') { await tap(S + ' .gs-row [data-act^="g.tick|"]'); await tap(S + ' [data-act="g.shopwhy"]'); await shot('shop-ticked'); } });
    await scene('finish', async () => { await tap(W + '[data-act="g.finish"]'); await tap(S + ' [data-act="g.finwhy"]'); await shot('finish'); });
    await scene('add', async () => { await tap(W + '[data-act="g.add"]'); await shot('add'); await p.locator(S + ' #ga-q').fill('kiwi, peanut butter, 2 eggs, unbelievably-long-product-name-without-any-spaces-at-all'); await p.waitForTimeout(300); await shot('add-many'); await tap(S + ' [data-act="g.capline"]'); await shot('check'); });
    await scene('paste', async () => {
      await tap(W + '[data-act="g.add"]'); await tap(S + ' [data-act="g.cappaste"]'); await shot('paste');
      await p.locator(S + ' #cap-text').click();   // a real paste event, as the keyboard would send it
      await p.evaluate(() => { const d = new DataTransfer(); d.setData('text', 'Weekend:\n- oat milk\n- 2 dozen eggs\n- 500 g chicken thighs\n- cheese'); document.getElementById('cap-text').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
      await p.getByText('Check what we read').first().waitFor({ timeout: 3000 }); await shot('pasted'); });
    await scene('photo', async () => { await tap(W + '[data-act="g.add"]'); await tap(S + ' [data-act="g.capphoto|list"]'); await shot('photo');
      const png = await p.screenshot({ clip: { x: 0, y: 0, width: 120, height: 120 } });   // any real picture
      await p.locator('#cap-file').setInputFiles({ name: 'list.png', mimeType: 'image/png', buffer: png }); await p.getByText('Check what we read').first().waitFor({ timeout: 5000 }); await shot('photo-read'); });
    await scene('voice', async () => { await p.evaluate(() => { window.SpeechRecognition = class { start() { setTimeout(() => { this.onresult({ results: [[{ transcript: 'kiwi and two onions' }]] }); this.onend(); }, 200); } stop() {} }; }); await tap(W + '[data-act="g.add"]'); await tap(S + ' [data-act="g.capvoice"]'); await p.getByText('Check what we read').first().waitFor({ timeout: 3000 }); await shot('voice'); });
  }
  await scene('send', async () => {
    if (phone) { await tap(W + '[data-act="g.more"]'); await tap(S + ' [data-act="g.sheet|send"]'); } else { await p.evaluate(() => window.__grocery.widget.route({ name: 'grocery-send' })); await p.waitForTimeout(1000); }
    const root = phone ? S : '.g-lap';
    if (phone) await shot('send'); else await p.screenshot({ path: `${out}/send-${tag}.png` });
    await tap(root + ' [data-act="g.sheet|kroger"]').catch(() => {});
    if (phone) { await shot('kroger-off'); await tap(S + ' [data-act="g.kron"]'); await p.locator(S + ' #kr-zip').fill('45202'); await tap(S + ' [data-act="g.krfind"]'); await shot('kroger-stores'); await tap(S + ' [data-act^="g.krstore|"]'); await tap(S + ' [data-act="g.krmatch"]'); await shot('kroger-found'); await tap(S + ' [data-act="g.kradd"]'); await shot('kroger-added'); }
  });
  if (!phone) for (const n of ['shop', 'add', 'finish']) await scene('lap-' + n, async () => { await p.evaluate((n) => window.__grocery.widget.route({ name: 'grocery-' + n }), n); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/lap-${n}-${tag}.png` }); });
  if (r.errs.length) fail(`${tag}: JS errors: ${r.errs.join(' | ')}`);
  await r.b.close();
}
(async () => {
  for (const theme of ['light', 'dark']) { await run(390, theme, false); await run(390, theme, true); }
  await run(390, 'light', true, 'long'); await run(390, 'light', false, 'empty');
  await run(1440, 'light', false); await run(1440, 'dark', false);
  console.log(bad ? bad + ' problems' : 'all screens: no overflow, no clipped words, contrast met, no JS errors');
  process.exit(bad ? 1 : 0);
})();
