#!/usr/bin/env node
'use strict';
/* Firebase Hosting for the release build (LAUNCH-READINESS OP-1, OP-2, SC-5; docs/RELEASE.md section G). One source for three jobs:

     node tools/release/hosting-config.js check                      firebase.json "hosting" equals what this file makes (exit 1 if not)
     node tools/release/hosting-config.js write                      writes it into firebase.json (keeps every other key)
     node tools/release/hosting-config.js deploy --target staging|production [--dist dist] [--out firebase.deploy.json]
         a deploy config for ONE target: firebase.json + one header block per built page with that page's own full CSP (the meta CSP the
         build wrote, with its script hashes) plus frame-ancestors 'none' and upgrade-insecure-requests, which a meta tag cannot carry
     node tools/release/hosting-config.js retarget --dist dist --project <id> --web-config '<the web app config JSON>'
         points a built dist/ at another Firebase project (staging): assets/firebase-config.js, app/config.js PROJECT, and the project's
         hosts in every page's CSP. Fails if the old project id is left anywhere in dist/.

   Headers on every response (but the landing page, which the admin site frames: SAMEORIGIN, 'self'): HSTS (2 years, sub-domains; no preload until the CEO owns the domain for good), X-Frame-Options DENY, a CSP with
   frame-ancestors 'none', nosniff, Referrer-Policy, Permissions-Policy (camera, microphone, location only for this site: barcode, voice,
   place reminders), COOP. Cache: everything no-cache (revalidate; Hosting sends ETags) except hashed files and versioned vendor files
   (a year, immutable). Hosting applies header rules in the order written, so the long-cache rules come last; if a rule earlier in the list
   won instead, a hashed file would only be revalidated more often: safe either way. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const SOURCE_PROJECT = 'iron-log-bfc55';
const REGION = 'us-central1';

const CSP_BASE = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests";
const PERMISSIONS = 'camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), serial=(), bluetooth=(), hid=(), midi=(), magnetometer=(), gyroscope=(), accelerometer=(), display-capture=(), browsing-topics=()';
const NO_CACHE = 'no-cache';
const YEAR = 'public, max-age=31536000, immutable';
const HASHED = '^/(assets|design|features)/.+-[A-Z0-9]{8}\\.(js|css|svg)$';
const LANDING = '^/(index\\.html)?$';
const ERROR_PAGES = '^/(app/)?(404|500|offline)\\.html$';
// the app's door pages (its sign-in and shell) and the admin site are not pages to index; the help centre and legal pages under /app/ are
// (Hosting's regex is RE2: no look-ahead, so the doors are named; tools/release/release-ops.js DOORS)
const DOOR_PAGES = '^/app/((training|diet|todo|schedule|grocery|budget|skin|chores|pledge|water|clock)/)?(index\\.html)?$';

function target(name) {
  const common = [
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Content-Security-Policy', value: CSP_BASE },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: PERMISSIONS },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
    { key: 'Cache-Control', value: NO_CACHE },
  ];
  if (name === 'staging') common.push({ key: 'X-Robots-Tag', value: 'noindex, nofollow' });   // staging is never indexed
  return {
    target: name,
    public: 'dist',
    ignore: ['**/.*', '**/node_modules/**', 'manifest.json', 'widget-budget.json'],   // the build's own reports, not part of the site
    // the landing page is the root (dist/index.html, from site/; tools/release/site.js); the app is at /app/
    rewrites: [
      { source: '/api/client-error', function: { functionId: 'clientError', region: REGION } },
      { source: '/api/landing-event', function: { functionId: 'landingEvent', region: REGION } },
      { source: '/api/landing-waitlist', function: { functionId: 'landingWaitlist', region: REGION } },
      { source: '/api/landing-waitlist-leave', function: { functionId: 'landingWaitlistLeave', region: REGION } },   // site/leave/: remove an address
      { source: '/api/feature-count', function: { functionId: 'featureCount', region: REGION } },      // anonymous screen counts (MK-5)
    ],
    // a path with no file gets /404.html (site/404.html, Hosting's own rule, status 404); the error pages are never indexed (tools/release/error-pages.js)
    headers: [
      { source: '**', headers: common },
      // the landing page alone may be framed, by this site only: the admin site previews it (admin/pages/landing.js)
      { regex: LANDING, headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
      { regex: ERROR_PAGES, headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      { regex: DOOR_PAGES, headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      { source: '/admin/**', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { regex: HASHED, headers: [{ key: 'Cache-Control', value: YEAR }] },
      { source: '/vendor/**', headers: [{ key: 'Cache-Control', value: YEAR }] },
      { source: '/design/kit/fonts/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
    ],
  };
}
const hosting = () => [target('production'), target('staging')];

// The page's meta CSP + what only a header can say. Same page, same policy: the browser enforces both (the intersection).
const cspOf = (html) => (/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html) || [])[1] || null;
const fullCsp = (meta, ancestors = "'none'") => `${meta.replace(/;\s*$/, '')}; frame-ancestors ${ancestors}; upgrade-insecure-requests`;
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f, o) : o.push(f); } return o; };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function pageHeaders(dist) {
  const out = [];
  for (const f of walk(dist).filter((x) => x.endsWith('.html')).sort()) {
    const rel = '/' + path.relative(dist, f).split(path.sep).join('/'); const meta = cspOf(fs.readFileSync(f, 'utf8'));
    if (!meta) throw new Error(`${rel}: no Content-Security-Policy meta tag (every page needs one)`);
    const re = rel.endsWith('/index.html') ? `^${esc(rel.slice(0, -'index.html'.length))}(index\\.html)?$` : `^${esc(rel)}$`;
    out.push({ regex: re, headers: [{ key: 'Content-Security-Policy', value: fullCsp(meta, rel === '/index.html' ? "'self'" : "'none'") }] });
  }
  return out;
}
function deployConfig({ name, dist = path.join(ROOT, 'dist'), base = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8')) }) {
  const t = (base.hosting || []).find((h) => h.target === name); if (!t) throw new Error(`no hosting target ${name} in firebase.json`);
  const h = JSON.parse(JSON.stringify(t)); h.headers.splice(1, 0, ...pageHeaders(dist));    // after the common block, before the cache rules
  return { ...base, hosting: [h] };
}

function retarget({ dist, project, webConfig }) {
  const cfg = typeof webConfig === 'string' ? JSON.parse(webConfig) : webConfig;
  for (const k of ['apiKey', 'authDomain', 'projectId', 'appId']) if (!cfg || typeof cfg[k] !== 'string' || !/^[\w:.-]{3,200}$/.test(cfg[k])) throw new Error(`web config: ${k} missing or odd`);
  if (cfg.projectId !== project) throw new Error('web config is for another project');
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)) throw new Error('not a project id');
  const fc = path.join(dist, 'assets/firebase-config.js');
  const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
  const obj = 'window.IRONLOG_FIREBASE = {\n' + keys.filter((k) => cfg[k]).map((k) => `  ${k}: ${JSON.stringify(String(cfg[k]))}`).join(',\n') + '\n};\n';
  fs.writeFileSync(fc, fs.readFileSync(fc, 'utf8').replace(/window\.IRONLOG_FIREBASE\s*=\s*\{[\s\S]*?\};/, obj.trim()));
  const ac = path.join(dist, 'app/config.js'); const acText = fs.readFileSync(ac, 'utf8');
  if (!/var PROJECT = '[^']*';/.test(acText)) throw new Error('app/config.js has no PROJECT line');
  fs.writeFileSync(ac, acText.replace(/var PROJECT = '[^']*';/, `var PROJECT = '${project}';`));
  let pages = 0;
  for (const f of walk(dist).filter((x) => x.endsWith('.html'))) {
    const t = fs.readFileSync(f, 'utf8'); const n = t.replace(/(<meta http-equiv="Content-Security-Policy" content=")([^"]+)(">)/, (all, a, csp, b) => a + csp
      .split(`https://${SOURCE_PROJECT}.firebaseapp.com`).join(`https://${cfg.authDomain}`)
      .split(`-${SOURCE_PROJECT}.cloudfunctions.net`).join(`-${project}.cloudfunctions.net`) + b);
    if (n !== t) { fs.writeFileSync(f, n); pages++; }
  }
  const left = walk(dist).filter((f) => /\.(html|js|json|webmanifest)$/.test(f) && fs.readFileSync(f, 'utf8').includes(SOURCE_PROJECT));
  if (left.length && project !== SOURCE_PROJECT) throw new Error(`${SOURCE_PROJECT} is still named in: ${left.map((f) => path.relative(dist, f)).join(', ')}`);
  return { pages };
}

if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0], arg = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
  const fj = path.join(ROOT, 'firebase.json');
  try {
    if (cmd === 'check' || cmd === 'write') {
      const cur = JSON.parse(fs.readFileSync(fj, 'utf8')); const want = hosting();
      if (cmd === 'write') { cur.hosting = want; fs.writeFileSync(fj, JSON.stringify(cur, null, 2) + '\n'); console.log('firebase.json hosting written'); }
      else if (JSON.stringify(cur.hosting) !== JSON.stringify(want)) { console.error('firebase.json hosting differs from tools/release/hosting-config.js: run `node tools/release/hosting-config.js write`'); process.exit(1); }
      else console.log('firebase.json hosting: OK');
    } else if (cmd === 'deploy') {
      const name = arg('target'); if (!['staging', 'production'].includes(name)) throw new Error('--target staging|production');
      const out = path.resolve(ROOT, arg('out', 'firebase.deploy.json')); const c = deployConfig({ name, dist: path.resolve(ROOT, arg('dist', 'dist')) });
      fs.writeFileSync(out, JSON.stringify(c, null, 2) + '\n'); console.log(`${path.relative(ROOT, out)}: hosting:${name}, ${c.hosting[0].headers.length} header rules`);
    } else if (cmd === 'retarget') {
      const r = retarget({ dist: path.resolve(ROOT, arg('dist', 'dist')), project: arg('project'), webConfig: arg('web-config') || process.env.FIREBASE_WEB_CONFIG });
      console.log(`dist retargeted to ${arg('project')}: ${r.pages} pages`);
    } else { console.error('usage: hosting-config.js check | write | deploy --target staging|production | retarget --project <id> --web-config <json>'); process.exit(2); }
  } catch (e) { console.error('hosting-config: ' + e.message); process.exit(1); }
}
module.exports = { hosting, target, deployConfig, pageHeaders, retarget, fullCsp, cspOf, CSP_BASE, HASHED, SOURCE_PROJECT };
