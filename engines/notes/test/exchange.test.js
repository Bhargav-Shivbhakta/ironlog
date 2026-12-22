// Export and import with made-up files. The Keep, Apple and ENEX shapes were written from the publicly known formats, NOT checked against real export files (said in the README).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toMarkdown, toText, toPdf, exportAll, fromKeep, fromEnex, fromApple, fromOwn, readFiles, preview, countCheck, safeHtml } from '../exchange.js';
import { textPdf, imagesPdf, pdfInfo, wrap } from '../pdf.js';

const keep = [
  { name: 'Takeout/Keep/Groceries.json', text: JSON.stringify({ title: 'Groceries', isPinned: true, color: 'GREEN', labels: [{ name: 'home' }], listContent: [{ text: 'Milk', isChecked: false }, { text: 'Eggs', isChecked: true }, { text: '  ', isChecked: false }], userEditedTimestampUsec: 1700000000000000 }) },
  { name: 'Takeout/Keep/Wifi.json', text: JSON.stringify({ title: 'Wifi', textContent: 'Router <b>sticker</b>\nline two', isTrashed: false, attachments: [{ filePath: 'x.jpg' }] }) },
  { name: 'Takeout/Keep/Old.json', text: JSON.stringify({ title: 'Old', textContent: 'gone', isTrashed: true }) },
  { name: 'Takeout/Keep/Wifi.html', text: '<html></html>' }, { name: 'Takeout/Keep/x.jpg', text: '' }, { name: 'Takeout/Keep/bad.json', text: '{nope' }, { name: 'Takeout/Keep/Labels.json', text: '[]' },
];
const enex = `<?xml version="1.0"?><en-export><note><title>Packing &amp; plans</title><content><![CDATA[<?xml version="1.0"?><!DOCTYPE en-note SYSTEM "x.dtd"><en-note><div><en-todo checked="true"/>Passport</div><div><en-todo/>Charger</div><div><en-todo/>Book</div></en-note>]]></content><created>20240105T101500Z</created><tag>trips</tag></note>
<note><title>Idea</title><content><![CDATA[<en-note><div>Try <b>pasta</b></div><div style="x"><script>alert(1)</script><a href="http://e">link</a></div><en-media hash="abc"/></en-note>]]></content></note></en-export>`;
test('Keep: every note and list, labels, pinned, colour; trash counted but not imported; bad files named in "skipped"', () => {
  const r = fromKeep(keep), p = preview(r); assert.deepEqual([p.notes, p.lists, p.items, p.trashed], [1, 1, 2, 1]); const l = r.notes[0]; assert.deepEqual([l.kind, l.title, l.pin, l.color, l.tags, l.items.map((i) => [i.t, i.done])], ['list', 'Groceries', true, 'grocery', ['home'], [['Milk', false], ['Eggs', true]]]);
  assert.ok(r.skipped.some((s) => /bad\.json/.test(s)) && r.skipped.some((s) => /Labels\.json/.test(s))); assert.match(r.notes[1].html, /<div>Router &lt;b&gt;sticker&lt;\/b&gt;<\/div><div>line two<\/div>/); assert.equal(readFiles(keep).source, 'Google Keep');
});
test('Evernote: to-dos become a checklist with ticks, text notes keep bold and lose scripts, links and attachments; tags and date come over', () => {
  const r = fromEnex(enex), p = preview(r); assert.deepEqual([p.notes, p.lists, p.items], [1, 1, 3]); const l = r.notes[0]; assert.equal(l.title, 'Packing & plans'); assert.deepEqual(l.items.map((i) => [i.t, i.done]), [['Passport', true], ['Charger', false], ['Book', false]]); assert.deepEqual(l.tags, ['trips']); assert.equal(l.at, Date.UTC(2024, 0, 5, 10, 15, 0));
  const n = r.notes[1]; assert.ok(!/script|href|en-media|style/.test(n.html)); assert.match(n.html, /<b>pasta<\/b>/); assert.equal(readFiles([{ name: 'a.enex', text: enex }]).source, 'Evernote'); assert.equal(fromEnex('<nothing/>').skipped.length, 1);
});
test('Apple Notes folder: html, markdown and text files; a task-only file becomes a list; other files are named as skipped', () => {
  const r = fromApple([{ name: 'Notes/Recipe.html', text: '<html><head><title>Pasta</title></head><body><h1>Pasta</h1><div>Boil <b>water</b></div><script>x()</script></body></html>' }, { name: 'Notes/Todo.md', text: '- [ ] one\n- [x] two\n  - [ ] three' }, { name: 'Notes/Plain.txt', text: 'Hello\nworld' }, { name: 'Notes/pic.png', text: '' }]);
  assert.deepEqual(preview(r).first, ['Pasta', 'Todo', 'Plain']); assert.equal(r.notes[1].kind, 'list'); assert.deepEqual(r.notes[1].items.map((i) => i.done), [false, true, false]); assert.ok(!/script/.test(r.notes[0].html)); assert.equal(r.skipped.length, 1);
});
test('count check: the notes, lists and items made equal the ones read; a short count is reported', () => {
  const r = fromKeep(keep); assert.equal(countCheck(r, { notes: 1, lists: 1, items: 2 }).ok, true); assert.deepEqual(countCheck(r, { notes: 1, lists: 1, items: 1 }).bad, ['items 2 to 1']);
});
test('export: Markdown of a list and a note, tags and due, locked ones left out and counted; JSON round trip through the importer', () => {
  const head = { id: 'l', type: 'list', title: 'Packing', tags: ['trips', 'big list'], due: '2026-12-18' }, items = [{ id: 'a', t: 'Toiletries', done: false }, { id: 'b', t: 'Toothbrush', done: true, parent: 'a', assignee: 'Sam' }];
  assert.equal(toMarkdown(head, items), '# Packing\n\n- [ ] Toiletries\n  - [x] Toothbrush (Sam)\n\nDue: 2026-12-18\n\n#trips #big-list\n'); assert.equal(toMarkdown({ type: 'note', title: 'Ideas', html: '<div><b>Weekend</b></div><ul><li>Market</li></ul>' }), '# Ideas\n\n**Weekend**\n- Market\n'); assert.equal(toMarkdown({ locked: true }), null); assert.equal(toText({ type: 'list', title: 'T' }, []), 'T\n\n\n');
  const heads = [head, { id: 'n', type: 'note', title: 'Ideas', html: '<div>x</div>', tags: [] }, { id: 's', type: 'note', locked: true, enc: { v: 1, iv: 'a', ct: 'b' }, title: null }], itemsOf = (id) => (id === 'l' ? items : []);
  const md = exportAll(heads, itemsOf); assert.deepEqual([md.files.length, md.leftOut, md.counts.items], [2, 1, 2]); const js = exportAll(heads, itemsOf, { format: 'json', now: 5 }), back = fromOwn(js.files[0].text); assert.deepEqual(preview(back).items, 2); assert.equal(back.notes.find((n) => n.locked).enc.ct, 'b'); assert.ok(!js.files[0].text.includes('"createdBy"'));
  assert.equal(exportAll([head, { ...head, title: 'Packing' }], itemsOf).files.map((f) => f.name).join(), 'Packing.md,Packing 2.md'); assert.deepEqual(fromOwn('{"a":1}').skipped, ['That is not a Notes export.']);
});
test('safe HTML: only simple formatting survives', () => { assert.equal(safeHtml('<p style="x" onclick="y()">a <b class=q>b</b><img src=x onerror=z><script>q()</script><h2>Head</h2><a href="http://x">l</a></p>'), '<p>a <b>b</b><div><b>Head</b></div>l</p>'); });
test('PDF: text pages and photo pages are well-formed (header, page count, xref offsets point at objects)', () => {
  const pdf = toPdf({ id: 'l', type: 'list', title: 'Long list' }, Array.from({ length: 150 }, (_, i) => ({ id: 'i' + i, t: 'Item number ' + i + ' ' + 'word '.repeat(30), done: i % 2 === 0 }))), info = pdfInfo(pdf); assert.equal(info.header, true); assert.ok(info.pages >= 4); assert.equal(info.eof, true);
  const s = Buffer.from(pdf).toString('latin1'), xr = +/startxref\n(\d+)/.exec(s)[1]; assert.equal(s.slice(xr, xr + 4), 'xref'); const offs = [...s.slice(xr).matchAll(/(\d{10}) 00000 n/g)].map((m) => +m[1]); assert.ok(offs.length > 10); offs.forEach((o, i) => assert.match(s.slice(o, o + 12), new RegExp('^' + (i + 1) + ' 0 obj')));
  const img = imagesPdf([{ jpeg: Uint8Array.from([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]), w: 1600, h: 1200 }, { jpeg: Uint8Array.from([0xff, 0xd8, 9, 0xff, 0xd9]), w: 800, h: 1200 }]); assert.equal(pdfInfo(img).pages, 2); const t = Buffer.from(img).toString('latin1'); assert.match(t, /DCTDecode/);
  assert.deepEqual(wrap('a'.repeat(200), 92).map((x) => x.length), [92, 92, 16]); assert.equal(pdfInfo(textPdf({ title: 'Ünïcode “quotes” ✓', lines: ['x (y) \\z'] })).pages, 1);
});

test('an import has one Undo for everything it added', async () => {
  const { device } = await import('./helpers.js'); const { notes: n } = await device();
  const r = await n.importApply({ notes: [{ kind: 'list', title: 'A', items: [{ t: 'x' }] }, { kind: 'note', title: 'B', html: 'b' }] }); assert.equal(n.heads().length, 2);
  await r.undo(); assert.equal(n.heads().length, 0);
});
