#!/usr/bin/env node
/* Second visit with the service worker on (S rules, warm). Serves dist/ (or --root) over real HTTP on 127.0.0.1 (a secure context, so the worker registers),
   gzip like GitHub Pages, and counts bytes and requests that reach the server.
     NODE_PATH=$(npm root -g) node tools/perf/sw-run.js [--root dist] [--only today,training] [--net slow4g|none] [--query seed=0] [--json out.json]
   Visit 1 (cold): empty profile; wait until the worker is active and has cached the shell. Visit 2 (warm): a new page in the same profile: the worker answers.
   Reported: time to first content (snapshot shown, or first ready widget), time until the shell has booted (window.__today), long tasks, requests and bytes
   that reached the server on visit 2 (target: none for the shell), whether the worker controlled the page. CPU 4x; --net slow4g = 1.6 Mbps, 150 ms RTT (CDP). */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const REPO = path.resolve(__dirname, '../..'), ROOT = path.resolve(arg('root', path.join(REPO, 'dist'))), ONLY = (arg('only', 'today,training,diet,chores')).split(','), NET = arg('net', 'slow4g'), QUERY = arg('query', 'seed=0'), OUT = arg('json', null);
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const pageOf = (d) => (d === 'today' ? 'app/index.html' : `app/${d}/index.html`);
let hits = [];
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), f = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
  const body = zlib.gzipSync(fs.readFileSync(f)); hits.push([u.pathname, body.length]);
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'content-encoding': 'gzip', 'cache-control': 'no-cache' }); res.end(body);
});
const INIT = `(()=>{window.__lt=[];window.__ready=0;window.__content=0;window.__snap=0;
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true})}catch(e){}
 try{const mo=new MutationObserver(()=>{if(!__content&&document.querySelector('.widget[data-state="ready"]')){__content=Math.round(performance.now());mo.disconnect()}});document.addEventListener('DOMContentLoaded',()=>mo.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['data-state']}))}catch(e){}
 let v;Object.defineProperty(window,'__today',{configurable:true,get(){return v},set(x){v=x;__ready=Math.round(performance.now())}});})()`;
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port + '/', rows = [], b = await chromium.launch();
  for (const d of ONLY) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'allow' }); await ctx.addInitScript(INIT);
    const visit = async (cold) => {
      hits = []; const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      if (NET === 'slow4g') await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
      const t0 = Date.now(); await p.goto(base + pageOf(d) + '?' + QUERY, { waitUntil: 'load', timeout: 90000 });
      await p.waitForFunction(() => window.__ready > 0, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(cold ? 4000 : 1500);
      const m = await p.evaluate(() => ({ ready: __ready, content: __content, snap: __snap, lt: __lt.slice(), ctl: !!navigator.serviceWorker.controller }));
      if (!cold && argv.includes('--list')) console.log(`  ${d} visit 2 reached the server for: ` + hits.map((x) => x[0].split('/').pop() + '(' + x[1] + ')').join(' '));
      const out = { ready: m.ready, shown: m.snap || m.content, snapshot: !!m.snap, worst: m.lt.reduce((s, x) => Math.max(s, x[1]), 0), longTasks: m.lt.length, ctl: m.ctl, reqs: hits.length, kb: Math.round(hits.reduce((s, x) => s + x[1], 0) / 1024), shell: hits.filter((x) => /boot-|chunk-|index-.*css|\.html/.test(x[0])).length };
      if (cold) { await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await p.waitForTimeout(2500); } await p.close(); return out;
    };
    const cold = await visit(true), warm = await visit(false); rows.push({ door: d, cold, warm });
    await ctx.close();
  }
  await b.close(); server.close(); if (OUT) fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
  const sec = (n) => (n == null ? '-' : (n / 1000).toFixed(2));
  console.log(`Second visit with the service worker, ${path.relative(REPO, ROOT) || ROOT}, phone, CPU 4x, ${NET === 'slow4g' ? 'slow 4G' : 'no network limit'}.\n\n| Door | Visit | First content s | Shell booted s | Long tasks (n / worst ms) | Worker controls page | Requests to server | KB gz from server |\n|---|---|--:|--:|--|--|--:|--:|`);
  for (const r of rows) for (const [n, v] of [['1st', r.cold], ['2nd', r.warm]]) console.log(`| ${r.door} | ${n} | ${sec(v.shown)}${v.snapshot ? ' (snapshot)' : ''} | ${sec(v.ready)} | ${v.longTasks} / ${v.worst} | ${v.ctl ? 'yes' : 'no'} | ${v.reqs} | ${v.kb} |`);
})().catch((e) => { console.error(e); process.exit(1); });
