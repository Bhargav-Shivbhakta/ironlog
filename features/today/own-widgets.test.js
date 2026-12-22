import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortcutsHTML, ticksHTML } from './own-widgets.js';

test('shortcuts follow the saved Apps order and leave hidden apps out', () => {
  const html = shortcutsHTML('L', { cats: [{ name: 'Mine', apps: ['water', 'diet'] }], hidden: ['diet'] });
  assert.match(html, /data-act="open\|water"/);
  assert.doesNotMatch(html, /open\|diet/);
  assert.equal(shortcutsHTML('S', null).match(/data-act="open\|/g).length, 4);
});

test('recent ticks show only done, not undone, and escape their words', () => {
  const html = ticksHTML('M', [{ text: '<b>Gym</b>', status: 'done' }, { text: 'gone', status: 'done', undone: true }]);
  assert.match(html, /&lt;b&gt;Gym/);
  assert.doesNotMatch(html, /gone/);
  assert.match(ticksHTML('S', []), /Nothing ticked/);
});
