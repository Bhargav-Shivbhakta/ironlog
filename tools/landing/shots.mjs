#!/usr/bin/env node
// Stills of a landing page on the virtual clock (tools/landing/clock.js): one JPEG every --step screens, plus the JS errors.
//   NODE_PATH=$(npm root -g) node tools/landing/shots.mjs --url http://127.0.0.1:8941/site/landing/mix/ --out /tmp/mix [--widths 1440,390] [--step 1] [--only 0,3]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const URL_ = arg('url'), OUT = arg('out', '/tmp/lp-shots'), STEP = +arg('step', 1), widths = arg('widths', '1440,390').split(',').map(Number), only = arg('only') ? arg('only').split(',').map(Number) : null;
const clock = fs.readFileSync(new URL('./clock.js', import.meta.url), 'utf8');
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
for (const W of widths) {
  const H = W > 700 ? 900 : 844;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(clock);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  await p.goto(URL_, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.evaluate(() => window.__advance(1600));
  const total = await p.evaluate(() => document.documentElement.scrollHeight);
  let n = 0;
  for (let y = 0; y < total; y += Math.round(H * STEP), n++) {
    if (only && !only.includes(n)) continue;
    await p.evaluate((y) => scrollTo(0, y), y); await p.evaluate(() => window.__advance(300));
    await p.screenshot({ path: path.join(OUT, `${W}-${String(n).padStart(3, '0')}.jpg`), type: 'jpeg', quality: 72 });
  }
  console.log(`${W}: height ${total}, ${n} shots, mounted: ${await p.evaluate(() => document.documentElement.dataset.lpMounted)}${errs.length ? '\n  ' + errs.slice(0, 8).join('\n  ') : ''}`);
  await ctx.close();
}
await b.close();
