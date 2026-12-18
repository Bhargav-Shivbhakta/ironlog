// The first-screen snapshot (core/kv/snapshot.js) never keeps a private widget's body, and is not shown to another account.
//   NODE_PATH=$(npm root -g) node tools/test/snapshot-privacy.js [root dir: . or dist]
// Opens Today with Notes and Skin widgets, writes a secret into their bodies, waits for the snapshot to be saved, then reads it from the device store.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '../..')), STUB = fs.readFileSync(path.join(__dirname, 'fbstub.js'), 'utf8');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, bypassCSP: true }); let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? ' ok  ' : ' FAIL ') + m); };
  await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({ status: 200, contentType: 'text/css', body: /app-compat/.test(u.href) ? STUB : '' });
    const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }); });
  const p = await ctx.newPage(); await p.goto('http://hub.test/app/index.html?seed=0&widgets=notes:L,skin:L,water:M'); await p.waitForFunction(() => window.__today, null, { timeout: 30000 });
  await p.waitForSelector('.widget[data-state="ready"]', { timeout: 20000 }); await p.waitForTimeout(1500);
  const n = await p.evaluate(() => { let c = 0; for (const t of ['notes', 'skin']) for (const w of document.querySelectorAll(`.widget[data-type="${t}"] .widget-body`)) { w.insertAdjacentHTML('beforeend', '<p>SECRET-' + t.toUpperCase() + '-4711</p>'); c++; } const o = document.querySelector('.widget[data-type="water"] .widget-body'); if (o) o.insertAdjacentHTML('beforeend', '<p>VISIBLE-WATER-1</p>'); return c; });
  say(n >= 2, `secrets written into ${n} private widget bodies`);
  await p.waitForTimeout(4500);                                              // the writer saves after 1.5 s of quiet
  const snap = await p.evaluate(async () => { const keys = await window.__today.kv.keys('snap.'); const out = []; for (const k of keys) out.push(JSON.stringify(await window.__today.kv.get(k))); return out.join('\n'); });
  say(snap.length > 1000, `a snapshot was saved (${snap.length} chars)`);
  say(!/SECRET-NOTES-4711|SECRET-SKIN-4711/.test(snap), 'no secret from a private widget is in the snapshot');
  say(/data-private/.test(snap) || !/data-type=\\"(notes|skin)\\"/.test(snap), 'private widgets are marked in what was kept (or absent)');
  say(/VISIBLE-WATER-1/.test(snap), 'an ordinary widget is kept (the snapshot works)');
  // another account: the owner differs, so the reader (doors/snap.js) does not paint it
  await p.evaluate(() => localStorage.setItem('hub.owner', 'someone-else')); const p2 = await ctx.newPage(); await p2.goto('http://hub.test/app/index.html?seed=0', { waitUntil: 'commit' });
  await p2.waitForFunction(() => window.__today, null, { timeout: 30000 }); say(await p2.evaluate(() => !window.__snap), 'a different account does not get the kept screen painted');
  const left = await p2.evaluate(async () => (await window.__today.kv.keys('snap.')).length); say(left <= 1, `the other account's boot deleted the old snapshots (${left} left, the new one at most)`);
  await b.close(); process.exit(bad ? 1 : 0);
})();
