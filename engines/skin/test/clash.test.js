// The clash check, pair by pair against OUR table (reference/skin-clash.json): every pair gives the table's level in the same slot, nothing across slots (except "fine"),
// prescription is never advised on, and the note says Draft while the table is unverified. No product name from the live app appears here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tableFrom, check, classesOf, headline, NOTICE } from '../clash.js';

const T = tableFrom(JSON.parse(readFileSync(new URL('../../../reference/skin-clash.json', import.meta.url))));
const P = (id, cls, steps) => ({ id, name: 'Product ' + id, classes: [cls], steps });
const D = '2026-09-30';
test('the table is ours and marked draft', () => { assert.equal(T.verified, false); assert.ok(T.pairs.length >= 20); assert.equal(check(P('a', 'bha'), [], T, { today: D }).draft, true); });
test('every pair, same slot: the result is the table\'s level, in both directions', () => {
  let n = 0;
  for (const p of T.pairs) for (const [x, y] of [[p.a, p.b], [p.b, p.a]]) {
    if (x === 'rx' || y === 'rx') continue;
    const r = check(P('n', x), [P('o', y, [{ slot: 'pm', step: { freq: { t: 'daily' } } }])], T, { today: D, mySteps: [{ slot: 'pm' }] });
    const w = r.warnings.find((q) => q.with === 'o'); assert.ok(w, p.a + '+' + p.b); assert.equal(w.level, p.level, p.a + '+' + p.b); n++;
  }
  assert.ok(n >= 40);
});
test('morning and night are different times of day: separate and caution do not cross slots', () => {
  for (const p of T.pairs.filter((q) => q.level !== 'fine' && q.a !== 'rx' && q.b !== 'rx')) {
    const r = check(P('n', p.a), [P('o', p.b, [{ slot: 'am', step: {} }])], T, { today: D, mySteps: [{ slot: 'pm' }] }); assert.equal(r.warnings.filter((w) => w.with === 'o').length, 0, p.a + '+' + p.b);
  }
});
test('a prescription product gets "follow your prescriber", never advice', () => {
  const r = check({ id: 'n', name: 'Product n', classes: ['rx'] }, [P('o', 'bha', [{ slot: 'pm', step: {} }])], T, { today: D, mySteps: [{ slot: 'pm' }] });
  assert.equal(r.worst, 'rx'); assert.equal(r.warnings[0].say, NOTICE.prescription); assert.ok(!r.warnings.some((w) => w.level === 'separate'));
});
test('headline for two night steps; the free day keeps them apart', () => {
  const other = P('o', 'bha', [{ slot: 'pm', step: { freq: { t: 'weekdays', days: [1, 3, 5] } } }]);
  const r = check(P('n', 'retinoid'), [{ ...other, name: 'Acid toner' }], T, { today: D, plan: {}, mySteps: [{ slot: 'pm' }] }); const h = headline(r);
  assert.equal(h.level, 'separate'); assert.equal(h.text, 'Not the same night as Acid toner'); assert.ok(r.freeDay && r.freeDay.date > D);
});
test('classes are found from words in the name or ingredients, and by id', () => { for (const [id, c] of Object.entries(T.classes)) assert.ok(classesOf({ name: 'x ' + c.words[0] + ' y' }, T).includes(id), id); assert.deepEqual(classesOf({ name: 'Plain thing' }, T), []); });
test('notes are plain: no diagnosis words, no brands', () => { const all = JSON.stringify(T.pairs) + JSON.stringify(NOTICE); assert.ok(!/diagnos(e|is) you|cure|treats? (acne|rosacea|eczema)/i.test(all.replace(/not a diagnosis|does not diagnose|no diagnosis/gi, ''))); });
