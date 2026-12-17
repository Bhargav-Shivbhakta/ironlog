// The allergen check: red for allergy (contains, may contain, unknown), amber for intolerance, nothing for a dislike; source shown; safe choice primary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allergenCheck, emptyAllergies, setAllergy, setNone, hasAnswered, checkItem, conflictsOf, swapNote, isSafe, ALLERGENS, SOURCES } from '../allergen.js';

const peanut = setAllergy(emptyAllergies(), 'peanuts', 'allergy');
test('the question is required: not answered until an allergy or "none" is set', () => {
  assert.equal(hasAnswered(emptyAllergies()), false);
  assert.equal(hasAnswered(setNone(emptyAllergies(), true)), true);
  assert.equal(hasAnswered(peanut), true);
  assert.deepEqual(setNone(peanut, true).items, [], 'None clears the list');
  assert.equal(setAllergy(setNone(emptyAllergies(), true), 'soy', 'allergy').none, false, 'choosing one clears None');
  assert.equal(setAllergy(peanut, 'peanuts', null).items.length, 0, 'removing the only one leaves it unanswered');
});
test('a: contains peanuts, red, from the package label, safe choice primary', () => {
  const r = allergenCheck(peanut, [{ name: 'Peanut bar', allergens: ['peanuts'], source: 'label' }]);
  assert.equal(r.level, 'red'); assert.equal(r.lines[0].bold, 'Contains peanuts.'); assert.equal(r.lines[0].rest, 'You marked a peanut allergy.');
  assert.equal(r.source, 'From the package label'); assert.equal(r.primary, 'Find something else'); assert.equal(r.secondary, 'Log anyway');
});
test('b: may contain is red for an allergy, amber for an intolerance (b2)', () => {
  const it = { name: 'Oat cookies', allergens: [], mayContain: ['peanuts', 'sesame'], source: 'label' };
  assert.equal(allergenCheck(peanut, [it]).level, 'red'); assert.equal(allergenCheck(peanut, [it]).lines[0].bold, 'May contain peanuts.');
  const ses = setAllergy(emptyAllergies(), 'sesame', 'intolerance'), r = allergenCheck(ses, [it]);
  assert.equal(r.level, 'amber'); assert.equal(r.lines[0].level, 'amber'); assert.equal(allergenCheck(peanut, [it]).lines[0].level, 'red'); assert.equal(r.lines[0].rest, 'You marked a sesame intolerance.');
});
test('c: a restaurant dish has unknown allergens: red for an allergy, with the dish hint; amber for an intolerance', () => {
  const r = allergenCheck(peanut, [{ name: 'Pad thai', source: 'restaurant' }]);
  assert.equal(r.level, 'red'); assert.equal(r.lines[0].bold, 'Allergens unknown.'); assert.equal(r.lines[0].rest, 'Ask the staff before you eat.');
  assert.equal(r.hint, 'Pad thai often has peanuts.'); assert.equal(r.source, 'Restaurant dish, no label');
  assert.equal(allergenCheck(setAllergy(emptyAllergies(), 'peanuts', 'intolerance'), [{ name: 'Pad thai', source: 'restaurant' }]).level, 'amber');
});
test('d: a photo cannot show allergens: red, "Add ingredients" is the primary button', () => {
  const r = allergenCheck(peanut, [{ name: 'Photo of your meal', source: 'photo' }]);
  assert.equal(r.level, 'red'); assert.equal(r.lines[0].bold, "We can't see allergens in a photo."); assert.equal(r.primary, 'Add ingredients'); assert.equal(r.source, 'Estimated from your photo');
});
test('a food with a known empty list and nothing declared is level none; a dislike never raises a card; no allergy declared means no card', () => {
  assert.equal(allergenCheck(peanut, [{ name: 'Rice', allergens: [], source: 'label' }]).level, 'none');
  assert.equal(allergenCheck(setAllergy(emptyAllergies(), 'peanuts', 'dislike'), [{ name: 'Peanut bar', allergens: ['peanuts'] }]).level, 'none');
  assert.equal(allergenCheck(setNone(emptyAllergies(), true), [{ name: 'Pad thai', source: 'restaurant' }]).level, 'none');
});
test('a food whose allergens are not recorded is unknown, never "safe"', () => {
  assert.equal(allergenCheck(peanut, [{ name: 'Mystery bar' }]).level, 'red');
  assert.equal(checkItem(peanut, { name: 'x', allergens: [] }).unknown, false);
});
test('several items: the worst level wins and every finding is listed', () => {
  const a = setAllergy(setAllergy(emptyAllergies(), 'peanuts', 'intolerance'), 'soy', 'allergy');
  const r = allergenCheck(a, [{ name: 'A', allergens: ['peanuts'] }, { name: 'B', allergens: ['soy'] }]);
  assert.equal(r.level, 'red'); assert.equal(r.lines.length, 2);
});
test('the plan swap: a recipe with an allergen is not safe and says why', () => {
  const ses = setAllergy(emptyAllergies(), 'sesame', 'intolerance'), rec = { items: [{ name: 'Chickpeas', allergens: [] }, { name: 'Tahini', allergens: ['sesame'] }] };
  assert.equal(isSafe(ses, rec), false); assert.equal(swapNote(conflictsOf(ses, rec)), 'Swapped: contains sesame');
  assert.equal(isSafe(ses, { items: [{ name: 'Rice', allergens: [] }] }), true);
});
test('the 14 declared allergens (EU and UK) and two animal groups are listed; tree nuts have nine parts', () => {
  assert.equal(ALLERGENS.filter((x) => x.group === 'declared').length, 14); assert.equal(ALLERGENS.filter((x) => x.group === 'animal').length, 2);
  assert.equal(ALLERGENS.find((x) => x.key === 'treenuts').parts.length, 9); assert.ok(SOURCES.label);
});
