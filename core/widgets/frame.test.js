import test from 'node:test';
import assert from 'node:assert/strict';
import { frameHTML, escapeHTML } from './frame.js';

const base = { type: 'diet', app: 'diet', title: 'Diet', icon: 'utensils', size: 'M', body: '<p>body</p>' };

test('ready widget: labelled region, app colour, size class, header link that opens the app', () => {
  const h = frameHTML(base);
  assert.match(h, /<section class="widget widget--M"/);
  assert.match(h, /data-app="diet"/);
  assert.match(h, /data-size="M"/);
  assert.match(h, /aria-label="Diet widget, medium"/);
  assert.match(h, /<a class="widget-head" href="#diet" data-act="open\|diet"/);
  assert.match(h, /<use href="icons\.svg#i-utensils"/);
  assert.match(h, /<div class="widget-body"><p>body<\/p><\/div>/);
});
test('all five sizes get their class and spoken name', () => {
  for (const [s, n] of [['S', 'small'], ['M', 'medium'], ['L', 'large'], ['W', 'wide'], ['T', 'tall']]) {
    const h = frameHTML({ ...base, size: s });
    assert.ok(h.includes(`widget--${s}`)); assert.ok(h.includes(`Diet widget, ${n}`));
  }
});
test('states: loading, empty, error (with Retry) and not owned (with Get and a lock)', () => {
  assert.match(frameHTML({ ...base, state: 'loading' }), /aria-busy="true"/);
  const e = frameHTML({ ...base, state: 'empty', empty: { text: 'No meals yet', action: 'Add a meal', act: 'add' } });
  assert.match(e, /No meals yet/); assert.match(e, /data-act="add"/);
  const x = frameHTML({ ...base, state: 'error' });
  assert.match(x, /Couldn.t load/); assert.match(x, /data-act="retry"/);
  const l = frameHTML({ ...base, state: 'locked' });
  assert.match(l, /widget--locked/); assert.match(l, /Not in your apps yet/); assert.match(l, /data-act="get\|diet"/); assert.match(l, /#i-lock/);
});
test('partner badge appears in the header when the widget shows the partner', () => {
  assert.match(frameHTML({ ...base, partner: { initial: 'S', name: 'Sam' } }), /class="avatar avatar--2"[^>]*aria-label="Showing Sam"/);
  assert.doesNotMatch(frameHTML(base), /avatar/);
});
test('text is escaped everywhere it is not trusted markup', () => {
  const h = frameHTML({ ...base, title: '<img src=x onerror=1>' });
  assert.doesNotMatch(h, /<img/); assert.equal(escapeHTML('a&b"<'), 'a&amp;b&quot;&lt;');
});
test('edit mode: Move and Size buttons per widget, no arrows', () => {
  const h = frameHTML({ ...base, edit: true });
  assert.match(h, /aria-label="Move Diet widget"/); assert.match(h, /aria-label="Resize Diet widget"/);
  assert.doesNotMatch(h, /arrow-up|arrow-down/);
});
