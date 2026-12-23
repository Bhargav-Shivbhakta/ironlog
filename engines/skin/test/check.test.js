// Ingredient check (rating gap 1): pasted lists, the avoid list, the two lists people look for, the shelf. Made-up ingredient lists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseList, checkList, shelfHits, cleanAvoid, LISTS } from '../check.js';

test('a pasted label becomes a clean list: header, bullets, new lines, "may contain", full stops, repeats', () => {
  assert.deepEqual(parseList('Ingredients: Aqua, Glycerin;\nParfum • Linalool. Aqua'), ['aqua', 'glycerin', 'parfum', 'linalool']);
  assert.deepEqual(parseList('Aqua, Mica (+/-) CI 77891, may contain: CI 77491'), ['aqua', 'mica', 'ci 77891', 'ci 77491']);
  assert.deepEqual(parseList(''), []); assert.equal(parseList('a,'.repeat(300)).length, 1); assert.equal(parseList(Array.from({ length: 200 }, (_, i) => 'x' + i).join(',')).length, 120);
});
test('the avoid list and both lists are found as whole words, never inside another word', () => {
  const c = checkList(['Aqua', 'Isopropyl Myristate', 'Polysorbate 20', 'Linoleic Acid', 'Parfum', 'Cocos Nucifera Oil'], ['parfum', 'Coconut oil', 'cocos nucifera oil']);
  assert.deepEqual(c.avoid.map((x) => x.word), ['parfum', 'cocos nucifera oil']);
  assert.deepEqual(c.flags.find((f) => f.id === 'pores').found, ['isopropyl myristate', 'cocos nucifera oil']);
  assert.deepEqual(c.flags.find((f) => f.id === 'fungal').found, ['isopropyl myristate', 'polysorbate 20', 'cocos nucifera oil']);
  assert.ok(!c.flags.some((f) => f.found.includes('linoleic acid')));                  // "oleic acid" is not inside "linoleic acid"
  assert.deepEqual(c.notable.map((n) => n.label), ['Fragrance']); assert.equal(c.count, 2 + 2 + 1);
  const none = checkList(['aqua', 'glycerin', 'panthenol'], []); assert.equal(none.count, 0); assert.equal(none.empty, false); assert.equal(checkList([], ['x']).empty, true);
});
test('the wording stays a fact about the list: no score, no "safe", marked as not reviewed', () => {
  assert.equal(LISTS.verified, false); for (const k of ['pores', 'fungal']) assert.match(LISTS[k].label, /^Often /);
  assert.ok(!/\bsafe\b|score|cure|treat/i.test(JSON.stringify(LISTS)));
});
test('the shelf lists products with avoid words, most first; the saved list is clean', () => {
  const P = [{ id: 'a', name: 'Lotion', ingredients: ['aqua', 'parfum'] }, { id: 'b', name: 'Cream', ingredients: ['parfum', 'coconut oil'] }, { id: 'c', name: 'Gel', ingredients: [] }, { id: 'd', name: 'Gone', deleted: true, ingredients: ['parfum'] }];
  assert.deepEqual(shelfHits(P, ['parfum', 'coconut oil']).map((x) => x.id), ['b', 'a']); assert.deepEqual(shelfHits(P, []), []);
  assert.deepEqual(cleanAvoid(['  Parfum ', 'parfum', '', 'X'.repeat(90)]), ['parfum', 'x'.repeat(60)]); assert.equal(cleanAvoid(Array.from({ length: 80 }, (_, i) => 'w' + i)).length, 60);
});
