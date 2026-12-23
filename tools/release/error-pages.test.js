// The error pages (tools/release/error-pages.js), the site's small worker (site/site-sw.js) and the wiring of both. Run: node --test tools/release/error-pages.test.js
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const E = require('./error-pages.js'); const vm = require('vm');
const loadSiteSw = (scope) => { const self = { registration: { scope }, location: { href: scope + 'site-sw.js' }, addEventListener: () => {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'site/site-sw.js'), 'utf8'), { self, URL, Response, caches: {} }); return self.__siteSw; };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('the six error pages are written by error-pages.js and up to date', () => {
  for (const [f, html] of Object.entries(E.PAGES())) assert.equal(read(f), html, `${f}: run node tools/release/error-pages.js`);
});
test('each page: its own CSP, noindex, the wren, one heading, a way back; no script, no hint line under the heading (RULES U-10)', () => {
  for (const [f, html] of Object.entries(E.PAGES())) {
    const kind = /data-error="(404|500|offline)"/.exec(html)[1];
    assert.match(html, /<meta http-equiv="Content-Security-Policy" content="[^"]*object-src 'none'/, f); assert.match(html, /<meta name="robots" content="noindex">/, f);
    assert.match(html, /<svg class="wren wren--(light|dark)" aria-hidden="true"/, f + ': the wren, inline (works at any address and offline)');
    assert.equal((html.match(/<h1\b/g) || []).length, 1, f); assert.ok(html.includes(E.KINDS[kind].h1), f);
    assert.doesNotMatch(html, /<script\b/, f); assert.doesNotMatch(html.slice(html.indexOf('<main')), /<p\b/, f + ': no line of text besides the heading');
    const links = [...html.slice(html.indexOf('<main')).matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]+)</g)];
    assert.ok(links.length >= 1, f + ': a way back');
    if (f.startsWith('site/')) {
      assert.ok(links.every(([, h]) => h === '' || h.startsWith('/')), f + ': served at any depth (Hosting 404), so every link is absolute');
      assert.ok(links.some(([, h]) => h === '/'), f + ': the home page'); assert.doesNotMatch(html, /href="\.\.?\//, f);
    } else {
      assert.match(html, /<link rel="stylesheet" href="\.\.\/design\/kit\/index\.css">/, f + ': the kit (the release build rewrites it)');
      assert.ok(links.some(([, h]) => h === './'), f + ': Today');
    }
  }
});
test('the site worker answers navigations of the site only (not /app/, /admin/, files or other sites): 5xx -> 500.html, no network -> offline.html', async () => {
  const scope = 'https://wrenna.app/'; const SW = loadSiteSw(scope); const nav = (p, m = 'navigate') => ({ url: scope + p, mode: m, method: 'GET' });
  assert.ok(SW.ours(nav(''), scope)); assert.ok(SW.ours(nav('app'), scope) === false); assert.ok(!SW.ours(nav('app/diet/'), scope)); assert.ok(!SW.ours(nav('admin/'), scope));
  assert.ok(SW.ours(nav('help-me'), scope)); assert.ok(!SW.ours(nav('landing/landing.js', 'cors'), scope)); assert.ok(!SW.ours({ ...nav(''), method: 'POST' }, scope));
  assert.ok(!SW.ours({ url: 'https://elsewhere.test/', mode: 'navigate', method: 'GET' }, scope));
  const kept = { [scope + '500.html']: new Response('500 page'), [scope + 'offline.html']: new Response('offline page') }; const match = async (u) => kept[u];
  assert.equal(await (await SW.answer(nav(''), async () => new Response('ok', { status: 200 }), match)).text(), 'ok');
  const nf = await SW.answer(nav('x'), async () => new Response('nf', { status: 404 }), match); assert.equal(nf.status, 404, 'a 404 is Hosting\'s own 404 page');
  assert.equal(await (await SW.answer(nav(''), async () => new Response('down', { status: 503 }), match)).text(), '500 page');
  assert.equal(await (await SW.answer(nav(''), async () => { throw new TypeError('offline'); }, match)).text(), 'offline page');
  assert.deepEqual([...SW.PAGES], ['offline.html', '500.html']); for (const p of SW.PAGES) assert.ok(fs.existsSync(path.join(ROOT, 'site', p)));
});
test('wired: the landing registers the site worker after load (https, top window, not the design pages); the app worker knows its error pages', () => {
  const l = read('site/landing/landing.js');
  assert.match(l, /navigator\.serviceWorker\.register\(new URL\('\.\.\/site-sw\.js', import\.meta\.url\)/); assert.match(l, /addEventListener\('load'/); assert.match(l, /window\.top === window/);
  const sw = read('app/sw.js'); for (const p of ['app/404.html', 'app/500.html', 'app/offline.html']) assert.ok(sw.includes(`'${p}'`), p + ' precached in the dev tree');
  assert.match(sw, /errorPage\('404\.html'\)/); assert.match(sw, /errorPage\('500\.html'\)/); assert.match(sw, /errorPage\('offline\.html'\)/);
  assert.match(read('tools/release/hosting-config.js'), /ERROR_PAGES = /);
});
test('app pages: the wren takes its colours from the design tokens (--color-wren-*), so the page holds no hand-written colour (U-2)', () => {
  const U2 = require('../check/u2-tokens.js'), tokens = read('design/tokens.css');
  for (const f of ['app/404.html', 'app/500.html', 'app/offline.html']) {
    const html = E.PAGES()[f], c = U2.count(html);
    assert.deepEqual([c.hex, c.fn, c.px], [0, 0, 0], f + ': hand-written colours or px font sizes');
    const used = [...new Set([...html.matchAll(/var\((--color-wren-[a-z]+)\)/g)].map((m) => m[1]))];
    assert.ok(used.length >= 5, f + ': the wren is coloured by tokens');
    for (const v of used) assert.match(tokens, new RegExp(v + ':\\s*#[0-9A-F]{6};'), v + ' is a token in design/tokens.css');
  }
  // the site pages are self-contained (served at any depth, no kit), so they keep the SVG's own colours, which equal the tokens
  const J = JSON.parse(read('design/tokens.json')).color.wren, svg = read('design/brand/wrenna/mascot/mascot-thinking-light.svg');
  for (const [k, v] of Object.entries(J)) if (!k.startsWith('$') && k !== 'shadow') assert.ok(svg.toUpperCase().includes('"' + v.toUpperCase() + '"'), 'token wren-' + k + ' is a colour of the mascot SVG');
});
