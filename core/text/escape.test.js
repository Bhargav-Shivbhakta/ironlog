import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escHtml, escIcs } from './escape.js';
test('escHtml escapes the five HTML characters and turns null into nothing', () => {
  assert.equal(escHtml(`<a href="x" title='y'>&</a>`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(escHtml(null), ''); assert.equal(escHtml(undefined), ''); assert.equal(escHtml(0), '0');
});
test('escIcs escapes backslash, semicolon, comma and line breaks (RFC 5545 TEXT)', () => {
  assert.equal(escIcs('a\\b;c,d\r\ne\nf'), 'a\\\\b\\;c\\,d\\ne\\nf'); assert.equal(escIcs(null), '');
});
