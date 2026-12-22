const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve('dist-nm');
const kit = fs.readFileSync(path.join(ROOT, 'app/training/index.html'), 'utf8').match(/<link rel="stylesheet"[^>]*>/g).join('');
const head = '<!doctype html><html data-look="precision" data-theme="light" data-size="compact"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">';
const PAGES = { empty: head + '</head><body><div></div></body></html>', text: head + '</head><body><div>hello</div></body></html>', css: head + kit + '<style>html,body{height:100%;margin:0}#app-root{height:100%}</style></head><body><div id="app-root"></div></body></html>',
  cssStyle: head + kit + '<style>html,body{height:100%;margin:0}</style></head><body><div id="app-root"></div><script>getComputedStyle(document.body).color</script></body></html>',
  cssLayout: head + kit + '<style>html,body{height:100%;margin:0}</style></head><body><div id="app-root"></div><script>document.body.offsetHeight</script></body></html>' };
fs.mkdirSync(path.join(ROOT, 'app/x'), { recursive: true }); for (const [k, v] of Object.entries(PAGES)) fs.writeFileSync(path.join(ROOT, 'app/x', k + '.html'), v);
(async () => {
  const b = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) for (const k of Object.keys(PAGES)) {
    const got = [];
    for (let i = 0; i < 5; i++) {
      const ctx = await b.newContext({ viewport: vp }); await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); const f = path.join(ROOT, u.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream', body: fs.readFileSync(f) }); });
      const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] }); await p.goto('http://hub.test/app/x/' + k + '.html'); await p.waitForTimeout(600);
      const ev = JSON.parse((await b.stopTracing()).toString()).traceEvents, main = ev.find((e) => e.name === 'ParseHTML' && e.ph !== 'M'), own = ev.filter((e) => e.ph === 'X' && e.dur && e.pid === main.pid && e.tid === main.tid);
      const lay = own.filter((e) => e.name === 'Layout'), longest = Math.max(...own.filter((e) => e.name === 'RunTask').map((e) => e.dur));
      got.push(`${Math.round((lay[0] ? lay[0].dur : 0) / 1000)}/${Math.round(longest / 1000)}`); await ctx.close();
    }
    console.log(vp.width, k, 'first layout ms / longest task ms:', got.join(' '));
  }
  await b.close();
})();
