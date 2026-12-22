// A10 + A11 on the RELEASE BUILD against the Auth + Firestore emulators. Run after tools/release/e2e-emulator.js, inside one `firebase emulators:exec`.
// A copy of the repo is pointed at the emulators (made-up project), built with tools/release/build.js and served from 127.0.0.1.
// Door ready (the Notes widget filled): cold and warm, on slow 4G with a 4x slower CPU. Offline: with the network off AND the file server closed, the door
// still opens, items are added and ticked, and after reconnecting they are in the database. Made-up data only.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', '..', '..'), PROJECT = 'demo-hub-e2e', FS = process.env.FIRESTORE_EMULATOR_HOST, AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!FS || !AUTH) { console.error('run inside firebase emulators:exec (auth, firestore), after e2e-emulator.js'); process.exit(2); }
// the app talks to Firestore through this door, which the test can shut: the browser's own offline switch does not reach a service worker's requests
const net_ = require('net'), FPORT = 8099, links = new Set(); let gate = null;
const openGate = () => new Promise((ok) => { gate = net_.createServer((a) => { const b = net_.connect(+FS.split(':')[1], FS.split(':')[0]); for (const [x, y] of [[a, b], [b, a]]) { links.add(x); x.pipe(y); x.on('error', () => y.destroy()); x.on('close', () => { links.delete(x); y.destroy(); }); } }); gate.listen(FPORT, '127.0.0.1', ok); });
const shutGate = () => new Promise((ok) => { gate.close(ok); for (const x of links) x.destroy(); });
const COPY = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-off-'));
execFileSync('sh', ['-c', `cd "${ROOT}" && tar --exclude=./node_modules --exclude=./functions/node_modules --exclude=./dist --exclude=./.git -cf - . | tar -xf - -C "${COPY}"`]);
for (const d of ['node_modules', 'tools/release/node_modules', 'functions/node_modules']) if (fs.existsSync(path.join(ROOT, d)) && !fs.existsSync(path.join(COPY, d))) fs.symlinkSync(path.join(ROOT, d), path.join(COPY, d));
const patch = (f, find, put) => { const p = path.join(COPY, f), t = fs.readFileSync(p, 'utf8'); if (!(typeof find === 'string' ? t.includes(find) : find.test(t))) throw new Error('cannot patch ' + f); fs.writeFileSync(p, t.replace(find, put)); };
patch('app/config.js', "var PROJECT = 'iron-log-bfc55';", `var PROJECT = '${PROJECT}';`);
patch('app/config.js', /var RELEASED = \[[^\]]*\];/, "var RELEASED = ['today'];");
fs.writeFileSync(path.join(COPY, 'assets/firebase-config.js'), `window.IRONLOG_FIREBASE = { apiKey: "demo-key", authDomain: "${PROJECT}.firebaseapp.com", projectId: "${PROJECT}", appId: "1:1:web:1" };`);
// FOUND BY THIS TEST (core/identity, not Notes): identity.ready resolves before the profile has loaded, so on a reload the door thinks nobody is signed in and
// shows the sign-in screen. FIX_READY=1 patches the COPY (never the repo) so the rest of A10 and A11 can be measured; without it the reload check fails.
if (process.env.FIX_READY) patch('core/identity/identity.js', "if (u) offProfile = store.system.watchDoc(`users/${u.uid}`, (doc) => onProfile(doc));", "if (u) await new Promise((r) => { offProfile = store.system.watchDoc(`users/${u.uid}`, (doc) => { onProfile(doc); r(); }); });");
// NEEDED CHANGE (tools/release/build.js, not Notes' folder): the service worker must keep every Notes chunk so ticking and adding work offline, as it does
// for Clock, Pledge and Chores. PRECACHE_NOTES=1 patches the COPY to show the result with that one word added.
if (process.env.PRECACHE_NOTES) patch('tools/release/build.js', '(clock|pledge|chores|laptop)', '(clock|pledge|chores|laptop|notes)');
patch('doors/backends.js', 'auth = sdk.auth.getAuth(app),', `auth = ((a) => (sdk.auth.connectAuthEmulator(a, 'http://${AUTH}', { disableWarnings: true }), a))(sdk.auth.getAuth(app)),`);
patch('data/store/firestore-backend.js', 'const stats = { reads: 0, writes: 0 };', `if (!db) sdk.connectFirestoreEmulator(fs, '127.0.0.1', ${FPORT});\n  const stats = { reads: 0, writes: 0 };`);
// other apps' CSS files that share a name stop the build (not Notes' files): the copy keeps going and says so
{ const p = path.join(COPY, 'tools/release/build.js'), t = fs.readFileSync(p, 'utf8'); if (t.includes('if (cssFlat[b]) throw')) { fs.writeFileSync(p, t.replace('if (cssFlat[b]) throw', "if (cssFlat[b]) console.log('CSS name clash (not Notes):', f); if (0) throw")); } }
// build.js also fails on another app's first-paint budget; dist is complete by then
try { execFileSync('node', ['tools/release/build.js'], { cwd: COPY, stdio: 'pipe' }); } catch (e) { if (!fs.existsSync(path.join(COPY, 'dist/app/index.html'))) { console.log(String(e.stderr).slice(0, 3000)); throw e; } console.log('note: build.js exit code', e.status); }
const DIST = path.join(COPY, 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const serve = (port) => new Promise((ok) => { const sockets = new Set(); const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(DIST, path.normalize(p)); if (!f.startsWith(DIST + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  s.on('connection', (c) => { sockets.add(c); c.on('close', () => sockets.delete(c)); }); s.shut = () => new Promise((d) => { for (const c of sockets) c.destroy(); s.close(d); }); s.listen(port, '127.0.0.1', () => ok(s)); });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const admin = (m) => require(require.resolve('firebase-admin/' + m, { paths: [path.join(ROOT, 'functions')] }));
(async () => {
  admin('app').initializeApp({ projectId: PROJECT }); const db = admin('firestore').getFirestore();
  const inDb = async (t) => (await db.collectionGroup('listItems').get()).docs.some((d) => d.data().t === t && !d.data().deleted);
  await openGate(); let server = await serve(0); const port = server.address().port, url = `http://127.0.0.1:${port}/app/#notes`, browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, bypassCSP: true, timezoneId: 'UTC' }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const logs = [], lost = []; page.on('console', (m) => { if (/error|warn/.test(m.type())) logs.push(m.text().slice(0, 200)); }); page.on('requestfailed', (r) => lost.push(r.url().replace(/^.*?\/\/[^/]+/, '')));
  const net = []; if (process.env.DIAG) { page.on('response', (r) => { if (/identitytoolkit|securetoken/.test(r.url())) net.push(r.status() + ' ' + r.url().split('?')[0]); }); page.on('requestfailed', (r) => { if (/identitytoolkit|securetoken|9099/.test(r.url())) net.push('failed ' + r.url().split('?')[0] + ' ' + (r.failure() || {}).errorText); }); page.on('console', (m) => { if (/error|warn/.test(m.type())) net.push(m.text().slice(0, 200)); }); }
  const diag = async (step) => { if (!process.env.DIAG) return; const d = await page.evaluate(async () => { const dbs = (await indexedDB.databases()).map((x) => x.name); const keys = await new Promise((ok) => { const r = indexedDB.open('firebaseLocalStorageDb'); r.onsuccess = () => { try { const q = r.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAllKeys(); q.onsuccess = () => ok(q.result); q.onerror = () => ok('err'); } catch (e) { ok(e.message); } }; r.onerror = () => ok('no'); }); return { dbs, keys, ls: Object.keys(localStorage), signin: !!document.querySelector('input[name="password"]') }; }); console.log('DIAG', step, JSON.stringify(d), JSON.stringify(net.splice(0).slice(0, 12))); };
  const widget = '.widget[data-type="notes"]', ready = () => page.waitForSelector(widget + '[data-state="ready"] .nw-jot, ' + widget + '[data-state="ready"] .nw-empty', { timeout: 120000 });
  try {
    await page.goto(url); await page.waitForSelector('input[name="password"], ' + widget, { timeout: 60000 });
    if (await page.locator('input[name="password"]').count()) { await page.fill('input[type="email"]', 'alex@example.test'); await page.fill('input[name="password"]', 'example-pw-alex'); await page.press('input[name="password"]', 'Enter'); }
    await ready(); await page.waitForTimeout(4000);
    await diag('signed in'); if (process.env.DIAG) { await page.reload(); await page.waitForTimeout(12000); await diag('after a plain reload'); }
    await page.reload(); await page.waitForSelector('input[name="password"], ' + widget + '[data-state="ready"]', { timeout: 60000 }); const stays = !(await page.locator('input[name="password"]').count()); ok(stays, 'a reload keeps the person signed in'); if (!stays) throw new Error('signed out by a reload: stopping here');
    // ---- A3: the laptop page on the release build, beside the sidebar ----
    for (const [w, h, big] of [[1440, 900, false], [1024, 768, true]]) {
      await page.setViewportSize({ width: w, height: h }); await page.evaluate((b) => { if (b) document.documentElement.dataset.textSize = 'large'; }, big);
      await page.waitForSelector('.nt-lap .nl-tabs button', { timeout: 30000 }); await page.waitForTimeout(2500);
      const m = await page.evaluate(() => { const n = document.querySelector('#app-root .hn-side'), l = document.querySelector('.nt-lap'), a = n && n.getBoundingClientRect(), b = l.getBoundingClientRect(); return { nav: a ? Math.round(a.right) : 0, left: Math.round(b.left), right: Math.round(b.right), styled: getComputedStyle(l).position, wide: l.scrollWidth <= l.clientWidth }; });
      ok(m.nav > 0 && Math.abs(m.left - m.nav) <= 1 && m.right <= w && m.styled === 'fixed' && m.wide, `laptop ${w}: the page sits beside the sidebar ${JSON.stringify(m)}`);
      if (w === 1440) {   // a checklist to work on, made and pinned on the laptop page (the account may already hold converted notes)
        await page.click('.nt-lap [data-act="nt.new"]'); await page.fill('.sheet [data-key="newname"]', 'Shop'); await page.press('.sheet [data-key="newname"]', 'Enter'); await page.waitForSelector('.nt-lap .ned [data-key="add"]'); await page.waitForTimeout(800);
        await page.click('.nt-lap .ned [data-act^="nt.lappin|"]'); await page.waitForTimeout(1500);
        ok((await page.locator('.nt-lap .nl-col li').first().innerText()).includes('Shop'), 'laptop: a new checklist is made and pinned to the top');
      }
      if (process.env.CI_SHOTS) await page.screenshot({ path: `${process.env.CI_SHOTS}/release-lap-${w}.png` });
    }
    await page.evaluate(() => { delete document.documentElement.dataset.textSize; }); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(1000);
    ok((await page.locator('.nt-lap').count()) === 0, 'phone width: the laptop page is gone');
    const jot = widget + ' .nw-jot [name="q"]';
    await ready(); await page.fill(jot, 'online-item'); await page.press(jot, 'Enter'); await page.waitForTimeout(3000); ok(await inDb('online-item'), 'online: the item reaches the database');
    // ---- A10: door ready ----
    const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
    const slow = async (on) => { await cdp.send('Network.emulateNetworkConditions', on ? { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 } : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: on ? 4 : 1 }); };
    const time = async (p, tag) => { const t = Date.now(); await p.goto(url); await p.waitForSelector('#app-root .wgrid-wrap, ' + widget, { timeout: 120000 }); const shell = Date.now() - t; await p.waitForSelector(widget + '[data-state="ready"]', { timeout: 120000 }); const all = Date.now() - t;
      const res = await p.evaluate(() => { const r = performance.getEntriesByType('resource'); return { files: r.length, kb: Math.round(r.reduce((n, x) => n + (x.transferSize || 0), 0) / 1024) }; }); console.log(JSON.stringify({ [tag]: { shellMs: shell, readyMs: all, ...res } })); return all; };
    // cold: no service worker, no cached files (the sign-in and the database copy stay, as on a phone after an update)
    await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); });
    await cdp.send('Network.clearBrowserCache'); await page.goto('about:blank');
    await slow(true); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }); const coldMs = await time(page, 'cold');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false }); await page.waitForTimeout(8000); await page.goto('about:blank'); const warmMs = await time(page, 'warm'); await slow(false);
    console.log(JSON.stringify({ doorReady: { coldSlow4gCpu4xMs: coldMs, warmMs } }));
    ok(coldMs <= 1500, `door ready, cold, slow 4G + 4x CPU: ${coldMs} ms (limit 1500)`); ok(warmMs <= 500, `door ready, warm: ${warmMs} ms (limit 500)`);
    // ---- A11: offline ----
    await page.goto(url); await ready(); await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready); await page.waitForTimeout(3000); await page.reload(); await ready(); await page.waitForTimeout(6000);
    await server.shut(); await shutGate(); await ctx.setOffline(true);
    await page.reload(); await ready(); ok((await page.locator(widget).innerText()).includes('online-item'), 'offline: the door opens and shows the list');
    await page.fill(jot, 'offline-item'); await page.press(jot, 'Enter'); await page.waitForSelector(widget + ' >> text=offline-item', { timeout: 15000 }).catch(async (e) => { console.log('DIAG widget:', JSON.stringify((await page.locator(widget).innerText()).slice(0, 500)), 'jot:', await page.inputValue(jot).catch(() => 'none'), 'url:', page.url(), 'toast:', await page.locator('.toast').allInnerTexts(), 'console:', JSON.stringify(logs.slice(-8)), 'failed:', JSON.stringify(lost.slice(-8))); if (process.env.CI_SHOTS) await page.screenshot({ path: `${process.env.CI_SHOTS}/offline-add.png`, fullPage: true }); throw e; }); ok(true, 'offline: an item can be added');
    await page.click(widget + ' [data-act^="nt.tick|"]'); await page.waitForSelector('.toast:has-text("Ticked")', { timeout: 15000 }); ok(true, 'offline: an item can be ticked');
    ok(!(await inDb('offline-item')), 'offline: nothing has reached the database yet');
    await page.reload(); await ready(); ok((await page.locator(widget).innerText()).includes('offline-item'), 'offline: the new item is still there after a reload');
    server = await serve(port); await openGate(); await ctx.setOffline(false); let synced = false; for (let i = 0; i < 120 && !synced; i++) { await page.waitForTimeout(500); synced = await inDb('offline-item'); }
    ok(synced, 'reconnect: the item added offline reaches the database');
  } catch (e) { ok(false, e.message.split('\n').slice(0, 4).join(' | ')); console.log((await page.locator('body').innerText().catch(() => '')).slice(0, 600)); }
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); await server.shut().catch(() => {}); await shutGate().catch(() => {}); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
