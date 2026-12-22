#!/usr/bin/env node
'use strict';
// A signed-in reload of the RELEASE build, on the Auth + Firestore emulators: the reload stays signed in (core/identity `ready` waits for the first
// profile answer), and how long a first load, a reload and an offline reload take to be ready. Run inside
//   firebase emulators:exec --only auth,firestore --project demo-hub-e2e "node tools/release/reload-probe.js"
// The tree is copied aside, pointed at the emulators (the same four edits as door-probe.js) and built there; nothing here changes.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', '..'), PROJECT = 'demo-hub-e2e', FS = process.env.FIRESTORE_EMULATOR_HOST, AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!FS || !AUTH) { console.error('run inside firebase emulators:exec (auth, firestore)'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reload-'));
for (const d of fs.readdirSync(ROOT).filter((x) => !/^(\.|node_modules$|dist|test$|functions$|native$)/.test(x))) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true, filter: (f) => !f.includes('node_modules') });
const swap = (file, find, put) => { const f = path.join(tmp, file), t = fs.readFileSync(f, 'utf8'); if (!(find instanceof RegExp ? find.test(t) : t.includes(find))) throw new Error('cannot patch ' + file); fs.writeFileSync(f, t.replace(find, put)); };
swap('app/config.js', /var PROJECT = '[^']*';/, `var PROJECT = '${PROJECT}';`);
swap('app/config.js', /var RELEASED = \[[^\]]*\];/, "var RELEASED = ['today', 'training'];");
fs.writeFileSync(path.join(tmp, 'assets/firebase-config.js'), `window.IRONLOG_FIREBASE = { apiKey: "demo-key", authDomain: "${PROJECT}.firebaseapp.com", projectId: "${PROJECT}", appId: "1:1:web:1" };`);
swap('doors/backends.js', 'auth = sdk.auth.getAuth(app),', `auth = ((a) => (sdk.auth.connectAuthEmulator(a, 'http://${AUTH}', { disableWarnings: true }), a))(sdk.auth.getAuth(app)),`);
swap('data/store/firestore-backend.js', 'const stats = { reads: 0, writes: 0 };', `if (!db) sdk.connectFirestoreEmulator(fs, '${FS.split(':')[0]}', ${Number(FS.split(':')[1])});\n  const stats = { reads: 0, writes: 0 };`);
const built = spawnSync(process.execPath, [path.join(tmp, 'tools/release/build.js'), '--no-budget'], { encoding: 'utf8', env: process.env });
if (built.status) { console.error(built.stdout + built.stderr); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const file = path.join(tmp, 'dist', path.normalize(p));
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(fs.readFileSync(file)); });
const send = (host, method, url, body, headers = {}) => new Promise((ok, no) => { const q = http.request(`http://${host}${url}`, { method, headers: { 'content-type': 'application/json', ...headers } }, (r) => { let t = ''; r.on('data', (d) => (t += d)); r.on('end', () => ok({ status: r.statusCode, json: t ? JSON.parse(t) : {} })); }); q.on('error', no); q.end(JSON.stringify(body)); });
// a made-up account and its profile, as the server leaves it (the profile document is written with the emulator's owner token)
async function makeAccount() {
  const a = await send(AUTH, 'POST', '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', { email: 'alex@example.test', password: 'example-pw-alex', returnSecureToken: true });
  const p = await send(FS, 'PATCH', `/v1/projects/${PROJECT}/databases/(default)/documents/users/${a.json.localId}`, { fields: { displayName: { stringValue: 'Alex' }, ageBand: { stringValue: 'adult' } } }, { authorization: 'Bearer owner' });
  if (p.status !== 200) throw new Error('profile not written: ' + p.status);
}
(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); await makeAccount();
  const base = 'http://127.0.0.1:' + server.address().port + '/', b = await chromium.launch(); let fails = 0;
  const ok = (c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
  for (const [door, url] of [['today', 'app/index.html'], ['notes', 'app/index.html#notes'], ['training', 'app/training/']]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, bypassCSP: true, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { let v; Object.defineProperty(window, '__today', { configurable: true, get: () => v, set: (x) => { v = x; window.__readyAt = Math.round(performance.now()); } }); });
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), errs = [], said = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => said.push(m.type() + ': ' + m.text().slice(0, 200))); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const state = async () => { await p.waitForFunction(() => window.__readyAt || document.querySelector('input[name="password"]'), null, { timeout: 40000, polling: 100 }).catch(() => {}); return p.evaluate(() => ({ ready: window.__readyAt || null, signIn: !!document.querySelector('input[name="password"]') })); };
    await p.goto(base + url);
    await p.waitForSelector('input[name="password"]', { timeout: 40000 });
    await p.fill('input[type="email"]', 'alex@example.test'); await p.fill('input[name="password"]', 'example-pw-alex'); const t0 = Date.now(); await p.press('input[name="password"]', 'Enter');
    await p.waitForFunction(() => window.__readyAt, null, { timeout: 40000, polling: 100 }).catch(async () => { throw new Error(`${door}: never ready after sign-in. Screen: ${(await p.locator('body').innerText().catch(() => '')).slice(0, 300)} | console: ${said.slice(-8).join(' / ')}`); }); console.log(`${door}: signed in, ready ${Date.now() - t0} ms after Enter`);
    await p.waitForTimeout(3000);
    const times = [];
    for (let i = 0; i < 5; i++) { await p.reload(); const s = await state(); await p.waitForTimeout(1500); const after = await p.evaluate(() => !!document.querySelector('input[name="password"]')); ok(s.ready && !s.signIn && !after, `${door}: reload ${i + 1} stays signed in (ready ${s.ready} ms)`); times.push(s.ready); }
    console.log(`${door}: reload ready median ${times.sort((x, y) => x - y)[2]} ms (no network delay, CPU 4x)`);
    // offline: the emulators cannot be reached, the files and the device's saved profile can
    await ctx.route((u) => u.host === FS || u.host === AUTH, (r) => r.abort());
    await p.reload(); const off = await state(); ok(off.ready && !off.signIn, `${door}: offline reload stays signed in (ready ${off.ready} ms)`);
    ok(!errs.length, `${door}: no page errors ${errs.slice(0, 2).join(' | ')}`); await ctx.close();
  }
  // a brand-new account has NO users/{uid} document (the server writes it a moment later, or its step failed): it must never crash. Both ways in:
  // signing in to such an account, and "Create an account" itself (no functions emulator here, so the server step cannot run: the worst case)
  await send(AUTH, 'POST', '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', { email: 'robin@example.test', password: 'example-pw-robin', returnSecureToken: true });
  for (const [name, url, create] of [['sign in, today', 'app/index.html', false], ['sign in, notes', 'app/index.html#notes', false], ['sign in, training', 'app/training/', false], ['create account, today', 'app/index.html', true]]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, bypassCSP: true, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { let v; Object.defineProperty(window, '__today', { configurable: true, get: () => v, set: (x) => { v = x; window.__readyAt = 1; } }); });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + url); await p.waitForSelector('input[name="password"]', { timeout: 40000 });
    if (create) { await p.click('[data-mode]'); await p.fill('input[name="birthDate"]', '1990-03-04'); for (const n of ['terms', 'notMedical', 'healthData']) await p.check(`input[name="${n}"]`); }
    await p.fill('input[type="email"]', create ? 'new-person@example.test' : 'robin@example.test'); await p.fill('input[name="password"]', 'example-pw-robin'); await p.press('input[name="password"]', 'Enter');
    const shown = () => p.evaluate(() => ({ ready: !!window.__readyAt, crash: /Could not start/.test(document.body.innerText), signIn: !!document.querySelector('input[name="password"]') }));
    const settled = async () => { await p.waitForFunction(() => window.__readyAt || /Could not start/.test(document.body.innerText), null, { timeout: 40000, polling: 100 }).catch(() => {}); await p.waitForTimeout(3000); return shown(); };
    let s = await settled(); ok(s.ready && !s.crash && !s.signIn && !errs.length, `no profile, ${name}: opens ${JSON.stringify(s)} ${errs.slice(0, 2).join(' | ')}`);
    await p.reload(); s = await settled(); ok(s.ready && !s.crash && !s.signIn && !errs.length, `no profile, ${name}: reload opens ${JSON.stringify(s)} ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
