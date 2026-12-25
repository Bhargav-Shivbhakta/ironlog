// Grocery: bring a list or recipes over from AnyList and Paprika (rating 2026-12-23, gap 7). Add, From another app, choose the file:
//   an AnyList list as text -> "Check what we read" with its items -> Add 4;  a Paprika recipes export -> pick a recipe -> its ingredients to check.
//   node tools/test/grocery-import.js [--widths 390,1440]      screenshots to $CI_SHOTS
const { open: openPage } = require('./lib/open'), fs = require('fs'), zlib = require('zlib');
const i = process.argv.indexOf('--widths'), widths = (i > 0 ? process.argv[i + 1] : '390').split(',').map(Number), SHOTS = process.env.CI_SHOTS || '/tmp/grocery-import-shots'; fs.mkdirSync(SHOTS, { recursive: true });
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const ANY = 'Groceries\n\nProduce\n• Dragon fruit (2)\n• Baby spinach\n\nDairy\n• Oat milk - 2 cartons\n[x] Eggs\n• Greek yogurt x 3\n';
function paprika() {
  const files = [['Dal.paprikarecipe', zlib.gzipSync(JSON.stringify({ name: 'Red lentil dal', ingredients: '200 g red lentils\n1 onion\n1 tsp cumin' }))], ['Soup.paprikarecipe', zlib.gzipSync(JSON.stringify({ name: 'Tomato soup', ingredients: '800 g tomatoes' }))]];
  const parts = [], dir = []; let off = 0;
  for (const [name, data] of files) { const nb = Buffer.from(name), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nb.length, 26); parts.push(h, nb, data);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42); dir.push(c, nb); off += 30 + nb.length + data.length; }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(off, 16); return Buffer.concat([...parts, d, e]);
}
(async () => {
  for (const w of widths) {
    const { b, p, errs } = await openPage({ page: 'features/grocery/dev.html?widgets=grocery:L', look: 'precision', W: w, larger: false }); await p.waitForTimeout(1500);      // the tap counter's own way in
    const open = async () => { await p.click('.widget[data-type="grocery"] [data-act="g.add"]'); await p.waitForSelector('[data-act="g.capimport"]', { timeout: 8000 }); await p.click('[data-act="g.capimport"]'); await p.waitForSelector('#imp-file', { state: 'attached', timeout: 5000 }).catch(() => {}); };
    await open(); ok(!!(await p.$('#imp-file')), `${w}: From another app asks for a file`); await p.screenshot({ path: `${SHOTS}/import-${w}.png` });
    await p.setInputFiles('#imp-file', { name: 'Groceries.txt', mimeType: 'text/plain', buffer: Buffer.from(ANY) }); await p.waitForTimeout(900);
    const txt = await p.evaluate(() => document.querySelector('.sheet:last-of-type, .g-lap')?.textContent || '');
    ok(/Check what we read/.test(txt) && /Dragon fruit/.test(txt) && /Greek yogurt/.test(txt) && !/\bEggs\b/.test(txt.split('Check what we read')[1] || ''), `${w}: the AnyList items are there to check, the bought one is not`);
    const add = await p.$('[data-act="g.capadd"]'); const at = add ? (await add.textContent()).trim() : ''; ok(/^Add [34]$/.test(at), `${w}: the new items are ticked to add (Oat milk is already on the list): "${at}"`); if (add) { await add.click(); await p.waitForTimeout(900); ok(/Dragon fruit/.test(await p.textContent('.widget[data-type="grocery"]')), `${w}: on the list`); }
    await p.reload(); await p.waitForTimeout(2500); await open(); await p.setInputFiles('#imp-file', { name: 'Export.paprikarecipes', mimeType: 'application/octet-stream', buffer: paprika() }); await p.waitForTimeout(900);
    ok(/Recipes from Paprika/.test(await p.evaluate(() => document.querySelector('.sheet:last-of-type')?.textContent || '')), `${w}: the Paprika recipes are listed`);
    await p.click('[data-act="g.impt|0"]'); await p.waitForTimeout(300); await p.click('[data-act="g.impcheck"]'); await p.waitForTimeout(900);
    const t2 = await p.evaluate(() => [...document.querySelectorAll('.sheet, .g-lap')].map((e) => e.textContent).join(' ')); ok(/Check what we read/.test(t2) && /lentils/i.test(t2) && !/tomatoes/i.test(t2), `${w}: the picked recipe's ingredients to check`);
    await p.screenshot({ path: `${SHOTS}/import-recipes-${w}.png` });
    ok(!errs.length, `${w}: no JS errors ${errs.join(' | ')}`); await b.close();
  }
  console.log(fail ? fail + ' failed' : 'ALL PASS'); process.exit(fail ? 1 : 0);
})();
