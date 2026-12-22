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
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const admin = (m) => require(require.resolve('firebase-admin/' + m, { paths: [path.join(ROOT, 'functions')] }));
(async () => {
  admin('app').initializeApp({ projectId: PROJECT }); const db = admin('firestore').getFirestore();
  const inDb = async (t) => (await db.collectionGroup('events').get()).docs.some((d) => String(d.data().title || '').includes(t) && !d.data().deleted);
  // the made-up account was made before sign-up asked for the date of birth: give it an age band (only the server writes it) so no sheet covers the page
  { const u = await admin('auth').getAuth().getUserByEmail('alex@example.test'); await db.doc(`users/${u.uid}`).set({ ageBand: '30-44' }, { merge: true }); }
  await openGate(); let server = await serve(0); const port = server.address().port, url = `http://127.0.0.1:${port}/app/#calendar`, browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, bypassCSP: true, timezoneId: 'UTC' }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const W = '.widget[data-type="calendar"]', ready = () => page.waitForSelector(W + '[data-state="ready"]', { timeout: 120000 });
  const add = async (words, title) => { await page.click(W + ' [data-act="cal.add"]'); await page.waitForSelector('.sheet #f-quick', { timeout: 30000 }); await page.fill('.sheet #f-quick', words); await page.waitForTimeout(600); await page.click('.sheet [data-act="cal.f.save"]'); await page.waitForTimeout(1500); return title; };
  const shown = async (t) => { const txt = await page.evaluate(() => document.body.innerText); return txt.includes(t); };
  try {
    await page.goto(url); await page.waitForSelector('input[name="password"], ' + W, { timeout: 60000 });
    if (await page.locator('input[name="password"]').count()) { await page.fill('input[type="email"]', 'alex@example.test'); await page.fill('input[name="password"]', 'example-pw-alex'); await page.press('input[name="password"]', 'Enter'); }
    await ready(); await page.waitForTimeout(4000);
    // a fresh made-up account is first asked for its date of birth and the terms (core/identity): answer it once
    const consent = async () => { const d = page.locator('.sheet input[type="date"]'); if (!(await d.count())) return; await d.fill('1990-01-01'); for (const c of await page.locator('.sheet input[type="checkbox"]').all()) if (!(await c.isChecked())) await c.check({ force: true }); await page.locator('.sheet button:has-text("Confirm")').click(); await page.waitForTimeout(2500); };
    await consent();
    await page.reload(); await page.waitForSelector('input[name="password"], ' + W + '[data-state="ready"]', { timeout: 60000 }); const stays = !(await page.locator('input[name="password"]').count()); ok(stays, 'a reload keeps the person signed in'); if (!stays) throw new Error('signed out by a reload: stopping here');
    await consent(); await ready(); await add('Online lunch today at 1pm', 'Online lunch'); let on = false; for (let i = 0; i < 20 && !on; i++) { await page.waitForTimeout(500); on = await inDb('Online lunch'); } ok(on, 'online: an event added with Add reaches the database');
    // a first visit only (no sheet opened before going offline, apart from the one above): the service worker must hold every Calendar chunk
    await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready); await page.waitForTimeout(3000); await page.reload(); await ready(); await page.waitForTimeout(6000);
    await server.shut(); await shutGate(); await ctx.setOffline(true);
    await page.reload(); await ready(); ok(await shown('Online lunch'), 'offline: the door opens and shows today');
    for (const v of ['month', 'list']) { const b = page.locator(W + ` [data-act^="cal.view|"][data-act$="|${v}"]`); if (await b.count()) { await b.first().click(); await page.waitForTimeout(800); } }
    ok(!errors.length, 'offline: views switch with no page error' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
    await page.reload(); await ready();
    await add('Offline dinner today at 7pm', 'Offline dinner'); ok(await shown('Offline dinner'), 'offline: an event can be added');
    ok(!(await inDb('Offline dinner')), 'offline: nothing has reached the database yet');
    await page.reload(); await ready(); await page.waitForTimeout(1500); ok(await shown('Offline dinner'), 'offline: the new event is still there after a reload');
    if (process.env.CI_SHOTS) await page.screenshot({ path: `${process.env.CI_SHOTS}/cal-offline.png` });
    server = await serve(port); await openGate(); await ctx.setOffline(false); let synced = false; for (let i = 0; i < 120 && !synced; i++) { await page.waitForTimeout(500); synced = await inDb('Offline dinner'); }
    ok(synced, 'reconnect: the event added offline reaches the database');
  } catch (e) { ok(false, e.message.split('\n').slice(0, 4).join(' | ')); console.log((await page.locator('body').innerText().catch(() => '')).slice(0, 600)); if (process.env.CI_SHOTS) await page.screenshot({ path: `${process.env.CI_SHOTS}/cal-offline-fail.png`, fullPage: true }).catch(() => {}); }
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); await server.shut().catch(() => {}); await shutGate().catch(() => {}); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
