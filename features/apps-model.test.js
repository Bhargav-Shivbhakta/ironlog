import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from './apps-model.js';

const known = ['todo', 'schedule', 'diet', 'grocery'];
test('apps keep their category, order and hidden choices; a new app shows as not sorted', () => {
  let c = A.normalize(null, known);
  assert.equal(A.catOf(c, 'diet'), 1);
  c = A.place(c, 'diet', 0); c = A.shift(c, 'diet', -9);
  assert.equal(c.cats[0].apps[0], 'diet'); assert.ok(!c.cats[1].apps.includes('diet'));
  c = A.setHidden(A.rename(c, 0, ' Days '), 'grocery', true);
  const back = A.normalize(JSON.parse(JSON.stringify(c)), known);
  assert.deepEqual([back.cats[0].name, back.hidden], ['Days', ['grocery']]);
  assert.deepEqual(A.unsorted(A.removeCat(back, 0), known).sort(), ['diet', 'schedule', 'todo']);
  assert.equal(A.shiftCat(back, 0, 1).cats[1].name, 'Days');
  assert.equal(A.normalize({ cats: [{ name: 'X', apps: ['todo', 'todo', 'gone'] }] }, known).cats[0].apps.join(), 'todo');
});
