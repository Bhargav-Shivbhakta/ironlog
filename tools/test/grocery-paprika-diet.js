// Paprika recipes into Diet's recipe box (lead 2026-12-25): Grocery, Add, From another app, a Paprika export, pick two recipes, Save to my recipes in Diet ->
// Diet's "Check the recipe" opens with the first one (name, ingredients matched to your foods), Save -> the next one opens; nothing is saved unseen.
//   node tools/test/grocery-paprika-diet.js      (Today board at 1440: both apps are there)   screenshots to $CI_SHOTS
const srv = require('./srv'), fs = require('fs'), zlib = require('zlib'), SHOTS = process.env.CI_SHOTS || '/tmp/paprika-diet-shots'; fs.mkdirSync(SHOTS, { recursive: true });
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
function zip(files) { const parts = [], dir = []; let off = 0;
  for (const [name, data] of files) { const nb = Buffer.from(name), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nb.length, 26); parts.push(h, nb, data);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42); dir.push(c, nb); off += 30 + nb.length + data.length; }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(off, 16); return Buffer.concat([...parts, d, e]); }
const rec = (n, i) => zlib.gzipSync(JSON.stringify({ name: n, servings: '2', ingredients: i }));
(async () => {
  const { b, p, errs } = await srv({ page: 'app/index.html', viewport: { width: 1440, height: 900 }, wait: 4500 }); if (process.env.DBG) p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await p.click('.widget[data-type="grocery"] [data-act="g.add"]'); await p.waitForSelector('[data-act="g.capimport"]', { timeout: 8000 }); await p.click('[data-act="g.capimport"]');
  await p.waitForSelector('#imp-file', { state: 'attached', timeout: 5000 });
  await p.setInputFiles('#imp-file', { name: 'Export.paprikarecipes', mimeType: 'application/octet-stream', buffer: zip([['A.paprikarecipe', rec('Paprika rice bowl', '150 g rice\n1 onion')], ['B.paprikarecipe', rec('Paprika oats', '50 g oats\n200 ml milk')]]) });
  await p.waitForSelector('[data-act="g.impt|0"]', { timeout: 5000 }); await p.click('[data-act="g.impt|0"]'); await p.click('[data-act="g.impt|1"]');
  ok(!!(await p.$('[data-act="g.impdiet"]')), 'Save to my recipes in Diet is offered'); await p.click('[data-act="g.impdiet"]');
  await p.waitForFunction(() => /Check the recipe/.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
  const v = () => p.evaluate(() => { const i = document.querySelector('[data-mo="imp.name"]'); return { name: i ? i.value : '', text: document.body.innerText }; });
  let s = await v(); ok(/Check the recipe/.test(s.text) && s.name === 'Paprika rice bowl', `Diet opens the first recipe to check ("${s.name}")`); ok(/ingredients matched/.test(s.text), 'its ingredients are matched to your foods');
  await p.screenshot({ path: `${SHOTS}/paprika-diet-check.png` });
  const save = await p.$('[data-act="d.x.isave"], [data-act="x.isave"]'); if (save) { await save.click(); await p.waitForTimeout(1500); s = await v(); ok(s.name === 'Paprika oats', `saved; the next one opens ("${s.name}"; ${(await p.evaluate(() => document.querySelector('.toast')?.textContent || '')).slice(0, 80)})`); ok(/Recipe saved\. Next: Paprika oats/.test(s.text), 'the toast says so'); }
  else ok(false, 'a Save button');
  ok(!errs.length, 'no JS errors ' + errs.join(' | ')); await b.close(); console.log(fail ? fail + ' failed' : 'ALL PASS'); process.exit(fail ? 1 : 0);
})();
