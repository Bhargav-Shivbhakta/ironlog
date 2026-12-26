// Bring a list or recipes over from AnyList and Paprika (rating 2026-12-23, Grocery gap 7): read on the device, headings left out, quantities kept, bought items skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { listLines, readImport, paprikaRecipes, unzip, LIMITS, TOO_BIG } from '../import-apps.js';
import { parseList } from '../shop-capture.js';

const ANYLIST = 'Groceries\n\nProduce\n• Bananas (6)\n• Baby spinach\n\nDairy\n• Milk - 2 gallons\n[x] Eggs\n• Greek yogurt x 3\n';
const PAPRIKA = 'Produce:\n2 onions\n1 head garlic\n\nBaking:\n500 g flour\nSugar\n';
test('AnyList text: headings out, "(6)", "- 2 gallons" and "x 3" become amounts, a ticked item is left out', () => {
  assert.deepEqual(listLines(ANYLIST), ['6 Bananas', 'Baby spinach', '2 gallons Milk', '3 Greek yogurt']);
  const p = parseList(listLines(ANYLIST).join('\n')); assert.equal(p.length, 4); assert.equal(p[0].qty, 6);
});
test('Paprika grocery text: aisle headings with a colon out, amounts kept', () => {
  assert.deepEqual(listLines(PAPRIKA), ['2 onions', '1 head garlic', '500 g flour', 'Sugar']);
  assert.deepEqual(listLines('Shopping list\nMilk\nBread\n\nFrozen\nPeas'), ['Milk', 'Bread', 'Peas'], 'an aisle name after a gap is a heading; Bread in the list is an item');
});
// a .paprikarecipes file: a zip of gzipped JSON, one recipe each (made here; stored and deflated entries)
function zip(files) {
  const parts = [], dir = []; let off = 0;
  for (const [name, data, deflate] of files) {
    const nb = Buffer.from(name), body = deflate ? zlib.deflateRawSync(data) : data, h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(deflate ? 8 : 0, 8); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nb.length, 26);
    parts.push(h, nb, body); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(deflate ? 8 : 0, 10); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42); dir.push(c, nb); off += 30 + nb.length + body.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...parts, d, e]));
}
const rec = (name, ing) => zlib.gzipSync(Buffer.from(JSON.stringify({ name, servings: '4', ingredients: ing, directions: 'Cook.' })));
test('Paprika recipes file: every recipe with its ingredient lines (stored and deflated entries); a bad recipe does not stop the rest', async () => {
  const f = zip([['Dal.paprikarecipe', rec('Red lentil dal', '200 g red lentils\n1 onion\nSpices:\n1 tsp cumin'), false], ['Soup.paprikarecipe', rec('Tomato soup', '800 g tomatoes\n2 cups stock'), true], ['Bad.paprikarecipe', Buffer.from('not gzip'), false]]);
  assert.equal((await unzip(f)).length, 3);
  const r = await paprikaRecipes(f); assert.deepEqual(r.map((x) => x.name), ['Red lentil dal', 'Tomato soup']); assert.deepEqual(r[0].ingredients, ['200 g red lentils', '1 onion', '1 tsp cumin']);
  const one = await readImport({ name: 'Dal.paprikarecipe', bytes: new Uint8Array(rec('Dal', '1 onion')) }); assert.equal(one.kind, 'recipes'); assert.equal(one.recipes[0].name, 'Dal');
});
test('readImport: a text or HTML list, an empty file, a broken file: a plain answer each time', async () => {
  assert.deepEqual(await readImport({ name: 'list.txt', text: ANYLIST }), { kind: 'list', lines: ['6 Bananas', 'Baby spinach', '2 gallons Milk', '3 Greek yogurt'] });
  assert.deepEqual((await readImport({ name: 'list.html', text: '<h2>Produce</h2><ul><li>Apples</li><li>Pears (4)</li></ul>' })).lines, ['Apples', '4 Pears']);
  assert.equal((await readImport({ name: 'x.txt', text: '' })).kind, 'none'); assert.equal((await readImport({ name: 'x.paprikarecipes', bytes: new Uint8Array([1, 2, 3]) })).kind, 'none');
});

// security review L3: a shared .paprikarecipes file is untrusted
test('limits: a file over 20 MB is refused unread, a zip bomb stops at 50 MB of real output, and at most 2,000 recipes are read', async () => {
  assert.equal(LIMITS.fileBytes, 20 * 1024 * 1024); assert.equal(LIMITS.unpackedBytes, 50 * 1024 * 1024); assert.equal(LIMITS.recipes, 2000);
  const big = new Uint8Array(LIMITS.fileBytes + 1); big[0] = 0x50; big[1] = 0x4b;
  assert.deepEqual(await readImport({ name: 'x.paprikarecipes', bytes: big }), { kind: 'none', why: TOO_BIG });
  assert.deepEqual(await readImport({ name: 'x.txt', text: 'a'.repeat(LIMITS.fileBytes + 1) }), { kind: 'none', why: TOO_BIG });
  // a bomb: 60 MB of zeros gzipped inside one entry (about 60 KB on disk), and the zip says it is small
  const bomb = zlib.gzipSync(Buffer.alloc(60 * 1024 * 1024)); assert.ok(bomb.length < LIMITS.fileBytes);
  assert.deepEqual(await readImport({ name: 'bomb.paprikarecipes', bytes: zip([['Bomb.paprikarecipe', bomb, false]]) }), { kind: 'none', why: TOO_BIG }, 'gzip inside the zip');
  assert.deepEqual(await readImport({ name: 'bomb.paprikarecipe', bytes: new Uint8Array(bomb) }), { kind: 'none', why: TOO_BIG }, 'one gzipped recipe');
  const deflated = zip([['A.paprikarecipe', Buffer.alloc(30 * 1024 * 1024), true], ['B.paprikarecipe', Buffer.alloc(30 * 1024 * 1024), true]]);
  await assert.rejects(unzip(deflated), (e) => e.code === 'too-big', 'deflated entries share one 50 MB budget');
  // 2,100 recipes: 2,000 come back and the rest are never inflated
  const many = zip(Array.from({ length: 2100 }, (_, i) => ['R' + i + '.paprikarecipe', rec('Recipe ' + i, '1 onion'), false]));
  const r = await readImport({ name: 'many.paprikarecipes', bytes: many }); assert.equal(r.kind, 'recipes'); assert.equal(r.recipes.length, 2000); assert.equal(r.recipes[1999].name, 'Recipe 1999');
  assert.equal((await unzip(many)).length, 2000, 'unzip stops at the limit');
});
