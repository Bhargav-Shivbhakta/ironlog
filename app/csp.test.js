// Door pages (review M7): one Content-Security-Policy on every page, scripts from our own origin (the Firebase SDK is vendored; plus Google sign-in,
// reCAPTCHA for App Check, and Plaid Link, which Google and Plaid serve only from their own hosts), no inline scripts, no plugins; no Google Fonts (self-hosted in design/kit/fonts).
// The grocery barcode reader is a pinned local file whose hash matches the integrity the page checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = ['app/index.html', ...fs.readdirSync(path.join(ROOT, 'app')).filter((d) => fs.existsSync(path.join(ROOT, 'app', d, 'index.html'))).map((d) => `app/${d}/index.html`)];
const cspOf = (t) => (/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(t) || [])[1];
test('every door page carries the same CSP: self-only scripts, no unsafe-inline or eval for scripts, object-src none, no Google Fonts', () => {
  assert.ok(pages.length >= 10); const first = cspOf(fs.readFileSync(path.join(ROOT, pages[0]), 'utf8'));
  for (const p of pages) {
    const t = fs.readFileSync(path.join(ROOT, p), 'utf8'), c = cspOf(t); assert.ok(c, p); assert.equal(c, first, p);
    const script = /script-src ([^;]+)/.exec(c)[1]; assert.match(script, /^'self'/); assert.doesNotMatch(script, /unsafe-inline|unsafe-eval|\*|data:/);
    assert.doesNotMatch(c, /firebasejs|jsdelivr|unpkg|cdnjs/, 'the Firebase SDK and the barcode reader are served from this site');
    assert.match(c, /object-src 'none'/); assert.match(c, /base-uri 'self'/); assert.match(c, /font-src 'self'/);
    assert.doesNotMatch(t, /fonts\.googleapis|fonts\.gstatic|jsdelivr|unpkg|cdnjs/, p);
    assert.doesNotMatch(t.replace(/<script src="[^"]+"><\/script>|<script type="module" src="[^"]+"><\/script>/g, ''), /<script/, `${p}: no inline script in the source page (the build adds hashes for its own)`);
  }
});
test('self-hosted fonts exist and the kit imports them; the barcode reader is local and its integrity matches the file', async () => {
  const css = fs.readFileSync(path.join(ROOT, 'design/kit/fonts.css'), 'utf8');
  for (const m of css.matchAll(/url\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(ROOT, 'design/kit', m[1])), m[1]);
  assert.match(fs.readFileSync(path.join(ROOT, 'design/kit/index.css'), 'utf8'), /@import url\("fonts\.css"\)/);
  const cam = fs.readFileSync(path.join(ROOT, 'features/grocery/camera.js'), 'utf8'); assert.doesNotMatch(cam, /https:\/\/|import\('http/);
  const { ZXING } = await import('../features/grocery/camera.js');
  const h = 'sha384-' + crypto.createHash('sha384').update(fs.readFileSync(path.join(ROOT, ZXING.file))).digest('base64'); assert.equal(ZXING.integrity, h);
});
