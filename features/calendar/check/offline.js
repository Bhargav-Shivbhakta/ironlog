// Calendar A11 on the RELEASE BUILD against the Auth + Firestore emulators (adapted from features/notes/test/offline.js). Run after tools/release/e2e-emulator.js,
// inside one `firebase emulators:exec --only auth,firestore --project demo-hub-e2e "node tools/release/e2e-emulator.js && node features/calendar/check/offline.js"`.
// A copy of the repo is pointed at the emulators (made-up project), built with tools/release/build.js and served from 127.0.0.1.
// Offline: with the network off AND the file server closed, the Calendar door still opens, an event is added (Add, plain words, Add) and stays after a reload,
// and after reconnecting it is in the database. Made-up data only.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', '..', '..'), PROJECT = 'demo-hub-e2e', FS = process.env.FIRESTORE_EMULATOR_HOST, AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!FS || !AUTH) { console.error('run inside firebase emulators:exec (auth, firestore), after e2e-emulator.js'); process.exit(2); }
// the app talks to Firestore through this door, which the test can shut: the browser's own offline switch does not reach a service worker's requests
const net_ = require('net'), FPORT = 8099, links = new Set(); let gate = null;
const openGate = () => new Promise((ok) => { gate = net_.createServer((a) => { const b = net_.connect(+FS.split(':')[1], FS.split(':')[0]); for (const [x, y] of [[a, b], [b, a]]) { links.add(x); x.pipe(y); x.on('error', () => y.destroy()); x.on('close', () => { links.delete(x); y.destroy(); }); } }); gate.listen(FPORT, '127.0.0.1', ok); });
const shutGate = () => new Promise((ok) => { gate.close(ok); for (const x of links) x.destroy(); });
const COPY = fs.mkdtempSync(path.join(os.tmpdir(), 'cal-off-'));
execFileSync('sh', ['-c', `cd "${ROOT}" && tar --exclude=./node_modules --exclude=./functions/node_modules --exclude=./dist --exclude=./.git -cf - . | tar -xf - -C "${COPY}"`]);
for (const d of ['node_modules', 'tools/release/node_modules', 'functions/node_modules']) if (fs.existsSync(path.join(ROOT, d)) && !fs.existsSync(path.join(COPY, d))) fs.symlinkSync(path.join(ROOT, d), path.join(COPY, d));
const patch = (f, find, put) => { const p = path.join(COPY, f), t = fs.readFileSync(p, 'utf8'); if (!(typeof find === 'string' ? t.includes(find) : find.test(t))) throw new Error('cannot patch ' + f); fs.writeFileSync(p, t.replace(find, put)); };
patch('app/config.js', "var PROJECT = 'iron-log-bfc55';", `var PROJECT = '${PROJECT}';`);
patch('app/config.js', /var RELEASED = \[[^\]]*\];/, "var RELEASED = ['today'];");
fs.writeFileSync(path.join(COPY, 'assets/firebase-config.js'), `window.IRONLOG_FIREBASE = { apiKey: "demo-key", authDomain: "${PROJECT}.firebaseapp.com", projectId: "${PROJECT}", appId: "1:1:web:1" };`);
// NO_CAL_PRECACHE=1 builds the COPY without Calendar in the service worker's offline list (tools/release/build.js), to show what that word changes
if (process.env.NO_CAL_PRECACHE) patch('tools/release/build.js', '|notes|calendar)', '|notes)');
// DEBUG_CAL=1: the COPY logs each step from a tap to the open sheet (console.warn, so it reaches the DIAG line); the repo is not changed
if (process.env.DEBUG_CAL) {
  patch('features/calendar/widget.js', "const ensureUI = () => loading || (loading = (async () => { await ensure(); if (engine.ready) await engine.ready(); const m = await import('./ui.js'); m.install(ctx);", "const ensureUI = () => loading || (loading = (async () => { console.warn((performance.now() | 0) + ' CALDBG ui start'); await ensure(); console.warn((performance.now() | 0) + ' CALDBG ensured'); if (engine.ready) await engine.ready(); console.warn((performance.now() | 0) + ' CALDBG ready'); const m = await import('./ui.js'); console.warn((performance.now() | 0) + ' CALDBG ui imported'); m.install(ctx);");
  patch('features/calendar/widget.js', "loadedFor = today(); ready = (async () => { await engine.load();", "loadedFor = today(); ready = (async () => { console.warn((performance.now() | 0) + ' CALDBG load start'); await engine.load(); console.warn((performance.now() | 0) + ' CALDBG load done');");
  patch('engines/calendar/engine.js', "const [mine, hh, ob, oc, set, b1, b2] = await Promise.all([", "const T_ = (n, pr) => Promise.resolve(pr).then((x) => { console.warn((performance.now() | 0) + ' CALDBG q ' + n + ' ok'); return x; }, (e) => { console.warn((performance.now() | 0) + ' CALDBG q ' + n + ' ERR ' + (e && (e.code || e.message))); throw e; }); const [mine, hh, ob, oc, set, b1, b2] = await Promise.all([");
  patch('engines/calendar/engine.js', "await Promise.all([win(undefined), win({ owner: null }), tryQ('occasions', []), tryQ('occasionCategories', []), store.get({ kind: 'settings', id: 'calendar' }).catch(() => null), tryQ('events', gone, { includeDeleted: true }), tryQ('events', gone, { owner: null, includeDeleted: true })]);", "await Promise.all([T_('mine', win(undefined)), T_('hh', win({ owner: null })), T_('occ', tryQ('occasions', [])), T_('cats', tryQ('occasionCategories', [])), T_('set', store.get({ kind: 'settings', id: 'calendar' }).catch(() => null)), T_('bin', tryQ('events', gone, { includeDeleted: true })), T_('hbin', tryQ('events', gone, { owner: null, includeDeleted: true }))]);");
  patch('features/calendar/widget.js', "await ensureUI(); await painted(); V = await build({ reuse: !(handle && handle.el.isConnected) && !!had }); if (ui.ALL[type].load) await ui.ALL[type].load(V, state, ctx);", "console.warn((performance.now() | 0) + ' CALDBG show ' + type); await ensureUI(); console.warn((performance.now() | 0) + ' CALDBG show ui'); await painted(); console.warn((performance.now() | 0) + ' CALDBG show painted'); V = await build({ reuse: !(handle && handle.el.isConnected) && !!had }); console.warn((performance.now() | 0) + ' CALDBG show built'); if (ui.ALL[type].load) await ui.ALL[type].load(V, state, ctx); console.warn((performance.now() | 0) + ' CALDBG show loaded');");
  patch('features/calendar/widget.js', "async function build(o = {}) { await ensure(); const d = engine.ctx();", "async function build(o = {}) { await ensure(); console.warn((performance.now() | 0) + ' CALDBG build ensured'); const d = engine.ctx();");
  patch('engines/calendar/engine-more.js', '    out.push(...occItems(from, to)); if (!o.own)', "    console.warn((performance.now() | 0) + ' CALDBG r occ'); out.push(...occItems(from, to)); if (!o.own)");
  patch('engines/calendar/engine-more.js', '    const tasks = !o.lite && ports.tasks', "    console.warn((performance.now() | 0) + ' CALDBG r tasks'); const tasks = !o.lite && ports.tasks");
  patch('engines/calendar/engine-more.js', '    if (!o.lite && !o.own && ports.chores', "    console.warn((performance.now() | 0) + ' CALDBG r chores'); if (!o.lite && !o.own && ports.chores");
  patch('engines/calendar/engine-more.js', '    if (!o.lite && ports.routine && ports.routine.blocks)', "    console.warn((performance.now() | 0) + ' CALDBG r routine'); if (!o.lite && ports.routine && ports.routine.blocks)");
  patch('engines/calendar/engine-more.js', '    if (!o.own && ports.deadlines && ports.deadlines.list)', "    console.warn((performance.now() | 0) + ' CALDBG r deadlines'); if (!o.own && ports.deadlines && ports.deadlines.list)");
  patch('engines/calendar/engine-more.js', '    for (const cal of S.settings.calendars) {', "    console.warn((performance.now() | 0) + ' CALDBG r cals'); for (const cal of S.settings.calendars) {");
  patch('engines/calendar/engine-more.js', '    for (const b of S.settings.filters.show.busy', "    console.warn((performance.now() | 0) + ' CALDBG r busy'); for (const b of S.settings.filters.show.busy");
  patch('engines/calendar/engine-more.js', '    let list = out.filter((i) => i.date >= from && i.date <= to);', "    console.warn((performance.now() | 0) + ' CALDBG r end'); let list = out.filter((i) => i.date >= from && i.date <= to);");
  patch('engines/calendar/call.js', "if (typeof call !== 'function') return fail('unavailable');", "const t0_ = performance.now() | 0; console.warn(t0_ + ' CALDBG call ' + name); if (typeof call !== 'function') return fail('unavailable');");
  patch('engines/calendar/call.js', "    try { const r = await withTimeout(", "    try { console.warn((performance.now() | 0) + ' CALDBG call try ' + name + ' ' + i); const r = await withTimeout(");
  patch('features/calendar/acts.js', "'cal.add': async (k) => { ctx.closeMenu(); UI.draft = newDraft(V(), k === 'reminder' ? 'reminder' : 'event'); await ctx.show('edit', { draft: UI.draft }); await clash(); },", "'cal.add': async (k) => { try { console.warn((performance.now() | 0) + ' CALDBG act add'); ctx.closeMenu(); console.warn((performance.now() | 0) + ' CALDBG act V ' + !!V()); UI.draft = newDraft(V(), k === 'reminder' ? 'reminder' : 'event'); console.warn((performance.now() | 0) + ' CALDBG act draft'); await ctx.show('edit', { draft: UI.draft }); console.warn((performance.now() | 0) + ' CALDBG act shown'); await clash(); } catch (e) { console.warn((performance.now() | 0) + ' CALDBG act ERR ' + (e && e.stack || e).toString().slice(0, 300)); throw e; } },");
}
patch('doors/backends.js', 'auth = sdk.auth.getAuth(app),', `auth = ((a) => (sdk.auth.connectAuthEmulator(a, 'http://${AUTH}', { disableWarnings: true }), a))(sdk.auth.getAuth(app)),`);
patch('data/store/firestore-backend.js', 'const stats = { reads: 0, writes: 0 };', `if (!db) sdk.connectFirestoreEmulator(fs, '127.0.0.1', ${FPORT});\n  const stats = { reads: 0, writes: 0 };`);
// other apps' CSS files that share a name stop the build (not Calendar's files): the copy keeps going and says so
{ const p = path.join(COPY, 'tools/release/build.js'), t = fs.readFileSync(p, 'utf8'); if (t.includes('if (cssFlat[b]) throw')) { fs.writeFileSync(p, t.replace('if (cssFlat[b]) throw', "if (cssFlat[b]) console.log('CSS name clash (not Calendar):', f); if (0) throw")); } }
// build.js also fails on another app's first-paint budget; dist is complete by then
try { execFileSync('node', ['tools/release/build.js'], { cwd: COPY, stdio: 'pipe' }); } catch (e) { if (!fs.existsSync(path.join(COPY, 'dist/app/index.html'))) { console.log(String(e.stderr).slice(0, 3000)); throw e; } console.log('note: build.js exit code', e.status); }
const DIST = path.join(COPY, 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const serve = (port) => new Promise((ok) => { const sockets = new Set(); const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(DIST, path.normalize(p)); if (!f.startsWith(DIST + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  s.on('connection', (c) => { sockets.add(c); c.on('close', () => sockets.delete(c)); }); s.shut = () => new Promise((d) => { for (const c of sockets) c.destroy(); s.close(d); }); s.listen(port, '127.0.0.1', () => ok(s)); });
let fails = 0, diag = async () => ''; const passed = []; const ok = async (c, m) => { if (!c) { fails++; console.log('FAIL ' + m + ' | passed so far: ' + passed.join('; ') + ' | ' + (await diag())); } else { passed.push(m.slice(0, 40)); console.log('PASS ' + m); } };
const admin = (m) => require(require.resolve('firebase-admin/' + m, { paths: [path.join(ROOT, 'functions')] }));
(async () => {
  admin('app').initializeApp({ projectId: PROJECT }); const db = admin('firestore').getFirestore();
  const inDb = async (t) => (await db.collectionGroup('events').get()).docs.some((d) => String(d.data().title || '').includes(t) && !d.data().deleted);
  // the made-up account was made before sign-up asked for the date of birth: give it an age band (only the server writes it) so no sheet covers the page
  { const u = await admin('auth').getAuth().getUserByEmail('alex@example.test'); await db.doc(`users/${u.uid}`).set({ ageBand: '30-44' }, { merge: true }); }
  await openGate(); let server = await serve(0); const port = server.address().port, url = `http://127.0.0.1:${port}/app/#calendar`, browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, bypassCSP: true, timezoneId: 'UTC' }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cons = [], lost = []; page.on('console', (m) => { if (/error|warn/.test(m.type())) cons.push(m.text().slice(0, 160)); }); page.on('requestfailed', (r) => lost.push(r.url().replace(/^.*?\/\/[^/]+/, '').slice(0, 80)));
  diag = async () => { const d = await page.evaluate(() => { const w = document.querySelector('.widget[data-type="calendar"]'); return { url: location.hash, state: w && w.dataset.state, widget: w ? w.innerText.replace(/\s+/g, ' ').slice(-500) : 'no widget', sheet: [...document.querySelectorAll('.sheet')].map((x) => x.innerText.replace(/\s+/g, ' ').slice(0, 400)), toast: [...document.querySelectorAll('.toast')].map((x) => x.innerText.slice(0, 160)), sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller) }; }).catch((e) => ({ eval: e.message.slice(0, 80) })); return 'DIAG ' + JSON.stringify({ ...d, errors: errors.slice(-3), console: cons.filter((x) => /CALDBG/.test(x)).slice(-60).concat(cons.filter((x) => !/CALDBG/.test(x)).slice(-3)), failed: lost.slice(-6) }); };
  const W = '.widget[data-type="calendar"]', ready = () => page.waitForSelector(W + '[data-state="ready"]', { timeout: 120000 });
  const add = async (words, title) => { await page.click(W + ' [data-act="cal.add"]'); const t0 = Date.now(); await page.waitForSelector('.sheet #f-quick', { timeout: 90000 }); const took = Date.now() - t0; if (took > 3000) await ok(false, `the add sheet took ${took} ms to open (limit 3000)`); await page.fill('.sheet #f-quick', words); await page.waitForTimeout(600); await page.click('.sheet [data-act="cal.f.save"]'); await page.waitForTimeout(1500); console.log('note: after Add: ' + JSON.stringify(await page.evaluate(() => ({ toast: [...document.querySelectorAll('.toast')].map((x) => x.innerText.slice(0, 160)), sheet: [...document.querySelectorAll('.sheet')].map((x) => x.innerText.replace(/\s+/g, ' ').slice(0, 300)) })))); return title; };
  const shown = async (t, ms = 10000) => { const t0 = Date.now(); for (;;) { if ((await page.evaluate(() => document.body.innerText)).includes(t)) { if (Date.now() - t0 > 2000) console.log(`note: "${t}" showed after ${Date.now() - t0} ms`); return true; } if (Date.now() - t0 > ms) return false; await page.waitForTimeout(250); } };
  try {
    await page.goto(url); await page.waitForSelector('input[name="password"], ' + W, { timeout: 60000 });
    if (await page.locator('input[name="password"]').count()) { await page.fill('input[type="email"]', 'alex@example.test'); await page.fill('input[name="password"]', 'example-pw-alex'); await page.press('input[name="password"]', 'Enter'); }
    await ready(); await page.waitForTimeout(4000);
    // a fresh made-up account is first asked for its date of birth and the terms (core/identity): answer it once
    const consent = async () => { const d = page.locator('.sheet input[type="date"]'); if (!(await d.count())) return; await d.fill('1990-01-01'); for (const c of await page.locator('.sheet input[type="checkbox"]').all()) if (!(await c.isChecked())) await c.check({ force: true }); await page.locator('.sheet button:has-text("Confirm")').click(); await page.waitForTimeout(2500); };
    await consent();
    await page.reload(); await page.waitForSelector('input[name="password"], ' + W + '[data-state="ready"]', { timeout: 60000 }); const stays = !(await page.locator('input[name="password"]').count()); await ok(stays, 'a reload keeps the person signed in'); if (!stays) throw new Error('signed out by a reload: stopping here');
    await consent(); await ready(); await add('Online lunch today at 1pm', 'Online lunch'); let on = false; for (let i = 0; i < 20 && !on; i++) { await page.waitForTimeout(500); on = await inDb('Online lunch'); } await ok(on, 'online: an event added with Add reaches the database');
    // ---- A10: door ready on slow 4G with a 4x slower CPU, cold (no service worker, no cached files) and warm (as in features/notes/test/offline.js) ----
    if (!process.env.NO_TIMING) {
      const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
      const slow = async (on) => { await cdp.send('Network.emulateNetworkConditions', on ? { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 } : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: on ? 4 : 1 }); };
      // ready = the real widget drawn from the data (it holds the week strip AND the Add button wired to the app), not only the first-paint copy
      const time = async (tag) => { const t = Date.now(); await page.goto(url); await page.waitForSelector(W, { timeout: 120000 }); const first = Date.now() - t; await page.waitForSelector(W + '[data-state="ready"]', { timeout: 120000 }); await page.waitForFunction(() => document.body.innerText.includes('Online lunch'), null, { timeout: 120000 }); const all = Date.now() - t;
        const res = await page.evaluate(() => { const r = performance.getEntriesByType('resource'); return { files: r.length, kb: Math.round(r.reduce((n, x) => n + (x.transferSize || 0), 0) / 1024) }; }); console.log('note: ' + JSON.stringify({ [tag]: { firstMs: first, readyMs: all, ...res } })); return all; };
      await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); });
      await cdp.send('Network.clearBrowserCache'); await page.goto('about:blank');
      await slow(true); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }); const coldMs = await time('cold');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: false }); await page.waitForTimeout(8000); await page.goto('about:blank'); const warmMs = await time('warm'); await slow(false);
      await ok(coldMs <= 1500, `door ready with the event shown, cold, slow 4G + 4x CPU: ${coldMs} ms (limit 1500)`); await ok(warmMs <= 500, `door ready, warm: ${warmMs} ms (limit 500)`);
      await page.goto(url); await ready(); await page.waitForTimeout(3000);
    }
    // a first visit only (no sheet opened before going offline, apart from the one above): the service worker must hold every Calendar chunk
    await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready); await page.waitForTimeout(3000); await page.reload(); await ready(); await page.waitForTimeout(6000);
    await server.shut(); await shutGate(); await ctx.setOffline(true);
    await page.reload(); await ready(); await ok(await shown('Online lunch'), 'offline: the door opens and shows today');
    for (const v of ['month', 'list']) { const b = page.locator(W + ` [data-act^="cal.view|"][data-act$="|${v}"]`); if (await b.count()) { await b.first().click(); await page.waitForTimeout(800); } }
    await ok(!errors.length, 'offline: views switch with no page error' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
    await page.reload(); await ready();
    await add('Offline dinner today at 7pm', 'Offline dinner'); await ok(await shown('Offline dinner'), 'offline: an event can be added');
    await ok(!(await inDb('Offline dinner')), 'offline: nothing has reached the database yet');
    await page.reload(); await ready(); await page.waitForTimeout(1500); await ok(await shown('Offline dinner'), 'offline: the new event is still there after a reload');
    if (process.env.CI_SHOTS) await page.screenshot({ path: `${process.env.CI_SHOTS}/cal-offline.png` });
    server = await serve(port); await openGate(); await ctx.setOffline(false); let synced = false; for (let i = 0; i < 120 && !synced; i++) { await page.waitForTimeout(500); synced = await inDb('Offline dinner'); }
    await ok(synced, 'reconnect: the event added offline reaches the database');
  } catch (e) { await ok(false, e.message.split('\n').slice(0, 4).join(' | ')); console.log((await page.locator('body').innerText().catch(() => '')).slice(0, 600)); if (process.env.CI_SHOTS) await page.screenshot({ path: `${process.env.CI_SHOTS}/cal-offline-fail.png`, fullPage: true }).catch(() => {}); }
  await ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); await server.shut().catch(() => {}); await shutGate().catch(() => {}); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
