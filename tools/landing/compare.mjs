#!/usr/bin/env node
// Original concept vs the page built from sections, frame by frame on the virtual clock (tools/landing/clock.js).
//   NODE_PATH=$(npm root -g) node tools/landing/compare.mjs --base http://127.0.0.1:8941 --pairs c1,c2,c3 [--widths 1440,390] [--step 0.5] [--out /tmp/lp-cmp]
// For each pair (design/landing-<v>.html and site/landing/<v>/index.html) and width: the same scroll positions, the same clock; prints the
// share of pixels that differ at each stop and writes a side-by-side JPEG for any stop over 0.3 %. Exit 1 if any stop is over --max (default 0.3).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const BASE = arg('base', 'http://127.0.0.1:8941'), OUT = arg('out', '/tmp/lp-cmp'), STEP = +arg('step', 0.5), MAX = +arg('max', 0.3);
const pairs = arg('pairs', 'c1,c2,c3').split(','), widths = arg('widths', '1440,390').split(',').map(Number);
const clock = fs.readFileSync(new URL('./clock.js', import.meta.url), 'utf8');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
let worst = 0;
async function open(url, W, H) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(clock);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => window.__advance(1600));
  return { ctx, p, errs };
}
function diff(a, b) {
  const A = PNG.sync.read(a), B = PNG.sync.read(b); if (A.width !== B.width || A.height !== B.height) return 100;
  let n = 0; for (let i = 0; i < A.data.length; i += 4) { if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 48) n++; }
  return (n / (A.width * A.height)) * 100;
}
for (const v of pairs) for (const W of widths) {
  const H = W > 700 ? 900 : 844;
  const a = await open(`${BASE}/design/landing-${v}.html`, W, H), b = await open(`${BASE}/site/landing/${v}/index.html`, W, H);
  const ha = await a.p.evaluate(() => document.documentElement.scrollHeight), hb = await b.p.evaluate(() => document.documentElement.scrollHeight);
  const stops = []; for (let y = 0; y <= ha - H; y += Math.round(H * STEP)) stops.push(y); stops.push(ha - H);
  const rows = [];
  for (const y of stops) {
    const shots = [];
    for (const s of [a, b]) { await s.p.evaluate((y) => window.scrollTo(0, y), y); await s.p.evaluate(() => window.__advance(240)); shots.push(await s.p.screenshot()); }
    const d = diff(shots[0], shots[1]); rows.push([y, d]); worst = Math.max(worst, d);
    if (d > MAX) { fs.writeFileSync(path.join(OUT, `${v}-${W}-${y}-orig.png`), shots[0]); fs.writeFileSync(path.join(OUT, `${v}-${W}-${y}-new.png`), shots[1]); }
  }
  const bad = rows.filter((r) => r[1] > MAX);
  console.log(`${v} ${W}: height ${ha} vs ${hb}; ${rows.length} stops, ${bad.length} over ${MAX}%` + (bad.length ? ': ' + bad.map((r) => `${r[0]}px ${r[1].toFixed(2)}%`).join(', ') : '') + (a.errs.length || b.errs.length ? ` | errors orig ${a.errs.length} new ${b.errs.length}: ${b.errs.slice(0, 3).join(' / ')}` : ''));
  await a.ctx.close(); await b.ctx.close();
}
await browser.close();
process.exit(worst > MAX ? 1 : 0);
