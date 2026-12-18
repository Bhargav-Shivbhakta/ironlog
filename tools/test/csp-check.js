// The door pages under their own Content-Security-Policy (review M7), enforced: every door boots, draws its shell, and the browser reports
// no CSP violation and no page error. Other browser checks run with bypassCSP (Playwright's waitForFunction needs eval); this one does not.
//   NODE_PATH=$(npm root -g) node tools/test/csp-check.js [root dir: . or dist]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '../..')), STUB = fs.readFileSync(path.join(__dirname, 'fbstub.js'), 'utf8');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
(async () => {
  const b = await chromium.launch(); let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? ' ok  ' : ' FAIL ') + m); };
  const doors = ['app/index.html', ...fs.readdirSync(path.join(ROOT, 'app')).filter((d) => fs.existsSync(path.join(ROOT, 'app', d, 'index.html'))).map((d) => `app/${d}/index.html`)];
  for (const door of doors) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), foreign = [];
    await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') { foreign.push(u.host); return r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(u.href) ? STUB : '' }); }
      const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }); });
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (/Content Security Policy|Refused to/.test(m.text())) errs.push('csp: ' + m.text().slice(0, 200)); });
    await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    await p.goto('http://hub.test/' + door + '?seed=0'); let up = false;
    for (let i = 0; i < 60 && !up; i++) { await p.waitForTimeout(500); up = await p.evaluate(() => !!(window.__today && document.querySelector('#app-root .shell'))); }
    const v = await p.evaluate(() => window.__csp || []);
    say(up, `${door}: boots and draws the shell under its CSP`); say(!v.length, `${door}: no CSP violation${v.length ? ' (' + v.slice(0, 3).join('; ') + ')' : ''}`); say(!errs.length, `${door}: no page error${errs.length ? ' (' + errs.slice(0, 2).join('; ') + ')' : ''}`);
    say(!foreign.some((h) => /fonts\.g|jsdelivr|unpkg|cdnjs/.test(h)), `${door}: no font or CDN request to another site`);
    await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
