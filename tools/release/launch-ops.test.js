// Launch platform checks (launch builder B, 2026-12-22): production hosting and its headers, the manual deploy and CodeQL workflows,
// the help centre, the brand name in user-facing text, no third-party art in the new app or the build, the restore drill's comparison,
// and the Cloud Monitoring policies. Run: node --test tools/release/launch-ops.test.js
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '../..');
const H = require('./hosting-config.js'); const help = require('./help-pages.js'); const drill = require('./restore-drill.js');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const walk = (d, o = []) => { if (!fs.existsSync(d)) return o; for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', '.git'].includes(e.name)) continue; const f = path.join(d, e.name); e.isDirectory() ? walk(f, o) : o.push(f); } return o; };
const hdr = (block, key) => ((block.headers || []).find((h) => h.key.toLowerCase() === key.toLowerCase()) || {}).value;

// -- hosting -----------------------------------------------------------------------------------------------------------------------
test('firebase.json hosting is the generated config: production and staging targets on dist/, every security header, no-cache by default', () => {
  const fj = JSON.parse(read('firebase.json')); assert.deepEqual(fj.hosting, H.hosting(), 'run: node tools/release/hosting-config.js write');
  assert.ok(fj.functions && fj.firestore && fj.storage && fj.emulators, 'the other keys are kept');
  for (const t of fj.hosting) {
    assert.equal(t.public, 'dist'); assert.ok(t.ignore.includes('manifest.json'));
    const all = t.headers[0]; assert.equal(all.source, '**');
    assert.match(hdr(all, 'Content-Security-Policy'), /frame-ancestors 'none'/); assert.match(hdr(all, 'Content-Security-Policy'), /object-src 'none'/);
    assert.equal(hdr(all, 'X-Frame-Options'), 'DENY'); assert.match(hdr(all, 'Strict-Transport-Security'), /^max-age=(\d+); includeSubDomains$/);
    assert.ok(Number(/max-age=(\d+)/.exec(hdr(all, 'Strict-Transport-Security'))[1]) >= 31536000);
    assert.equal(hdr(all, 'Referrer-Policy'), 'strict-origin-when-cross-origin'); assert.match(hdr(all, 'Permissions-Policy'), /camera=\(self\).*payment=\(\)/);
    assert.equal(hdr(all, 'X-Content-Type-Options'), 'nosniff'); assert.equal(hdr(all, 'Cache-Control'), 'no-cache');
    assert.deepEqual(t.rewrites, [{ source: '/api/client-error', function: { functionId: 'clientError', region: 'us-central1' } },
      { source: '/api/landing-event', function: { functionId: 'landingEvent', region: 'us-central1' } }, { source: '/api/landing-waitlist', function: { functionId: 'landingWaitlist', region: 'us-central1' } },
      { source: '/api/landing-waitlist-leave', function: { functionId: 'landingWaitlistLeave', region: 'us-central1' } },
      { source: '/api/feature-count', function: { functionId: 'featureCount', region: 'us-central1' } }]);
    const err = t.headers.find((b) => b.regex && new RegExp(b.regex).test('/404.html')); assert.ok(err && new RegExp(err.regex).test('/app/offline.html') && !new RegExp(err.regex).test('/index.html'));
    assert.equal(hdr(err, 'X-Robots-Tag'), 'noindex', 'the error pages are never indexed');
    assert.ok(!(t.redirects || []).some((r) => r.source === '/' || r.source === '/index.html'), 'the root is the landing page (site/index.html), not a redirect to the app');
  }
  assert.equal(hdr(fj.hosting.find((t) => t.target === 'staging').headers[0], 'X-Robots-Tag'), 'noindex, nofollow');
  assert.equal(hdr(fj.hosting.find((t) => t.target === 'production').headers[0], 'X-Robots-Tag'), undefined);
});
test('cache rules: hashed build files a year, door pages, sw.js, config and the Firebase settings no-cache, whichever matching rule wins', () => {
  const t = H.target('production'); const re = new RegExp(H.HASHED);
  const glob = (g, p) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '§').replace(/\*/g, '[^/]*').replace(/§/g, '.*') + '$').test(p);
  const rules = (p) => t.headers.filter((b) => (b.regex ? new RegExp(b.regex).test(p) : glob(b.source, p))).map((b) => hdr(b, 'Cache-Control')).filter(Boolean);
  for (const p of ['/assets/boot-GBMURDX4.js', '/assets/chunk-22RBVD6V.js', '/design/kit/index-M5YA4MAG.css', '/design/kit/icons-ABCDEF12.svg', '/vendor/firebase/12.0.0/firebase-app.js']) assert.ok(rules(p).at(-1).includes('immutable'), p);
  for (const p of ['/app/index.html', '/app/diet/', '/app/sw.js', '/app/config.js', '/assets/firebase-config.js', '/app/home-hub.webmanifest', '/assets/today.css', '/app/help/help.css']) { assert.ok(!re.test(p), p); assert.deepEqual(rules(p), ['no-cache'], p); }
});
function fakeDist() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wr-dist-')); const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
  const csp = (x) => `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'sha256-AAA='; connect-src 'self' https://us-central1-${x}.cloudfunctions.net; frame-src https://${x}.firebaseapp.com; object-src 'none'; base-uri 'self'; form-action 'self'">`;
  put('app/index.html', `<html><head>${csp(H.SOURCE_PROJECT)}</head></html>`); put('app/diet/index.html', `<html><head>${csp(H.SOURCE_PROJECT)}</head></html>`); put('app/help/billing.html', `<html><head>${csp(H.SOURCE_PROJECT)}</head></html>`);
  put('assets/firebase-config.js', `/* x */\nwindow.IRONLOG_FIREBASE = {\n  apiKey: "k",\n  projectId: "${H.SOURCE_PROJECT}"\n};\n(function(){})();\n`);
  put('app/config.js', `(function(){ var PROJECT = '${H.SOURCE_PROJECT}'; })();`); return d;
}
test('deploy config: one block per built page with that page\'s own CSP plus frame-ancestors; a page without a CSP stops the deploy', () => {
  const d = fakeDist(); const c = H.deployConfig({ name: 'staging', dist: d });
  assert.equal(c.hosting.length, 1); assert.equal(c.hosting[0].target, 'staging'); assert.ok(c.functions, 'functions, rules and storage stay in the deploy config');
  const pages = c.hosting[0].headers.filter((b) => b.regex && b.regex.startsWith('^/app') && hdr(b, 'Content-Security-Policy'));
  assert.deepEqual(pages.map((b) => b.regex).sort(), ['^/app/(index\\.html)?$', '^/app/diet/(index\\.html)?$', '^/app/help/billing\\.html$']);
  for (const b of pages) { const v = hdr(b, 'Content-Security-Policy'); assert.match(v, /script-src 'self' 'sha256-AAA='/); assert.match(v, /frame-ancestors 'none'; upgrade-insecure-requests$/); }
  assert.ok(new RegExp(pages.find((b) => b.regex.includes('diet')).regex).test('/app/diet/'));
  fs.writeFileSync(path.join(d, 'app/bad.html'), '<html></html>'); assert.throws(() => H.deployConfig({ name: 'staging', dist: d }), /no Content-Security-Policy/);
  assert.throws(() => H.deployConfig({ name: 'nope', dist: d }), /no hosting target/);
});
test('retarget: a build for staging names only the staging project (settings file, app/config.js, page CSPs); bad input is refused', () => {
  const d = fakeDist(); const cfg = { apiKey: 'AIzaStaging', authDomain: 'wr-staging.firebaseapp.com', projectId: 'wr-staging', appId: '1:2:web:3', storageBucket: 'wr-staging.firebasestorage.app', messagingSenderId: '2' };
  H.retarget({ dist: d, project: 'wr-staging', webConfig: JSON.stringify(cfg) });
  for (const f of walk(d)) assert.ok(!fs.readFileSync(f, 'utf8').includes(H.SOURCE_PROJECT), f);
  assert.match(fs.readFileSync(path.join(d, 'app/config.js'), 'utf8'), /var PROJECT = 'wr-staging';/);
  const fc = fs.readFileSync(path.join(d, 'assets/firebase-config.js'), 'utf8'); assert.match(fc, /projectId: "wr-staging"/); assert.match(fc, /\(function\(\)\{\}\)\(\);/, 'the rest of the file is kept');
  assert.match(fs.readFileSync(path.join(d, 'app/diet/index.html'), 'utf8'), /us-central1-wr-staging\.cloudfunctions\.net; frame-src https:\/\/wr-staging\.firebaseapp\.com/);
  assert.throws(() => H.retarget({ dist: fakeDist(), project: 'wr-staging', webConfig: { ...cfg, projectId: 'other-project' } }), /another project/);
  assert.throws(() => H.retarget({ dist: fakeDist(), project: 'wr-staging', webConfig: { ...cfg, apiKey: '"><script>' } }), /apiKey/);
});

// -- workflows ---------------------------------------------------------------------------------------------------------------------
const PIN = /uses:\s*[\w.-]+\/[\w./-]+@([0-9a-f]{40})\s+#\s*v\d/;
test('deploy workflow: manual only, tests and build first, OIDC (or a key in an environment secret), no secret in the repo, pinned actions', () => {
  const y = read('.github/workflows/deploy.yml'); const on = /\non:\n([\s\S]*?)\npermissions:/.exec(y)[1];
  assert.match(on, /^\s+workflow_dispatch:/m); assert.doesNotMatch(on, /^\s{2}(push|pull_request|schedule|workflow_run|release):/m, 'only Run workflow starts it');
  assert.match(y, /\npermissions:\n\s+contents: read\n/); assert.equal((y.match(/id-token: write/g) || []).length, 1, 'only the deploy job may ask for the OIDC token');
  assert.match(y, /deploy:\n\s+needs: checks/); assert.match(y, /environment: \$\{\{ inputs\.target \}\}/);
  for (const step of ['Node tests', 'Functions tests', 'Release build', 'hosting-config.js check', 'help-pages.js --check']) assert.ok(y.includes(step), step);
  assert.ok(y.indexOf('Release build') < y.indexOf('firebase deploy'));
  assert.match(y, /workload_identity_provider: \$\{\{ vars\.GCP_WIF_PROVIDER \}\}/); assert.match(y, /credentials_json: \$\{\{ secrets\.GCP_DEPLOY_KEY \}\}/);
  assert.doesNotMatch(y, /"type":\s*"service_account"|private_key|AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}/);
  for (const line of y.split('\n').filter((l) => /^\s+(run:|- run:)|^\s{10}\S/.test(l))) assert.doesNotMatch(line, /\$\{\{\s*(inputs|github\.event)/, `no expression inside a script: ${line.trim()}`);
  const uses = y.split('\n').filter((l) => /uses:/.test(l)); assert.ok(uses.length >= 5); for (const u of uses) assert.match(u, PIN, u.trim());
  assert.match(y, /production.*hosting\+backend|PARTS" != hosting/); assert.match(y, /wrenna\.example/);
});
test('CodeQL workflow: JavaScript and the workflows, security-extended, results upload only, pinned', () => {
  const y = read('.github/workflows/codeql.yml');
  assert.match(y, /language: \[javascript-typescript, actions\]/); assert.match(y, /queries: security-extended/); assert.match(y, /security-events: write/);
  assert.doesNotMatch(y, /contents: write|id-token/); for (const u of y.split('\n').filter((l) => /uses:/.test(l))) assert.match(u, PIN, u.trim());
});

// -- help centre -------------------------------------------------------------------------------------------------------------------
test('help centre: the pages are what help-pages.js writes, carry the door CSP, link only to pages that exist, and name the support address', () => {
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'help-pages.js'), '--check'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  const doorCsp = /content="([^"]+)"/.exec(/<meta http-equiv="Content-Security-Policy"[^>]+>/.exec(read('app/index.html'))[0])[1];
  const files = help.all().map((p) => p.file); for (const need of ['index', 'getting-started', 'sharing', 'privacy', 'billing', 'apps', 'contact']) assert.ok(files.includes(need + '.html'), need);
  for (const f of files) {
    const t = read('app/help/' + f); assert.ok(t.includes(`content="${doorCsp}"`), f); assert.doesNotMatch(t, /<script/i, f); assert.doesNotMatch(t, /Home Hub/, f);
    assert.match(t, new RegExp(`<title>[^<]+ · ${help.BRAND} Help</title>`));
    for (const [, href] of t.matchAll(/href="([^"#:]+)(#[^"]*)?"/g)) assert.ok(fs.existsSync(path.join(ROOT, 'app/help', href)), `${f} -> ${href}`);
    assert.ok(t.split('\n').length < 400);
  }
  assert.ok(read('app/help/contact.html').includes(help.SUPPORT) && read('app/help/contact.html').includes(help.SECURITY));
  const apps = read('app/help/apps.html'); for (const a of ['Today', 'Calendar', 'Clock', 'Training', 'Diet', 'Water', 'Skin', 'Pledge', 'To-Do', 'Schedule', 'Grocery', 'Budget', 'Chores', 'Notes']) assert.match(apps, new RegExp(`<h2 id="[a-z]+">${a}`), a);
});

// -- brand name and third-party art ------------------------------------------------------------------------------------------------
// string literals of a JS file (comments skipped); good enough for this codebase's style
function stringsOf(src) {
  const out = []; let i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === '"' || c === "'" || c === '`') { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; if (c !== '`' && src[j] === '\n') break; j++; } out.push(src.slice(i + 1, j)); i = j + 1; continue; }
    i++;
  }
  return out;
}
const NEW_APP = ['features', 'engines', 'core', 'doors', 'app', 'helper', 'data', 'native', 'functions'];
test('brand: no user-facing "Home Hub" in the new app or the server (comments about the old Hub are fine)', () => {
  assert.deepEqual(stringsOf("a('x Home Hub') // Home Hub\n/* Home Hub */ b(`y`)"), ['x Home Hub', 'y']);
  const bad = [];
  for (const top of NEW_APP) for (const f of walk(path.join(ROOT, top))) {
    const rel = path.relative(ROOT, f); if (/\.test\.(js|mjs)$|\/test\/|\/fixtures\//.test(rel)) continue;
    if (/\.(js|mjs)$/.test(f)) { if (stringsOf(fs.readFileSync(f, 'utf8')).some((s) => s.includes('Home Hub'))) bad.push(rel); }
    else if (/\.(html|webmanifest)$/.test(f)) { if (fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '').includes('Home Hub')) bad.push(rel); }
  }
  assert.deepEqual(bad, []);
});
const ART = /porsche|banners\/custom|don-vito|corleone|thomas-shelby|harvey-specter|jon-snow|james-bond|john-wick|rocky-balboa|chess-king|gold-vault|leather-briefcase|luxury-yacht|mansion-gates|penthouse-office|private-jet|rotary-telephone|speedboat|tailored-suit|vintage-sedan/i;
test('third-party art: none of the film/TV banners or car photos is in, or linked from, the new app, the help centre or the release build', () => {
  const bad = [];
  for (const top of [...NEW_APP, 'design/kit', 'design/brand', 'dist']) for (const f of walk(path.join(ROOT, top))) {
    const rel = path.relative(ROOT, f); if (rel.endsWith('launch-ops.test.js')) continue;
    if (ART.test(rel)) bad.push(rel + ' (file)');
    else if (/\.(js|css|html|json|webmanifest|svg)$/.test(f) && ART.test(fs.readFileSync(f, 'utf8'))) bad.push(rel + ' (reference)');
  }
  assert.deepEqual(bad, []);
  // they live only in the OLD Hub's files, which go at Release 2 with the history rewrite (docs/RELEASE.md L)
  const old = walk(path.join(ROOT, 'assets/banners')).map((f) => path.relative(ROOT, f)); if (old.length) assert.ok(old.every((f) => f.startsWith('assets/banners/')));
});

// -- restore drill, monitoring policies --------------------------------------------------------------------------------------------
test('restore drill: same, close (writes during the export) and different counts; a missing collection fails; never (default)', () => {
  const rec = { top: { users: 1000, households: 10 }, groups: { tasks: 50000 } };
  let r = drill.compare(rec, { top: { users: 1000, households: 10 }, groups: { tasks: 50000 } }); assert.equal(r.pass, true); assert.ok(r.rows.every((x) => x.verdict === 'same'));
  r = drill.compare(rec, { top: { users: 1003, households: 10 }, groups: { tasks: 50200 } }); assert.equal(r.pass, true); assert.deepEqual(r.rows.map((x) => x.verdict), ['close', 'same', 'close']);
  r = drill.compare(rec, { top: { users: 900, households: 10 }, groups: { tasks: 50000 } }); assert.equal(r.pass, false);
  r = drill.compare(rec, { top: { users: 1000 }, groups: { tasks: 50000 } }); assert.equal(r.pass, false); assert.equal(r.rows[1].verdict, 'MISSING');
  assert.equal(drill.compare({ top: {}, groups: {} }, {}).pass, false, 'nothing recorded proves nothing');
  assert.equal(drill.SCRATCH_OK.test('(default)'), false); assert.equal(drill.scratchName('2026-12-21'), 'restore-drill-20261221');
  const steps = drill.plan({ project: 'p-1234', day: '2026-12-21', bucket: 'b', scratch: 'restore-drill-20261221' });
  assert.deepEqual(steps[1][1], ['firestore', 'import', 'gs://b/daily/2026-12-21', '--database=restore-drill-20261221', '--project=p-1234']);
  const dry = cp.spawnSync(process.execPath, [path.join(__dirname, 'restore-drill.js'), '--project', 'demo-proj', '--day', '2026-12-21'], { encoding: 'utf8' });
  assert.equal(dry.status, 0, dry.stderr); assert.match(dry.stdout, /Dry run: nothing was done/);
  const bad = cp.spawnSync(process.execPath, [path.join(__dirname, 'restore-drill.js'), '--project', 'demo-proj', '--scratch', '(default)'], { encoding: 'utf8' }); assert.equal(bad.status, 1);
});
test('Cloud Monitoring alert policies: valid JSON on the same Firestore metrics the hourly watch reads', () => {
  const { METRICS } = require('../../functions/ops/usage-watch.js');
  for (const [k, f] of [['reads', 'firestore-reads.json'], ['writes', 'firestore-writes.json']]) {
    const p = JSON.parse(read('tools/ops/monitoring/' + f)); const c = p.conditions[0].conditionThreshold;
    assert.ok(c.filter.includes(METRICS[k])); assert.equal(c.comparison, 'COMPARISON_GT'); assert.ok(c.thresholdValue > 0); assert.match(p.documentation.content, /docs\/runbooks\//);
  }
});
