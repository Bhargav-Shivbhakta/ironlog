#!/usr/bin/env node
// LAUNCH A11, data: a set logged offline survives an offline reload and reaches the server after reconnecting, on the RELEASE store path
// (Training engine -> data/store/store.js -> data/store/firestore-backend.js -> vendored Firestore SDK with its IndexedDB cache), in a real browser,
// against the Firestore emulator. Page: tools/test/training-offline-real.html.
//
// Why: the doors run the dev demo until a door is released (app/config.js RELEASED = []), and the demo keeps records in memory, so any reload
// (online too) clears them: training-launch.js offline measured that demo, not the release path. This script measures the release path, and runs the
// same steps with an in-memory cache as the control: the control MUST lose the set on the reload (the test fails first), the release cache must not.
//
// Offline here = navigator.onLine is false and every request to the emulator fails (the page itself is served by this script; the app shell offline
// is training-launch.js offline / launch-check A11).
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node tools/test/training-offline-real.js        exit 1 if the release path loses the set or the control does not
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), EMU = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const rows = [], row = (ok, what, detail = '') => { rows.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? ' | ' + detail : ''}`); };

async function run(browser, base, cache) {
  const uid = 'trn-' + cache + '-' + Date.now().toString(36);              // a made-up person per run: nothing left from an earlier run
  const ctx = await browser.newContext(), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ctx.addInitScript(() => { if (/[?&]off=1\b/.test(location.search)) Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true }); });
  const emu = (u) => u.host === EMU || u.host === EMU.replace('127.0.0.1', 'localhost');
  const cut = (r) => r.abort('internetdisconnected'), offline = async (on) => { if (on) await ctx.route(emu, cut); else await ctx.unroute(emu, cut); };
  const open = async (off) => { await page.goto(`${base}?cache=${cache}&uid=${uid}&emu=${EMU}${off ? '&off=1' : ''}`); await page.waitForFunction(() => window.TRN_READY, null, { timeout: 30000 }); };
  const read = () => Promise.race([page.evaluate(() => window.TRN.read()), new Promise((ok) => setTimeout(() => ok('no answer in 20 s'), 20000))]);
  const L = `[${cache} cache]`;
  await open(false); const r0 = await read();
  await offline(true); await open(true);                                    // a visit while offline (no server reads possible)
  await page.evaluate(() => window.TRN.save()); await page.waitForTimeout(1500);
  const r1 = await read();
  await open(true); await page.waitForTimeout(500);                         // the reload, still offline
  const r2 = await read();
  await offline(false); await open(false);                                  // back online: a new visit, the store asks the server first
  const r3 = await read();
  const synced = await Promise.race([page.evaluate(() => window.TRN.synced()), new Promise((ok) => setTimeout(() => ok(false), 20000))]);
  const other = await browser.newContext(), op = await other.newPage();   // another device: memory cache, only what the server has
  await op.goto(`${base}?cache=memory&uid=${uid}&emu=${EMU}`); await op.waitForFunction(() => window.TRN_READY, null, { timeout: 30000 });
  const r4 = await Promise.race([op.evaluate(() => window.TRN.read()), new Promise((ok) => setTimeout(() => ok('no answer in 20 s'), 20000))]);
  await other.close(); await ctx.close();
  return { L, r0, r1, r2, r3, synced, r4, errors };
}

(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}/tools/test/training-offline-real.html`;
  const browser = await chromium.launch();
  try {
    const p = await run(browser, base, 'persistent');
    row(p.r0 === 0, `${p.L} start: no sets`, JSON.stringify(p.r0));
    row(p.r1 === 1, `${p.L} offline: the logged set reads back`, JSON.stringify(p.r1));
    row(p.r2 === 1, `${p.L} offline reload: the set is still there`, JSON.stringify(p.r2));
    row(p.r3 === 1, `${p.L} reconnect, first (server-first) read: the set is there`, JSON.stringify(p.r3));
    row(p.synced === true, `${p.L} reconnect: the write is acknowledged by the server`, JSON.stringify(p.synced));
    row(p.r4 === 1, `${p.L} another device reads the set from the server`, JSON.stringify(p.r4));
    row(!p.errors.length, `${p.L} no JS errors`, JSON.stringify(p.errors.slice(0, 3)));
    const m = await run(browser, base, 'memory');                            // the control: the demo's kind of store
    row(m.r1 === 1, `${m.L} control: offline, the logged set reads back`, JSON.stringify(m.r1));
    row(m.r2 === 0, `${m.L} control: the offline reload loses the set (the failure this test must catch)`, JSON.stringify(m.r2));
  } finally { await browser.close(); server.close(); }
  console.log(rows.every(Boolean) ? 'PASS training-offline-real' : 'FAIL training-offline-real');
  process.exit(rows.every(Boolean) ? 0 : 1);
})().catch((e) => { console.log('FAIL training-offline-real: ' + e.message); process.exit(1); });
