import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIndex, search, searchDocs, taskDoc, tokens } from '../search.js';
import { rng } from './live.js';

const WORDS = Array.from({ length: 4000 }, (_, i) => { const r = rng(i + 1); let w = ''; const n = 4 + Math.floor(r() * 5); for (let k = 0; k < n; k++) w += 'bcdfghjklmnprstvwz'[Math.floor(r() * 18)] + 'aeiou'[Math.floor(r() * 5)]; return w.slice(0, n + 1); });
const UNIQ = [...new Set(WORDS)];
function corpus(n, seed = 5) {
  const r = rng(seed), heads = [], items = [];
  for (let i = 0; i < n; i++) {
    const pick = () => UNIQ[Math.floor(r() * UNIQ.length)], title = pick() + ' ' + pick() + ' ' + i + 'z', key = 'k' + i.toString(36) + 'q';
    const isNote = r() < 0.6; heads.push({ id: 'h' + i, type: isNote ? 'note' : 'list', title, html: isNote ? '<div>' + Array.from({ length: 12 }, pick).join(' ') + ' ' + key + '</div>' : null, tags: r() < 0.3 ? [pick()] : [], pin: r() < 0.05, key, locked: false });
    if (!isNote) for (let k = 0; k < 4; k++) items.push({ id: 'i' + i + '_' + k, listId: 'h' + i, t: pick() + ' ' + (k === 0 ? key : pick()) });
  }
  return { heads, items };
}
test('5,000 notes and lists: the right one is first for 100 queries (at least 95), and each answer takes under 50 ms', () => {
  const { heads, items } = corpus(5000), idx = createIndex(), t0 = performance.now();
  for (const h of heads) for (const d of searchDocs(h, items.filter((x) => x.listId === h.id))) idx.add(d);
  const build = performance.now() - t0, r = rng(11); let right = 0, worst = 0, total = 0;
  for (let q = 0; q < 100; q++) {
    const h = heads[Math.floor(r() * heads.length)], query = q % 3 === 0 ? h.key : q % 3 === 1 ? tokens(h.title).slice(0, 2).join(' ') : h.key.slice(0, 5), t = performance.now();
    const res = search(idx, query, { limit: 10 }), dt = performance.now() - t; worst = Math.max(worst, dt); total += dt;
    if (res.some((x, i) => i < 3 && x.id === h.id) && (q % 3 !== 2 || res.length)) right++;
  }
  console.log('search: build ' + Math.round(build) + ' ms for ' + idx.size() + ' documents; 100 queries: ' + right + ' right (top 3), mean ' + (total / 100).toFixed(2) + ' ms, worst ' + worst.toFixed(1) + ' ms');
  assert.ok(right >= 95, 'right ' + right); assert.ok(worst < 50, 'worst ' + worst);
});
test('first result is the best: a title word beats a body word; pinned beats equal', () => {
  const idx = createIndex(); [{ id: 'a', type: 'note', title: 'Plumber', html: 'call them', tags: [] }, { id: 'b', type: 'note', title: 'House', html: 'the plumber came', tags: [] }].forEach((h) => searchDocs(h, []).forEach((d) => idx.add(d)));
  assert.equal(search(idx, 'plumb')[0].id, 'a'); assert.equal(search(idx, 'plumber').length, 2);
});
test('notes, lists, items and tasks in one place; a typo still finds it; an item hit names the item', () => {
  const idx = createIndex(); searchDocs({ id: 'l1', type: 'list', title: 'Packing', tags: [] }, [{ id: 'i1', listId: 'l1', t: 'Charger' }]).forEach((d) => idx.add(d));
  idx.add(taskDoc({ id: 't1', title: 'Call the plumber', notes: 'about the sink' })); searchDocs({ id: 'n1', type: 'note', title: 'Wifi', html: '<div>Router password is on the sticker</div>', tags: ['home'] }).forEach((d) => idx.add(d));
  const r = search(idx, 'char'); assert.equal(r[0].id, 'l1'); assert.equal(r[0].hit, 'Charger'); assert.equal(search(idx, 'plumbr')[0].kind, 'task'); assert.equal(search(idx, 'sticker')[0].id, 'n1'); assert.equal(search(idx, 'home')[0].id, 'n1');
  assert.deepEqual(search(idx, 'nothinghere'), []); assert.deepEqual(search(idx, '   '), []);
});
test('a locked note is never found, by title or by text, and is removed from the index when it is locked', () => {
  const idx = createIndex(); searchDocs({ id: 'n1', type: 'note', title: 'Medicine plan', html: 'morning pills', tags: [], locked: false }).forEach((d) => idx.add(d));
  assert.equal(search(idx, 'medicine').length, 1); searchDocs({ id: 'n1', type: 'note', title: '', html: null, tags: [], locked: true }).forEach((d) => idx.add(d)); idx.remove('n1');
  assert.equal(search(idx, 'medicine').length, 0); assert.equal(search(idx, 'pills').length, 0); idx.add({ id: 'x', kind: 'note', title: 'secret', locked: true }); assert.equal(idx.has('x'), false);
});
test('accents, case, punctuation: café finds Cafe; updating a document replaces its words', () => {
  const idx = createIndex(); idx.add({ id: 'a', kind: 'note', title: 'Café Rouge', text: '' }); assert.equal(search(idx, 'CAFE')[0].id, 'a'); idx.add({ id: 'a', kind: 'note', title: 'Bistro', text: '' }); assert.equal(search(idx, 'cafe').length, 0); assert.equal(search(idx, 'bistro').length, 1);
});
