// Images on the public site and in the app pages (launch ops 2026-12-23): vector (SVG) or WebP/AVIF, always with width and height (no layout
// shift), and lazy when below the first screen. Run: node --test tools/release/images.test.js
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', 'test'].includes(e.name)) continue; const f = path.join(d, e.name); e.isDirectory() ? walk(f, o) : o.push(f); } return o; };
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
// the Open Graph card is fetched by other sites' crawlers, many of which do not read WebP: PNG on purpose, never shown on a page
const RASTER_OK = new Set(['site/landing/og.png']);

test('no raster image file in site/ or app/ but WebP or AVIF (the social card excepted)', () => {
  const bad = [...walk(path.join(ROOT, 'site')), ...walk(path.join(ROOT, 'app'))].map(rel).filter((f) => /\.(png|jpe?g|gif|bmp)$/i.test(f) && !RASTER_OK.has(f));
  assert.deepEqual(bad, []);
  assert.ok(!/<img[^>]+og\.png/.test(fs.readFileSync(path.join(ROOT, 'site/index.html'), 'utf8')), 'the card is not shown on the page');
});
test('every <img> in the site, its sections and the app pages: SVG, WebP or AVIF, with width and height; below the first screen, lazy', () => {
  const files = [...walk(path.join(ROOT, 'site')).filter((f) => f.endsWith('.html')), ...walk(path.join(ROOT, 'app')).filter((f) => f.endsWith('.html'))];
  let n = 0;
  for (const f of files) {
    const h = fs.readFileSync(f, 'utf8'), name = rel(f), section = /\/sections\/([^/]+)\//.exec(name);
    // "the first screen": in a page, the part before its first heading's section ends; in a section module, only nav and hero sections
    const firstScreenEnd = section ? (/nav|hero/.test(section[1]) ? Infinity : 0) : (() => { const i = h.search(/<\/section>|<h1\b/); return i < 0 ? Infinity : i; })();
    for (const m of h.matchAll(/<img\b[^>]*>/g)) {
      n++; const tag = m[0], src = (/\ssrc="([^"]+)"/.exec(tag) || [])[1] || '';
      assert.match(src.split(/[?#]/)[0], /\.(svg|webp|avif)$/i, `${name}: ${tag}`);
      assert.match(tag, /\swidth="\d+"/, `${name}: width on ${tag}`); assert.match(tag, /\sheight="\d+"/, `${name}: height on ${tag}`);
      if (m.index > firstScreenEnd) assert.match(tag, /\sloading="lazy"/, `${name}: below the first screen, so loading="lazy": ${tag}`);
    }
  }
  assert.ok(n > 20, 'found the images');
});
