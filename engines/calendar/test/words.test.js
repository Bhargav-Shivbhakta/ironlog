// A7 (words): plain titles for yearly days. Made-up names only.
import test from 'node:test';
import assert from 'node:assert/strict';

test('A7: a yearly day whose name already says its kind is not doubled ("Our anniversary", "Jo birthday party")', async () => {
  const { titleOf } = await import('../occasions.js');
  const cats = [{ id: 'cat-birthday', name: 'Birthday' }, { id: 'cat-anniversary', name: 'Anniversary' }, { id: 'k', name: 'Name day' }];
  assert.equal(titleOf({ name: 'Our anniversary', categoryId: 'cat-anniversary' }, cats), 'Our anniversary');
  assert.equal(titleOf({ name: 'Jo birthday party', categoryId: 'cat-birthday' }, cats), 'Jo birthday party');
  assert.equal(titleOf({ name: 'Jo', categoryId: 'cat-birthday' }, cats), "Jo's birthday");
  assert.equal(titleOf({ name: 'Sam', categoryId: 'k' }, cats), 'Sam \u2013 Name day');
});
