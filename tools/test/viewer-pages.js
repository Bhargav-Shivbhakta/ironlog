// Browser check for the two static viewer pages (/helper/ and /skin/share/): serves the repo, answers the two public functions with a fake, and checks what the page shows,
// that the helper's Done sends one tick, that a clinician bundle sealed by engines/skin/share.js opens in the browser, and that nothing else is requested.
// Run: NODE_PATH=$(npm root -g) node tools/test/viewer-pages.js
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'); const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const FN = 'https://us-central1-iron-log-bfc55.cloudfunctions.net';
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${srv.address().port}`;
  const { sealBundle, bundleOf } = await import(path.join(ROOT, 'engines/skin/share.js'));
  const sealed = await sealBundle(bundleOf({ generatedOn: '2026-12-17', routine: [{ name: 'Morning', steps: [{ name: 'Cleanser', amount: 'pea', freqLabel: 'daily' }] }], products: [{ name: 'SPF 50', startDate: '2026-11-01' }], trend: [{ week: '2026-W50', spots: 3, feel: 4 }], photos: [{ date: '2026-12-10', angle: 'left', bytes: Uint8Array.from([255, 216, 255, 217]) }] }));
  const browser = await chromium.launch(); const bad = [];
  for (const w of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } }), page = await ctx.newPage(); const calls = [], errors = [], foreign = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
    page.on('request', (r) => { const u = r.url(); if (!u.startsWith(base) && !u.startsWith(FN) && !u.startsWith('blob:') && !u.startsWith('data:')) foreign.push(u); });
    await page.route(FN + '/*', async (route) => { const req = route.request(), n = req.url().slice(FN.length + 1); const body = JSON.parse(req.postData() || '{}'); calls.push([n, body]);
      const j = (s, o) => route.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' } });
      if (n === 'choreHelperPage') return body.token === 'good.token' ? j(200, { label: 'Maria', expiresAt: Date.now() + 864e5, now: Date.now(), chores: [{ id: 'c1', name: 'Hoover the stairs', room: 'Hall', minutes: 15, steps: ['Move the mat', 'Hoover'], supplies: '' }, { id: 'c2', name: 'Wipe the table', steps: [] }], ticked: ['c2'] }) : j(404, { code: body.token === 'old.token' ? 'helper.ended' : 'not.found' });
      if (n === 'choreHelperTick') return j(200, { ok: true, state: 'pending' });
      if (n === 'skinShareData') return body.id === 'AAAAAAAAAAAAAAAAAAAAAA' ? j(200, { ciphertext: sealed.ciphertext, iv: sealed.iv, expiresAt: Date.now() + 864e5 }) : j(410, { code: 'share.stopped' });
      return j(404, {}); });
    const text = async () => (await page.locator('#app').innerText());
    // helper
    await page.goto(`${base}/helper/#good.token`); await page.waitForSelector('.chore'); let t = await text();
    assert(t.includes('Maria') && t.includes('Hoover the stairs') && t.includes('Done. Waiting for the household'), 'helper list');
    assert.equal(await page.locator('button').count(), 1, 'only the un-ticked chore has a button');
    await page.click('button'); await page.waitForSelector('.done >> nth=1'); assert.equal(calls.filter((c) => c[0] === 'choreHelperTick').length, 1); assert.deepEqual(calls.find((c) => c[0] === 'choreHelperTick')[1], { token: 'good.token', choreId: 'c1' });
    assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex,nofollow');
    if (w === 390) assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll at 390');
    await page.screenshot({ path: `/tmp/vt/helper-${w}.png` });
    await page.goto(`${base}/helper/#old.token`); await page.reload(); await page.waitForFunction(() => /run out/.test(document.body.innerText)); await page.goto(`${base}/helper/`); await page.reload(); await page.waitForFunction(() => /does not work/.test(document.body.innerText));
    // skin
    await page.goto(`${base}/skin/share/?i=AAAAAAAAAAAAAAAAAAAAAA#k=${sealed.key}`); await page.waitForSelector('h1'); t = await text();
    for (const s of ['Skin summary', 'Cleanser', 'SPF 50', '2026-W50', 'left']) assert(t.includes(s), 'skin shows ' + s);
    assert.equal(await page.locator('img').count(), 1); assert.equal(await page.locator('img').getAttribute('src').then((x) => x.startsWith('blob:')), true);
    assert(!calls.some((c) => JSON.stringify(c).includes(sealed.key)), 'the key was never sent');
    if (w === 390) assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll at 390 (skin)');
    await page.screenshot({ path: `/tmp/vt/skin-${w}.png` });
    await page.goto(`${base}/skin/share/?i=AAAAAAAAAAAAAAAAAAAAAA#k=${Buffer.alloc(32, 7).toString('base64')}`); await page.reload(); await page.waitForFunction(() => /incomplete/.test(document.body.innerText));   // wrong key
    await page.goto(`${base}/skin/share/?i=BBBBBBBBBBBBBBBBBBBBBB#k=${sealed.key}`); await page.reload(); await page.waitForFunction(() => /stopped sharing/.test(document.body.innerText));
    assert.deepEqual(foreign, [], 'no requests to anywhere else'); assert.deepEqual(errors, [], 'no JS errors'); await ctx.close(); console.log('ok at', w);
  }
  await browser.close(); srv.close(); console.log('viewer pages: all checks passed');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
