// The real door: what another app shares (the address features/notes/share-sw.js hands on) opens "Shared to Wrenna", whether or not Notes is on Today.
// Text, a link or a picture; Notes or Grocery, one tap each; once only. The old Grocery target still lands on Grocery.
// SHOTS=dir also saves a screenshot of the picker.
const fs = require('fs'), path = require('path'), srv = require('../../../tools/test/srv');
let fails = 0; const ok = (v, n, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const sheet = '.sheet:not(.is-leaving)', save = `${sheet} [data-act="nt.shsave|note"]`, groc = `${sheet} [data-act="nt.shgrocery"]`;
const PNG = fs.readFileSync(path.join(__dirname, '../../../design/brand/wrenna/pwa/icon-192.png')).toString('base64');
// hub.test is plain http, where a browser has no `caches`: a stand-in that holds the one picture, and survives a move to the next page (as the real cache does)
const fakeCaches = (png) => {
  const K = 'test-share';
  if (png && !sessionStorage.getItem(K + '-seeded')) { sessionStorage.setItem(K, 'data:image/png;base64,' + png); sessionStorage.setItem(K + '-seeded', '1'); }
  const cache = { match: async () => { const d = sessionStorage.getItem(K); if (!d) return undefined; const bin = atob(d.split(',')[1]); return new Response(Uint8Array.from(bin, (c) => c.charCodeAt(0)), { headers: { 'content-type': 'image/png' } }); },
    delete: async () => { sessionStorage.removeItem(K); return true; },
    put: async (k, r) => { const b = await r.blob(); await new Promise((done) => { const f = new FileReader(); f.onload = () => { sessionStorage.setItem(K, f.result); done(); }; f.readAsDataURL(b); }); } };
  Object.defineProperty(window, 'caches', { configurable: true, value: { open: async () => cache, keys: async () => [], match: async () => undefined, delete: async () => false } });
};
const words = { title: 'Lentil soup', text: 'Made up words & more', url: 'https://example.com/soup' };
const CASES = [['text', words, false], ['link', { url: 'https://example.com/soup' }, false], ['image', { img: '1' }, true]];

async function door(width, widgets, query, image, at, fn) {
  const q = new URLSearchParams(query), { b, p, errs } = await srv({ page: `app/index.html?widgets=${widgets}#notes?noteshare=1&${q}`, viewport: { width, height: 844 }, touch: width < 700, wait: 500, init: fakeCaches, initArg: image ? PNG : '' });
  try { await p.waitForSelector(save, { timeout: 20000 }); await fn(p); } catch (e) { ok(false, `${at} ${e.message.split('\n')[0]}`); }
  ok(!errs.length, `${at} no page errors`, errs.slice(0, 3).join('; ')); await b.close();
}
(async () => {
  for (const width of [390, 1440]) for (const widgets of ['notes:L', 'weight:S']) for (const [kind, query, image] of CASES) {
    const at = `share ${kind} ${width} widgets=${widgets}:`;
    await door(width, widgets, query, image, at, async (p) => {
      const text = await p.locator(sheet).innerText();
      ok(/Shared to Wrenna/.test(text) && Object.entries(query).every(([k, v]) => k === 'img' || text.includes(v.replace(/^https:\/\//, '')) || text.includes(v)), `${at} the picker shows what was shared`, text.slice(0, 200));
      if (image) ok(await p.locator(`${sheet} img[alt="The shared picture"]`).evaluate((i) => i.naturalWidth > 0), `${at} the picture is shown`);
      ok(await p.locator(save).isVisible() && await p.locator(groc).isVisible(), `${at} Notes and Grocery are both on the picker`);
      ok(!/noteshare/.test(await p.evaluate(() => location.href)), `${at} the words are taken out of the address`, await p.evaluate(() => location.href));
      if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.waitForTimeout(600); await p.screenshot({ path: `${process.env.SHOTS}/share-${kind}-${width}.png` }); }
      await p.click(save); await p.waitForTimeout(1500);
      ok(await p.locator('.toast:has-text("Undo")').count() > 0, `${at} one tap saves to Notes, with Undo`);
      if (image) ok(await p.locator('img[src^="data:image"]').count() > 0, `${at} the saved note keeps the picture`);
      await p.reload(); await p.waitForTimeout(4000);
      ok(await p.locator(save).count() === 0, `${at} a reload does not ask again`);
    });
    if (widgets !== 'weight:S') continue;
    const atG = `share ${kind} ${width} to Grocery:`;
    await door(width, widgets, query, image, atG, async (p) => {
      await p.click(groc); await p.waitForURL(/app\/grocery\//, { timeout: 10000 });
      if (image) { await p.waitForSelector(`${sheet} img[alt="The shared picture"]`, { timeout: 20000 }); ok(/photo|screenshot/i.test(await p.locator(sheet).innerText()), `${atG} one tap reaches Grocery's photo reading, with the picture`); }
      else if (kind === 'text') { await p.waitForSelector(`${sheet} [data-act="g.qadd"]`, { timeout: 20000 }); ok(true, `${atG} one tap reaches "Check what we heard"`); }
      else { await p.waitForTimeout(4000); ok(/grocery/.test(await p.evaluate(() => location.hash)), `${atG} one tap reaches Grocery (a bare link adds nothing)`); }
    });
  }
  // the old Grocery target (an app installed before): family-share-sw.js sends it straight to Grocery
  for (const width of [390, 1440]) {
    const at = `old Grocery target ${width}:`, { b, p, errs } = await srv({ page: 'app/grocery/#grocery?shared=1&text=milk', viewport: { width, height: 844 }, touch: width < 700, wait: 500 });
    try { await p.waitForSelector(`${sheet} [data-act="g.qadd"]`, { timeout: 20000 }); ok(true, `${at} still opens "Check what we heard"`); } catch (e) { ok(false, `${at} ${e.message.split('\n')[0]}`); }
    ok(!errs.length, `${at} no page errors`, errs.slice(0, 3).join('; ')); await b.close();
  }
  console.log('share-door TOTAL FAIL ' + fails); process.exit(fails ? 1 : 0);
})();
