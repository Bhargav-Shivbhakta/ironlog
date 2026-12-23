#!/usr/bin/env node
'use strict';
// Where a signed-in door's time to ready goes on slow 4G: marks are written into the COPY of the source (door boot steps and every server read of the
// store). Same set-up as reload-probe.js. ---
// A signed-in reload of the RELEASE build, on the Auth + Firestore emulators: the reload stays signed in (core/identity `ready` waits for the first
// profile answer), and how long a first load, a reload and an offline reload take to be ready. Run inside
//   firebase emulators:exec --only auth,firestore --project demo-hub-e2e "node tools/release/reload-probe.js"
// PROBE_COLD=1 empties the HTTP cache before every measured reload (sign-in kept): a cold start with the real SDK. Server reads are counted per run.
// The tree is copied aside, pointed at the emulators (the same four edits as door-probe.js) and built there; nothing here changes.
const zlib = require('zlib'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', '..'), PROJECT = 'demo-hub-e2e', FS = process.env.FIRESTORE_EMULATOR_HOST, AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!FS || !AUTH) { console.error('run inside firebase emulators:exec (auth, firestore)'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ready-'));
for (const d of fs.readdirSync(ROOT).filter((x) => !/^(\.|node_modules$|dist|test$|functions$|native$)/.test(x))) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true, filter: (f) => !f.includes('node_modules') });
const swap = (file, find, put) => { const f = path.join(tmp, file), t = fs.readFileSync(f, 'utf8'); if (!(find instanceof RegExp ? find.test(t) : t.includes(find))) throw new Error('cannot patch ' + file); fs.writeFileSync(f, t.replace(find, put)); };
swap('app/config.js', /var PROJECT = '[^']*';/, `var PROJECT = '${PROJECT}';`);
swap('app/config.js', /var RELEASED = \[[^\]]*\];/, "var RELEASED = ['today', 'training'];");
fs.writeFileSync(path.join(tmp, 'assets/firebase-config.js'), `window.IRONLOG_FIREBASE = { apiKey: "demo-key", authDomain: "${PROJECT}.firebaseapp.com", projectId: "${PROJECT}", appId: "1:1:web:1" };`);
swap('doors/backends.js', 'auth = sdk.auth.getAuth(app),', `auth = ((a) => (sdk.auth.connectAuthEmulator(a, 'http://${AUTH}', { disableWarnings: true }), a))(sdk.auth.getAuth(app)),`);
swap('data/store/firestore-backend.js', 'const stats = { reads: 0, writes: 0 };', `if (!db) sdk.connectFirestoreEmulator(fs, '${FS.split(':')[0]}', ${Number(FS.split(':')[1])});\n  const stats = { reads: 0, writes: 0 };`);

// marks, in the copy only
const mark = (file, before, label, after = false) => swap(file, before, after ? `${before}\n  console.log('MARK ' + Math.round(performance.now()) + ' ${label}');` : `console.log('MARK ' + Math.round(performance.now()) + ' ${label}');\n  ${before}`);
mark('doors/door.js', 'const bk = await createBackends(', 'boot: before backends');
mark('doors/door.js', '// signed-in build only (doors/account.js', 'boot: identity ready');
mark('doors/door.js', 'const real = bk.mode', 'boot: before hub setup');
mark('doors/door.js', 'const router = createRouter(', 'boot: before router and app');
mark('doors/door.js', 'switching().then((m) => m.followSwitch', 'boot: first render done');
// every server read of the store is timed where the call stands (whatever wraps it)
for (const [fn, label] of [["backend.get(loc.path, { source: 'server' })", 'get'], ["backend.query(loc.coll, q, { source: 'server' })", 'query']]) swap('data/store/store.js', new RegExp(fn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), `(async () => { const t = performance.now(); console.log('MARK ' + Math.round(t) + ' server ${label} start ' + (loc.path || loc.coll)); try { return await ${fn}; } finally { console.log('MARK ' + Math.round(performance.now()) + ' server ${label} end ' + (loc.path || loc.coll) + ' after ' + Math.round(performance.now() - t)); } })()`);
mark('doors/backends.js', 'const sdk = await loadSdk(', 'backends: config read');
mark('doors/backends.js', 'let check = null;', 'backends: sdk imported');
swap('data/store/firestore-backend.js', /stats\.reads\+\+;(?=\s+return \{ exists)/, "stats.reads++; console.log('MARK read ' + path); ");
swap('data/store/firestore-backend.js', 'stats.reads += Math.max(1, s.size); ', "stats.reads += Math.max(1, s.size); for (let n = 0; n < Math.max(1, s.size); n++) console.log('MARK read ' + coll + ' ' + JSON.stringify(q.where)); ");
const COLD = !!process.env.PROBE_COLD;
const built = spawnSync(process.execPath, [path.join(tmp, 'tools/release/build.js'), '--no-budget'], { encoding: 'utf8', env: process.env });
if (built.status) { console.error(built.stdout + built.stderr); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const file = path.join(tmp, 'dist', path.normalize(p));
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { r.writeHead(404); return r.end(); } const body = fs.readFileSync(file), etag = '"' + require('crypto').createHash('sha1').update(body).digest('hex') + '"', head = { 'cache-control': 'max-age=600', etag };       // the host answers 304 to a revalidation (the SDK check asks with no-cache)
  if (q.headers['if-none-match'] === etag) { r.writeHead(304, head); return r.end(); }
  r.writeHead(200, { ...head, 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-encoding': 'gzip' }); r.end(zlib.gzipSync(body)); });
const send = (host, method, url, body, headers = {}) => new Promise((ok, no) => { const q = http.request(`http://${host}${url}`, { method, headers: { 'content-type': 'application/json', ...headers } }, (r) => { let t = ''; r.on('data', (d) => (t += d)); r.on('end', () => ok({ status: r.statusCode, json: t ? JSON.parse(t) : {} })); }); q.on('error', no); q.end(JSON.stringify(body)); });
// a made-up account and its profile, as the server leaves it (the profile document is written with the emulator's owner token)
async function makeAccount() {
  const a = await send(AUTH, 'POST', '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', { email: 'alex@example.test', password: 'example-pw-alex', returnSecureToken: true });
  const p = await send(FS, 'PATCH', `/v1/projects/${PROJECT}/databases/(default)/documents/users/${a.json.localId}`, { fields: { displayName: { stringValue: 'Alex' }, ageBand: { stringValue: 'adult' } } }, { authorization: 'Bearer owner' });
  if (p.status !== 200) throw new Error('profile not written: ' + p.status);
}
(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); await makeAccount();
  const base = 'http://127.0.0.1:' + server.address().port + '/', b = await chromium.launch();
  for (const [door, url] of [['calendar', 'app/index.html#calendar'], ['today', 'app/index.html'], ['training', 'app/training/']].filter((d) => !process.env.PROBE_DOORS || process.env.PROBE_DOORS.split(',').includes(d[0]))) {
    for (const sw of COLD ? ['block'] : ['block', 'allow']) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, bypassCSP: true, serviceWorkers: sw });
      await ctx.addInitScript(() => { let v; Object.defineProperty(window, '__today', { configurable: true, get: () => v, set: (x) => { v = x; window.__readyAt = Math.round(performance.now()); console.log('MARK ' + window.__readyAt + ' READY'); } }); });
      const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p); let said = [];
      p.on('console', (m) => { if (m.text().startsWith('MARK ')) said.push(m.text().slice(5)); }); p.on('pageerror', (e) => said.push('ERROR ' + e.message));
      await p.goto(base + url); await p.waitForSelector('input[name="password"]', { timeout: 40000 });
      await p.fill('input[type="email"]', 'alex@example.test'); await p.fill('input[name="password"]', 'example-pw-alex'); await p.press('input[name="password"]', 'Enter');
      await p.waitForFunction(() => window.__readyAt, null, { timeout: 60000 }); await p.waitForTimeout(8000);
      await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      for (let i = 0; i < 3; i++) {
        if (COLD) await cdp.send('Network.clearBrowserCache');
        said = []; await p.reload(); await p.waitForFunction(() => window.__readyAt, null, { timeout: 60000, polling: 100 }).catch(() => said.push('never ready')); await p.waitForTimeout(15000);
        const reads = said.filter((x) => x.startsWith('read ')); said = said.filter((x) => !x.startsWith('read '));
        const slow = await p.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.responseEnd <= (window.__readyAt || 1e9)).sort((x, y) => y.responseEnd - x.responseEnd).slice(0, 4).map((e) => Math.round(e.startTime) + '-' + Math.round(e.responseEnd) + ' ' + e.name.split('/').slice(-2).join('/').slice(0, 60)));
        console.log(`== ${door} sw=${sw}${COLD ? ' cold' : ''} run ${i + 1}: server reads ${reads.length} (distinct ${new Set(reads).size}), server asks ${said.filter((x) => /^\d+ server (get|query) start/.test(x)).length}, ready ${await p.evaluate(() => window.__readyAt)}\n  ${said.join('\n  ')}\n  last files before ready: ${slow.join(' | ')}`);
      }
      await ctx.close();
    }
  }
  await b.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
