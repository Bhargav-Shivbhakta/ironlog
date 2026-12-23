#!/usr/bin/env node
'use strict';
// --live <url>: the same doors on a LIVE site, signed out (post-deploy smoke test): tools/release/door-live.js. Everything below is the emulator run.
if (process.argv.includes('--live')) { require('./door-live').main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('error: ' + e.message); process.exit(2); }); return; }
// Opens each Release 1 door in a real browser on the Auth + Firestore emulators AFTER the copy (run it in the same
// `firebase emulators:exec` as e2e-emulator.js, right after it) and looks for copied (made-up) data on the screen.
// The repo is served from 127.0.0.1 with four files changed in memory only: the release list and project id (app/config.js), made-up
// Firebase settings (assets/firebase-config.js), and the two places that connect the SDK to the emulators. Nothing on disk changes.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', '..'), PROJECT = 'demo-hub-e2e', SHOTS = process.env.CI_SHOTS || '';
const FS = process.env.FIRESTORE_EMULATOR_HOST, AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!FS || !AUTH) { console.error('run inside firebase emulators:exec (auth, firestore), after e2e-emulator.js'); process.exit(2); }
const RELEASE1 = ['clock', 'pledge', 'chores', 'budget', 'schedule', 'todo', 'water', 'skin', 'diet'];
// door -> the day and time the browser shows, and words from the made-up copied data (test/migration/release-sample.js) that must be on screen
const DOORS = {
  clock: ['2027-01-10T09:00:00', [/Tea/, /Oven/]],      // the copied timers (the landing tab)
  pledge: ['2027-01-10T09:00:00', [/Walk daily/]],
  chores: ['2027-01-10T09:00:00', [/Bins|Dishes/]],
  budget: ['2027-01-10T09:00:00', [/Food|Household/]],
  schedule: ['2027-01-12T08:00:00', [/Run/, /Sample both/, /Sample daily/]],      // a routine block, a shared (household) event, my repeating event (cards show only the first few)
  todo: ['2027-01-10T09:00:00', [/\b[1-9]\d* open in all|Pay Power|Grocery trip/]],
  water: ['2027-01-05T12:00:00', [/\b500\b|0\.5\s*L/]],
  skin: ['2027-01-10T09:00:00', [/Rinse|Cleanser|Morning|Night/]],
  diet: ['2027-01-04T12:00:00', [/Eggs/]],
};
const swap = (text, find, put, file) => { if (!text.includes(find)) throw new Error('probe: cannot patch ' + file + ' (' + find + ')'); return text.replace(find, put); };
const PATCHED = {
  '/app/config.js': (t) => swap(swap(t, "var PROJECT = 'iron-log-bfc55';", `var PROJECT = '${PROJECT}';`, 'config.js'), /var RELEASED = \[[^\]]*\];/.exec(t)[0], 'var RELEASED = ' + JSON.stringify(RELEASE1) + ';', 'config.js'),
  '/assets/firebase-config.js': () => `window.IRONLOG_FIREBASE = { apiKey: "demo-key", authDomain: "${PROJECT}.firebaseapp.com", projectId: "${PROJECT}", appId: "1:1:web:1" };`,
  '/doors/backends.js': (t) => swap(t, 'auth = sdk.auth.getAuth(app),', `auth = ((a) => (sdk.auth.connectAuthEmulator(a, 'http://${AUTH}', { disableWarnings: true }), a))(sdk.auth.getAuth(app)),`, 'backends.js'),
  '/data/store/firestore-backend.js': (t) => swap(t, 'const stats = { reads: 0, writes: 0 };', `if (!db) sdk.connectFirestoreEmulator(fs, '${FS.split(':')[0]}', ${Number(FS.split(':')[1])});\n  const stats = { reads: 0, writes: 0 };`, 'firestore-backend.js'),
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { r.writeHead(404); return r.end(); }
  const body = PATCHED[p] ? PATCHED[p](fs.readFileSync(file, 'utf8')) : fs.readFileSync(file);
  r.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' }); r.end(body);
});

(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(); let fails = 0;
  const ok = (c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
  // the browser's clock shows the sample's day and keeps running (a frozen Date.now stalls timers that wait on it): only `new Date()` / Date.now move
  const shiftClock = (target) => { const R = Date, off = target - R.now(); window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } }; };
  // one door on a fresh device (its own context: nothing cached from another day), signed in through the door's own sign-in screen
  async function open(door, width, at, words, shot) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, bypassCSP: true, serviceWorkers: 'block', timezoneId: 'UTC' });      // CSP bypassed only so the page may reach the local emulators
    const page = await ctx.newPage(), errors = [], said = [];
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { said.push(m.type() + ': ' + m.text()); if (m.type() === 'error') errors.push(m.text()); });
    if (at) await page.addInitScript(shiftClock, Date.parse(at + 'Z'));
    let text = '', why = '';
    try {
      await page.goto(base + 'app/' + door + '/');
      await page.waitForFunction(() => document.querySelector('input[name="password"]') || document.querySelector('.wgrid-wrap, .door-screen, .widget'), null, { timeout: 30000, polling: 250 });
      const pw = page.locator('input[name="password"]');
      if (await pw.count()) { await page.fill('input[type="email"]', 'alex@example.test'); await pw.fill('example-pw-alex'); await pw.press('Enter'); }
      for (let i = 0; i < 100; i++) { text = await page.locator('#app-root').innerText().catch(() => ''); if (words.every((w) => w.test(text))) break; await page.waitForTimeout(250); }
    } catch (e) { errors.push(String(e.message).split('\n')[0]); }
    if (!words.every((w) => w.test(text))) why = await page.evaluate(async () => {       // what the door's own store gets back, for the log
      const s = window.__hub && window.__hub.store; if (!s || !s.query) return 'no store';
      const one = async (kind, o) => { try { return (await s.query(kind, [], { ...o, source: 'server' })).map((r) => r.id).join(','); } catch (e) { return 'error ' + e.code + ' ' + e.message; } };
      const S = await window.__hub.engine('schedule'), day = await S.day('2027-01-12'), q = async (o) => (await S.eventsFor('2027-01-12'), (await s.query('events', [['date', '==', '2027-01-12']], o)).map((r) => r.id).join(','));
      return 'events mine [' + await one('events', {}) + '] household [' + await one('events', { owner: null }) + '] by day, mine [' + await q({}) + '] household [' + await q({ owner: null }).catch((e) => 'error ' + e.message) + '] day view [' + [...day.items, ...day.allDay].map((x) => x.title).join(',') + ']';
    }).catch((e) => String(e.message));
    const mode = await page.evaluate(() => (window.HUB_CONFIG || {}).mode).catch(() => '?');
    if (shot && SHOTS) await page.screenshot({ path: path.join(SHOTS, shot) }).catch(() => {});
    await ctx.close();
    return { text, mode, errors, said, why, missing: words.filter((w) => !w.test(text)) };
  }
  for (const width of [390, 1440]) {
    for (const [door, [at, words]] of Object.entries(DOORS)) {
      const r = await open(door, width, at, words, `door-${door}-${width}.png`), good = r.mode === 'firebase' && !r.missing.length;
      ok(good, `${width}: app/${door}/ opens on the copied data` + (good ? '' : ` (mode ${r.mode}; missing ${r.missing.join(' ')}; screen: ${r.text.replace(/\s+/g, ' ').slice(0, 300)})`));
      if (!good) {       // for the log: what the page said, and whether the same door loads on the real clock
        if (door === 'schedule') console.log('     store: ' + r.why.slice(0, 900));
        console.log('     said: ' + r.said.slice(-8).join(' | ').slice(0, 1500));
        const c = await open(door, width, null, words, `door-${door}-${width}-realclock.png`);
        console.log(`     real clock: missing ${c.missing.join(' ') || 'nothing'}; screen: ${c.text.replace(/\s+/g, ' ').slice(0, 300)}; said: ${c.said.slice(-6).join(' | ').slice(0, 900)}`);
      }
      // the demo project has no Cloud Functions, so a call to one fails here and only here
      const noFn = r.errors.some((e) => /cloudfunctions\.net/.test(e)), bad = r.errors.filter((e) => !/favicon|404|ERR_INTERNET_DISCONNECTED|cloudfunctions\.net/.test(e) && !(noFn && /net::ERR_FAILED/.test(e))); ok(!bad.length, `${width}: app/${door}/ has no errors` + (bad.length ? ': ' + bad.slice(0, 3).join(' | ').slice(0, 600) : ''));
    }
  }
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
