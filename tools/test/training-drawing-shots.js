#!/usr/bin/env node
// Screenshots of the approved drawing (design/laptop-pages-b.html, training-* screens) for a side-by-side with training-laptop-check.js's shots of the
// real page: the drawing is the reference for size and spacing.   node tools/test/training-drawing-shots.js [--widths 1440] [--themes light,dark]
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const out = process.env.CI_SHOTS || '/tmp/trn-drawing'; fs.mkdirSync(out, { recursive: true });
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': /\.html$/.test(f) ? 'text/html' : /\.css$/.test(f) ? 'text/css' : /\.js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const b = await chromium.launch();
  for (const w of val('widths', '1440').split(',').map(Number)) for (const theme of val('themes', 'light,dark').split(',')) for (const s of ['today', 'progress', 'history', 'programme', 'detail', 'empty']) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.goto(`http://127.0.0.1:${server.address().port}/design/laptop-pages-b.html?screen=training-${s}&theme=${theme}`); await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(out, `drawing-${s}-${w}-${theme}.png`) }); await p.close();
  }
  await b.close(); server.close(); console.log('PASS drawing shots in ' + out);
})().catch((e) => { console.log('FAIL ' + e.message); process.exit(1); });
