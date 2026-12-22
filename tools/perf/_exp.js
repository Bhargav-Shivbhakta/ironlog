const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve('dist-nm'), STUB = fs.readFileSync('tools/test/fbstub.js', 'utf8');
const V = { base: '', mono: '*{font-family:monospace!important}', noSky: '.sky,.grain{display:none!important;background:none!important}', noContain: '*{container-type:normal!important}', noBackdrop: '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}' };
(async () => {
  const b = await chromium.launch();
  for (const [vp, size] of [['laptop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) for (const [k, css] of Object.entries(V)) {
    const got = [];
    for (let i = 0; i < 4; i++) {
      const ctx = await b.newContext({ viewport: size });
      await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'text/css', body: '' }); const f = path.join(ROOT, u.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); let body = fs.readFileSync(f); if (css && f.endsWith('.css') && f.includes('/kit/index-')) body = body + css; r.fulfill({ status: 200, contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.woff2') ? 'font/woff2' : 'application/json', body }); });
      await ctx.addInitScript(() => { window.__f = []; const snap = (w) => window.__f.push(w + ' @' + Math.round(performance.now()) + ' els=' + document.getElementsByTagName('*').length + ' txt=' + ((document.body && document.body.innerText) || '').slice(0, 40)); let n = 0; const f = () => { snap('raf' + n); if (++n < 3) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] }); await p.goto('http://hub.test/app/training/index.html?seed=0'); await p.waitForTimeout(1500);
      const ev = JSON.parse((await b.stopTracing()).toString()).traceEvents, main = ev.find((e) => e.name === 'ParseHTML' && e.ph !== 'M'), own = ev.filter((e) => e.ph === 'X' && e.dur && e.pid === main.pid && e.tid === main.tid).sort((a, c) => a.ts - c.ts), t0 = own[0].ts;
      got.push(own.filter((e) => e.name === 'Layout' && e.dur > 8000).slice(0, 3).map((e) => `${Math.round(e.dur / 1000)}ms@${Math.round((e.ts - t0) / 1000)}(${e.args.beginData.totalObjects})`).join(',') || '-');
      if (i === 0 && k === 'base') console.log(vp, await p.evaluate(() => window.__f.join(' | ')));
      await ctx.close();
    }
    console.log(vp, k, got.join('  '));
  }
  await b.close();
})();
