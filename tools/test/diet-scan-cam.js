// Diet: Scan a barcode with the camera (rating 2026-12-23, Diet gap 2) and the Open Food Facts lookup on by default (CEO 2026-12-23).
// A made-up camera (a canvas stream) and BarcodeDetector stand in for the phone's; Open Food Facts is answered here, and the request is checked to carry only the number.
//   node tools/test/diet-scan-cam.js [--widths 390,1440]      screenshots to $CI_SHOTS
const srv = require('./srv'), fs = require('fs');
const i = process.argv.indexOf('--widths'), widths = (i > 0 ? process.argv[i + 1] : '390').split(',').map(Number), SHOTS = process.env.CI_SHOTS || '/tmp/diet-scan-shots'; fs.mkdirSync(SHOTS, { recursive: true });
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const init = () => {
  window.__sent = []; try { Object.defineProperty(window, 'isSecureContext', { value: true }); } catch { /* already */ }            // the test host is http; the real one is https
  const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d'); let k = 0; setInterval(() => { g.fillStyle = k++ % 2 ? '#222' : '#ddd'; g.fillRect(0, 0, 320, 240); }, 100);      // frames, so the video plays
  navigator.mediaDevices = navigator.mediaDevices || {}; navigator.mediaDevices.getUserMedia = async () => { const s = c.captureStream(5); window.__cam = (window.__cam || 0) + 1; return s; };
  let n = 0; window.BarcodeDetector = class { async detect() { return ++n > 3 ? [{ rawValue: '5012345678900' }] : []; } };
  const f = window.fetch; window.fetch = async (u, o) => { const s = String(u); if (/openfoodfacts\.org/.test(s)) { window.__sent.push(s); return new Response(JSON.stringify({ status: 1, product: { product_name: 'Oat drink', brands: 'Test', serving_quantity: 250, nutriments: { 'energy-kcal_100g': 46, proteins_100g: 1, carbohydrates_100g: 6.6, fat_100g: 1.5 }, allergens_tags: [] } }), { status: 200, headers: { 'Content-Type': 'application/json' } }); } return f(u, o); };
};
(async () => {
  for (const w of widths) {
    const { b, p, errs } = await srv({ page: 'features/diet/dev.html?widgets=diet:L', viewport: { width: w, height: 844 }, touch: w <= 700, wait: 3000, init });
    await p.click('.widget[data-type="diet"] [data-act="d.sheet|log"]'); await p.waitForTimeout(800);
    const scan = await p.$('[data-act="d.l.new|scan"]'); ok(!!scan, `${w}: Log food has Scan a barcode`);
    if (scan) { await scan.click(); await p.waitForTimeout(400); ok(!(await p.$('text=This is switched off')), `${w}: on by default (no "switched off")`);
      await p.waitForSelector('.dw-finder video.dw-cam', { timeout: 4000 }).catch(() => {}); ok(!!(await p.$('.dw-finder video.dw-cam')), `${w}: the live camera is in the frame`);
      await p.screenshot({ path: `${SHOTS}/diet-scan-${w}.png` });
      await p.waitForFunction(() => window.__sent.length > 0, null, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(900); if (process.env.DBG) console.log('DBG', await p.evaluate(() => [document.querySelector('.sheet:last-of-type')?.textContent.slice(0, 300), document.querySelector('.dw-finder video')?.readyState, window.__cam, typeof window.BarcodeDetector]));
      const sent = await p.evaluate(() => window.__sent); ok(sent.length === 1 && /\/api\/v2\/product\/5012345678900\?/.test(sent[0]) && !/[?&](q|name|uid|user)=/i.test(sent[0]), `${w}: read from the camera, only the number sent (${sent[0] || 'nothing'})`);
      ok(/Oat drink/.test(await p.evaluate(() => document.querySelector('.sheet:last-of-type')?.textContent || '')), `${w}: the product is shown to add`);
      ok(!(await p.$('.dw-finder video')), `${w}: the camera is off once the number is read`);
      await p.screenshot({ path: `${SHOTS}/diet-scan-found-${w}.png` });
    }
    ok(!errs.length, `${w}: no JS errors ${errs.join(' | ')}`); await b.close();
  }
  console.log(fail ? fail + ' failed' : 'ALL PASS'); process.exit(fail ? 1 : 0);
})();
