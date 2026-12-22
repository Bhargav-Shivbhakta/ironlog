// Drink types, backup, the year recap: hand-computed numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN, drinkById, sipFields, extrasOf, countedMl, cleanDrink, drinksOf } from '../drinks.js';
import { toCSV, parseBackup, exportData } from '../backup.js';
import { recap, lowRun } from '../recap.js';

test('a drink counts its water share and carries caffeine and energy', () => {
  const d = drinkById({}, 'latte'); assert.ok(d, 'latte is built in');
  const f = sipFields(d, 250); assert.equal(f.vol, 250); assert.equal(f.caf, Math.round(d.caf * 2.5)); assert.equal(countedMl(d, 250), Math.round(250 * d.pct / 100));
  assert.deepEqual(extrasOf([{ ml: 200, caf: 80, kcal: 2, drink: 'coffee' }, { ml: 250 }]).caffeine, 80);
});
test('every built-in drink has a name and sane numbers; own drinks are cleaned', () => {
  for (const d of BUILTIN) { assert.ok(d.name && d.pct >= 0 && d.pct <= 100 && d.caf >= 0 && d.ml > 0, d.id); }
  assert.equal(cleanDrink({ name: '   ' }), null);
  assert.equal(drinksOf({ drinks: [{ id: 'own1', name: 'My tea', pct: 90, caf: 20, kcal: 0, ml: 300 }] }).length, BUILTIN.length + 1);
});
test('CSV guards against formulas; a file that is not a Water backup is refused', () => {
  const days = [{ date: '2027-01-05', sips: [{ id: 's1', ml: 250, at: 600, name: '=cmd' }] }];
  assert.match(toCSV({ days }), /,'=cmd,/);
  assert.equal(parseBackup('{"format":"other"}').ok, false); assert.equal(parseBackup('not json').ok, false);
  assert.equal(parseBackup(JSON.stringify(exportData({ days, settings: {} }, '2027-01-05'))).ok, true);
});
test('low run and recap do not fail on an empty history', () => {
  assert.ok(!lowRun([])); assert.ok(recap([], () => 2000));
});
