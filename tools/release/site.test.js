// The landing site in the release build (tools/release/site.js): site/ at the root of dist/, every relative address still lands on a file.
'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { copySite, rewrite } = require('./site.js');
const ROOT = path.resolve(__dirname, '../..');

test('addresses that leave site/ are rewritten for dist/, where site/ is the root; the rest stay', () => {
  const out = new Set();
  assert.equal(rewrite('<link href="../design/kit/fonts.css"><a href="../app/?screen=create">', 'site/index.html', out), '<link href="design/kit/fonts.css"><a href="app/?screen=create">');
  assert.equal(rewrite("const R = new URL('../../', import.meta.url);", 'site/landing/landing.js', out), "const R = new URL('../', import.meta.url);");
  assert.equal(rewrite("import x from '../../kits/c2/kit.js'; new URL('../../../../app/?screen=create', u)", 'site/landing/sections/c2-tiles/section.js', out), "import x from '../../kits/c2/kit.js'; new URL('../../../app/?screen=create', u)");
  assert.equal(rewrite('<img src="../../../design/brand/wrenna/wordmark/lockup-dark.svg">', 'site/landing/mix/index.html', out), '<img src="../../design/brand/wrenna/wordmark/lockup-dark.svg">');
  assert.deepEqual([...out].sort(), ['app/', 'design/brand/wrenna/wordmark/lockup-dark.svg', 'design/kit/fonts.css'].filter((x) => !x.endsWith('/')).sort());
});
test('the copied site: index.html at the root, no tests or package.json, every page address resolves inside dist/', () => {
  const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-site-'));
  const put = (to, data) => { fs.mkdirSync(path.dirname(path.join(OUT, to)), { recursive: true }); fs.writeFileSync(path.join(OUT, to), data); };
  // what the rest of the build already puts there
  for (const f of ['assets/firebase-config.js', 'app/index.html']) put(f, '');
  for (const f of fs.readdirSync(path.join(ROOT, 'design/kit/fonts'))) put('design/kit/fonts/' + f, '');
  const r = copySite({ root: ROOT, out: OUT, put });
  assert.ok(r.files.includes('index.html') && r.files.includes('landing/landing.js') && r.files.includes('landing/config.schema.json'));
  assert.ok(!r.files.some((f) => /(^|\/)test\/|package\.json$/.test(f)), 'no tests, no package.json');
  assert.ok(r.extra.includes('design/kit/fonts.css'));
  const pages = r.files.filter((f) => f.endsWith('.html') && !f.includes('/sections/'));
  assert.ok(pages.length >= 5);
  for (const p of pages) {
    const h = fs.readFileSync(path.join(OUT, p), 'utf8'), dir = path.dirname(path.join(OUT, p));
    assert.match(h, /<meta http-equiv="Content-Security-Policy" content="[^"]*script-src 'self'/, p + ' CSP');
    assert.doesNotMatch(h, /<script>(?!<\/script>)/, p + ': no inline script (the CSP allows none)');
    for (const m of h.matchAll(/(?:href|src)="((?:\.\.?\/|[a-z])[^"#:]*?)(?:[?#][^"]*)?"/g)) {
      if (/^(https?|mailto|data):/.test(m[1])) continue;
      const f = path.resolve(dir, m[1]); assert.ok(fs.existsSync(f.endsWith('/') ? path.join(f, 'index.html') : f), `${p} -> ${m[1]}`);
    }
  }
  const lj = fs.readFileSync(path.join(OUT, 'landing/landing.js'), 'utf8');
  assert.match(lj, /new URL\('\.\.\/', import\.meta\.url\)/, 'the landing finds the root one level up in dist/');
  fs.rmSync(OUT, { recursive: true, force: true });
});
