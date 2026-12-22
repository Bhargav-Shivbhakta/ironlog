#!/usr/bin/env node
'use strict';
/* The support addresses set on the admin site (Firestore document site/support, public) go into the built help centre:
     node tools/release/support-config.js [--dist dist] [--project <id>]
   Replaces the placeholder addresses of tools/release/help-pages.js in dist/app/help/*.html. No document, or an address not set: the
   placeholder stays (and the production deploy refuses it). The service worker's version changes with the pages. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { SUPPORT, PRIVACY, SECURITY } = require('./help-pages.js');
const ROOT = path.resolve(__dirname, '../..');
const PLACEHOLDERS = { supportEmail: SUPPORT, privacyEmail: PRIVACY, securityEmail: SECURITY };
// stricter than an address needs to be: it goes into HTML, a mailto: link and nowhere else
const EMAIL = /^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

function apply(dist, support) {
  const swaps = Object.entries(PLACEHOLDERS).filter(([k]) => typeof support[k] === 'string' && support[k].length <= 254 && EMAIL.test(support[k]));
  const dir = path.join(dist, 'app/help'); let pages = 0; const hash = crypto.createHash('sha1');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.html')).sort()) {
    const file = path.join(dir, f); const text = fs.readFileSync(file, 'utf8');
    const next = swaps.reduce((t, [k, placeholder]) => t.split(placeholder).join(support[k]), text);
    if (next !== text) { fs.writeFileSync(file, next); pages++; }
    hash.update(next);
  }
  const sw = path.join(dist, 'app/sw.js');
  if (pages && fs.existsSync(sw)) fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const VERSION = '([^'-]*)[^']*';/, (all, v) => `const VERSION = '${v}-${hash.digest('hex').slice(0, 6)}';`));
  return { pages, set: swaps.map(([k]) => k) };
}

async function read(project, get = fetch) {
  const r = await get(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/site/support`);
  if (r.status === 404) return {};
  if (!r.ok) throw new Error(`site/support: HTTP ${r.status}`);
  return Object.fromEntries(Object.entries((await r.json()).fields || {}).map(([k, v]) => [k, v.stringValue]));
}

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
  (async () => {
    const dist = path.resolve(ROOT, arg('dist', 'dist'));
    const project = arg('project') || (/projectId:\s*["']([a-z0-9-]+)["']/.exec(fs.readFileSync(path.join(dist, 'assets/firebase-config.js'), 'utf8')) || [])[1];
    if (!project) throw new Error('no project id: give --project');
    const r = apply(dist, await read(project));
    console.log(`support addresses: ${r.set.length ? r.set.join(', ') + ' set on ' + r.pages + ' help pages' : 'none set; the placeholders stay'}`);
  })().catch((e) => { console.error('support-config: ' + e.message); process.exit(1); });
}
module.exports = { apply, read };
