import test from 'node:test';
import assert from 'node:assert/strict';
import { viewOf } from './pages.js';

test('the shell’s Settings and Search are not To-Do’s pages of the same name', () => {
  assert.equal(viewOf('settings'), null); assert.equal(viewOf('search'), null);
  assert.equal(viewOf('todo-settings'), 'settings'); assert.equal(viewOf('#todo-search?q=a'), 'search');
});
