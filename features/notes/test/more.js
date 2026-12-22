// The later features in a real browser at 390 and 1440, with made-up data: mic (a pretend speech engine), suggestions, price and photo, drawing with Undo,
// voice note (a pretend microphone), place reminder (a pretend position), recipe, trip, shared text, group members, AI off. Screenshots in SHOTS (a folder).
const { chromium } = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '../../..'), SHOTS = process.env.SHOTS || '';
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, path.normalize(decodeURIComponent(q.url.split('?')[0]))); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAADklEQVR4nGNgWM6AHwEAIGQGwV1cPbwAAAAASUVORK5CYII=', 'base64');
const FAKE = () => {
  window.SpeechRecognition = class { start() { setTimeout(() => { this.onresult({ results: [[{ transcript: 'oat milk' }]] }); this.onend(); }, 60); } stop() {} };
  window.webkitSpeechRecognition = window.SpeechRecognition;
  window.MediaRecorder = class { constructor() { this.mimeType = 'audio/webm'; } start() {} stop() { this.ondataavailable({ data: new Blob(['x'.repeat(64)]) }); this.onstop && this.onstop(); } };
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  let cb = null; window.__pos = (lat) => cb && cb({ coords: { latitude: lat, longitude: 20, accuracy: 10 } });
  Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (ok) => ok({ coords: { latitude: 10, longitude: 20, accuracy: 10 } }), watchPosition: (f) => { cb = f; return 1; }, clearWatch: () => { cb = null; } } });
};
let fails = 0; const ok = (name, v) => { console.log((v ? 'PASS ' : 'FAIL ') + name); if (!v) fails++; };
srv.listen(0, async () => {
  const b = await chromium.launch(), base = `http://127.0.0.1:${srv.address().port}/features/notes/dev.html?widgets=notes:L`;
  for (const [width, theme] of [[390, 'light'], [1440, 'light'], [390, 'dark']]) {
    const tag = width + (theme === 'dark' ? '-dark' : ''), p = await b.newPage({ viewport: { width, height: 844 }, bypassCSP: true }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404|ERR_TUNNEL/.test(m.text())) errors.push(m.text()); });
    await p.addInitScript(FAKE);
    const go = async (extra = '') => { await p.goto(base + '&keys=1&theme=' + theme + extra); if (theme === 'dark') await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await p.waitForSelector('.widget[data-type="notes"] .nw-jot'); };
    const sheet = '.sheet.wsheet:not(.is-leaving)', shot = async (n) => { if (!SHOTS) return; await p.waitForTimeout(450); await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); };
    const openList = async (name) => { await p.click('.widget [data-act="nt.search"]'); await p.click(name ? `${sheet} [data-act^="nt.pick|"]:has-text("${name}")` : `${sheet} [data-act^="nt.pick|"] >> nth=0`); await p.waitForSelector(`${sheet} [data-key="add"], ${sheet} .nt-ed`); };
    const close = async () => { await p.click(`${sheet} [data-act="nt.close"], ${sheet} [aria-label="Close"]`); await p.waitForSelector('.sheet.wsheet', { state: 'detached' }).catch(() => {}); };
    try {
      await go();
      await p.click('.widget .nw-jot .nt-mic'); await p.waitForFunction(() => document.querySelector('.widget .nw-jot [name="q"]').value === 'oat milk'); ok(tag + ' mic fills the widget box', true);
      await shot('widget-mic');
      await go(); await openList('');
      const listName = await p.inputValue(`${sheet} [data-key="title"]`);
      const add = `${sheet} [data-key="add"]`; await p.waitForSelector(add);
      await p.click(`${sheet} .nt-add .nt-mic`); await p.waitForFunction((s) => document.querySelector(s).value === 'oat milk', add); await p.press(add, 'Enter'); await p.waitForSelector(`${sheet} .tt:text-is("oat milk")`); ok(tag + ' say an item, then add it', true);
      await p.fill(add, 'Zucchini'); await p.press(add, 'Enter'); await p.waitForSelector(`${sheet} .tt:text-is("Zucchini")`); await p.click(`${sheet} .nt-txt:has-text("Zucchini")`); await p.click(`${sheet} [data-act^="nt.idel|"]`); await p.waitForTimeout(400);
      await p.fill(add, 'Zuc'); await p.locator(add).dispatchEvent('input'); await p.fill(add, 'oat'); await p.waitForTimeout(150); ok(tag + ' no suggestion for what is already there', (await p.locator(`${sheet} [data-act^="nt.sugpick|"]:has-text("oat milk")`).count()) === 0);
      const letter = await p.evaluate(() => { const E = window.__notes.engine, all = E.ordered('edit').map((h) => E.itemsOf(h.id)); const here = new Set(all.flatMap((a) => (a.some((i) => i.t === 'oat milk') ? a.map((i) => i.t.toLowerCase()) : []))); return all.flat().map((i) => i.t.toLowerCase()).find((t) => !here.has(t))[0]; }); await p.fill(add, letter); await p.waitForSelector(`${sheet} [data-act^="nt.sugpick|"]`); ok(tag + ' suggestions while typing', true); await shot('suggest'); await p.fill(add, '');
      // price and photo
      await p.click(`${sheet} .nt-txt:has-text("oat milk")`); await p.click(`${sheet} [data-act^="nt.ipic|"]`); await p.fill(`${sheet} [data-key="price"]`, '2.40'); await p.press(`${sheet} [data-key="price"]`, 'Enter');
      await p.waitForSelector(`${sheet} .nt-price:text-is("2.40")`); ok(tag + ' price shows on the row and in the total', /Total 2\.40, 2\.40 left/.test(await p.textContent(`${sheet} .nt-total`)));
      await p.click(`${sheet} .nt-txt:has-text("oat milk")`); await p.click(`${sheet} [data-act^="nt.ipic|"]`); await p.setInputFiles(`${sheet} input[data-chg^="nt.picfile|"]`, { name: 'a.png', mimeType: 'image/png', buffer: PNG }); await p.waitForSelector(`${sheet} .nt-pic-big`); ok(tag + ' item photo added', true); await shot('price-photo');
      await p.click(`${sheet} [data-act^="nt.sheet|note|"]`); await p.waitForSelector(`${sheet} .nt-pic`); await shot('list-with-photo');
      // recipe
      await p.click(`${sheet} [data-act^="nt.recipe|"]`); await p.click(`${sheet} [data-act="nt.rcpick|r1"]`); await p.waitForSelector(`${sheet} [data-act^="nt.rcadd|"]`); await shot('recipe'); await p.click(`${sheet} [data-act^="nt.rcadd|"]`); await p.waitForSelector(`${sheet} .tt:text-is("Spinach")`); ok(tag + ' recipe adds its missing ingredients', true);
      // drawing
      await p.click(`${sheet} [data-act^="nt.draw|"]`); const cv = `${sheet} .nt-canvas`; await p.waitForSelector(cv); await p.waitForTimeout(400);
      const ink = () => p.evaluate((s) => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }, cv);
      const bx = await p.locator(cv).boundingBox(), stroke = async (y) => { await p.mouse.move(bx.x + 30, bx.y + y); await p.mouse.down(); await p.mouse.move(bx.x + 120, bx.y + y + 40, { steps: 6 }); await p.mouse.move(bx.x + 200, bx.y + y, { steps: 6 }); await p.mouse.up(); };
      await stroke(60); const one = await ink(); await p.click(`${sheet} [data-act="nt.ink|red"]`); await stroke(130); const two = await ink(); await p.click(`${sheet} [data-act="nt.dundo"]`); const back = await ink(); await p.click(`${sheet} [data-act="nt.dredo"]`);
      ok(tag + ' draw, Undo, Redo', one > 0 && two > one && Math.abs(back - one) < one * 0.05 && Math.abs((await ink()) - two) < two * 0.05); await shot('drawing');
      await p.click(`${sheet} [data-act^="nt.dsave|"]`); await p.waitForSelector(`${sheet} .nt-draw path`); ok(tag + ' drawing saved and shown on the list', (await p.locator(`${sheet} .nt-draw path`).count()) === 2);
      // voice note
      await p.click(`${sheet} [data-act^="nt.sheet|voice|"]`); await p.click(`${sheet} [data-act^="nt.vstart|"]`); await p.waitForSelector(`${sheet} [data-act^="nt.vstop|"]`); await shot('voice-recording'); await p.waitForTimeout(150); await p.click(`${sheet} [data-act^="nt.vstop|"]`);
      await p.waitForSelector(`${sheet} [data-act^="nt.vplay|"]`); ok(tag + ' voice note kept, words written down', /oat milk/.test(await p.textContent(`${sheet} .sheet-body`))); await shot('voice');
      await close(); await openList(listName);
      // place
      await p.click(`${sheet} [data-act^="nt.sheet|place|"]`); await p.fill(`${sheet} #pl-n`, 'Market'); await p.click(`${sheet} [data-act^="nt.plhere|"]`); await p.waitForSelector(`${sheet} [data-act^="nt.ploff|"]`); await shot('place');
      await close(); await p.evaluate(() => { window.__pos(10.05); }); await p.evaluate(() => { window.__pos(10.0001); }); await p.waitForSelector('.toast:has-text("You are at Market")'); ok(tag + ' arriving shows the reminder', true); await shot('place-toast');
      // group members and join preview
      await go(); await openList(''); await p.click(`${sheet} [data-act^="nt.sheet|share|"]`); await p.click(`${sheet} [data-act="nt.members|c1"]`); await p.waitForSelector(`${sheet} [data-act^="nt.mrole|c1|sam"]`); await shot('group');
      await p.click(`${sheet} [data-act="nt.mrole|c1|sam|viewer"]`); await p.waitForSelector(`${sheet} [data-act="nt.mrole|c1|sam|editor"]`); ok(tag + ' owner changes a role', true);
      await p.click('.toast button:has-text("Undo")'); await p.waitForSelector(`${sheet} [data-act="nt.mrole|c1|sam|viewer"]`); ok(tag + ' the role change has Undo', true);
      await p.click(`${sheet} [data-act="nt.leave|c1"]`); await p.waitForSelector(`${sheet} [data-act="nt.leave|c1"]:has-text("Leave for good")`); ok(tag + ' leaving a group asks first', true);
      await p.click(`${sheet} [data-act="nt.inviteas|c1|viewer"]`); await p.waitForSelector(`${sheet} b:text-is("ABCDE12345")`); await p.fill(`${sheet} [data-key="join"]`, 'ABCDE12345'); await p.press(`${sheet} [data-key="join"]`, 'Enter'); await p.waitForSelector(`${sheet} [data-act="nt.joingo"]`); ok(tag + ' join shows what will happen first', true); await shot('group-join');
      // new sheet: trip
      await go(); await p.click('[data-act^="nt.new"]'); 
      await p.click(`${sheet} [data-act="nt.trips"]`); await p.waitForSelector(`${sheet} [data-act^="nt.pack|"]`); await shot('trips'); await p.click(`${sheet} [data-act^="nt.pack|"]`); await p.waitForSelector(`${sheet} .tt:has-text("Phone and charger")`); ok(tag + ' packing list from a trip', true);
      // shared from another app
      await go('&noteshare=1&title=Lemon%20rice&text=' + encodeURIComponent('Ingredients\n2 cups rice\n1 lemon\nMethod\nCook.') + '&url=https%3A%2F%2Fexample.org%2Fr'); await p.waitForSelector(`${sheet} [data-act="nt.shsave|list"]`); await shot('shared'); await p.click(`${sheet} [data-act="nt.shsave|list"]`); await p.waitForSelector(`${sheet} .tt:text-is("1 lemon")`); ok(tag + ' shared recipe becomes a list', true);
      // AI off is said
      await p.goto(base + '&theme=' + theme); await p.waitForSelector('.widget .nw-jot'); await openList(''); await p.click(`${sheet} [data-act^="nt.sheet|more|"]`); await p.waitForSelector(`${sheet} .row-title:text-is("AI off")`); ok(tag + ' "AI off" is shown', true); await shot('ai-off');
    } catch (e) { ok(tag + ' ' + e.message.split('\n').slice(0, 4).join(' | '), false); await p.screenshot({ path: `${SHOTS || '/tmp'}/fail-${tag}.png` }); }
    ok(tag + ' no errors in the page' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''), !errors.length); await p.close();
  }
  await b.close(); srv.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
});
