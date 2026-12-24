// Rating gap 8: about 150 drinks in groups, with sodium and potassium; the old drinks keep their numbers. Typical values, made up for no one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN, GROUPS, sipFields, cleanDrink, drinkById } from '../drinks.js';
import { extrasOf } from '../totals.js';

test('at least 150 drinks, unique ids, every one in a known group with sane numbers; water stays first', () => {
  assert.ok(BUILTIN.length >= 150); assert.equal(new Set(BUILTIN.map((d) => d.id)).size, BUILTIN.length); assert.equal(BUILTIN[0].id, 'water');
  const g = new Set(GROUPS.map((x) => x[0])); for (const d of BUILTIN) { assert.ok(g.has(d.g), d.id); assert.ok(d.na >= 0 && d.na <= 2000 && d.k >= 0 && d.k <= 2000, d.id); assert.ok(d.pct >= 0 && d.pct <= 100 && d.ml > 0, d.id); }
  for (const [id] of GROUPS) assert.ok(BUILTIN.some((d) => d.g === id), id);
  assert.ok(BUILTIN.filter((d) => d.g === 'sport').length >= 10);
});
test('a sip keeps its sodium and potassium; the day adds them up; own drinks can carry them', () => {
  const ors = drinkById({}, 'ors'), f = sipFields(ors, 500); assert.equal(f.na, 850); assert.equal(f.k, 390);
  assert.equal(sipFields(drinkById({}, 'water'), 500).na, undefined);
  const x = extrasOf([{ ml: 500, ...f }, { ml: 330, ...sipFields(drinkById({}, 'coconut'), 330) }]); assert.equal(x.sodium, 850 + 347); assert.equal(x.potassium, 390 + 825);
  assert.deepEqual(cleanDrink({ name: 'My mix', na: 120.4, k: -3 }), { id: '', name: 'My mix', pct: 100, caf: 0, kcal: 0, ml: 250, na: 120 });
});
