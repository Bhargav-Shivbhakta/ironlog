#!/usr/bin/env node
// First paint of the landing pages on a slow phone network: LCP, CLS, FCP and bytes, cold cache, served gzipped like Firebase Hosting.
// Network "slow 4G" (150 ms RTT, 1.6 Mbit/s down, 750 kbit/s up, as Lighthouse's mobile preset) and the CPU slowed 4x. Firestore is
// blocked (the page must not wait on it). Budgets: LCP <= 2.5 s, CLS <= 0.1 (web.dev "good"). Exit 1 when a page is over.
//   NODE_PATH=$(npm root -g) node tools/landing/perf.mjs [--pages site/index.html,site/landing/c1/] [--widths 390,1440] [--runs 3]
import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const pages = arg('pages', 'site/index.html,site/landing/mix/,site/landing/c1/,site/landing/c2/,site/landing/c3/').split(',');
const widths = arg('widths', '390,1440').split(',').map(Number), RUNS = +arg('runs', 3);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const srv = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  const ext = path.extname(f), body = fs.readFileSync(f), gz = /^(\.html|\.js|\.css|\.json|\.svg)$/.test(ext);
  r.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': 'no-store', ...(gz ? { 'content-encoding': 'gzip' } : {}) });
  r.end(gz ? zlib.gzipSync(body) : body);
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.on('listening', ok));
const BASE = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch();
let over = 0;
const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const pg of pages) for (const W of widths) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const ctx = await b.newContext({ viewport: { width: W, height: W > 700 ? 900 : 844 }, deviceScaleFactor: W > 700 ? 1 : 3, isMobile: W <= 700, hasTouch: W <= 700 });
    await ctx.route('https://firestore.googleapis.com/**', (r) => r.abort());
    await ctx.route('**/api/**', (r) => r.fulfill({ status: 204 }));
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0; cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
    await p.addInitScript(() => {
      window.__perf = { lcp: 0, cls: 0, fcp: 0, el: '' };
      new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__perf.lcp = e.startTime; window.__perf.el = e.element ? (e.element.closest('[data-ls]') || {}).dataset?.ls + ' ' + e.element.tagName.toLowerCase() : e.url; } }).observe({ type: 'largest-contentful-paint', buffered: true });
      window.__perf.shifts = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__perf.cls += e.value; if (e.value > 0.01) window.__perf.shifts.push(e.value.toFixed(3) + ' @' + Math.round(e.startTime) + 'ms: ' + e.sources.slice(0, 3).map((x) => x.node ? ((x.node.closest && x.node.closest('[data-ls]')) || x.node.parentElement?.closest('[data-ls]') || { dataset: {} }).dataset.ls + ' ' + x.node.nodeName + ' y' + Math.round(x.previousRect.y) + '>' + Math.round(x.currentRect.y) + ' h' + Math.round(x.previousRect.height) + '>' + Math.round(x.currentRect.height) : '?').join(', ')); } }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__perf.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
    });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(BASE + pg, { waitUntil: 'load', timeout: 120000 });
    await p.waitForTimeout(3000);
    const m = await p.evaluate(() => window.__perf);
    runs.push({ ...m, bytes, errs });
    await ctx.close();
  }
  const lcp = med(runs.map((r) => r.lcp)), cls = Math.max(...runs.map((r) => r.cls)), fcp = med(runs.map((r) => r.fcp)), kb = med(runs.map((r) => r.bytes)) / 1024;
  const bad = lcp > 2500 || cls > 0.1;
  if (bad) over++;
  if (cls > 0.05) runs.forEach((r) => r.shifts.forEach((x) => console.log('   shift ' + x)));
  console.log(`${bad ? 'FAIL' : 'PASS'} ${pg} ${W}: LCP ${(lcp / 1000).toFixed(2)} s (${runs[0].el}), CLS ${cls.toFixed(3)}, FCP ${(fcp / 1000).toFixed(2)} s, ${kb.toFixed(0)} KB over the wire${runs.some((r) => r.errs.length) ? ', errors: ' + runs.flatMap((r) => r.errs).slice(0, 2).join(' | ') : ''}`);
}
await b.close(); srv.close();
console.log(over ? `RESULT: FAIL (${over} over budget)` : 'RESULT: PASS');
process.exit(over ? 1 : 0);
