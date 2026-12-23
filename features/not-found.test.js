// The shell's "doesn't exist" screen (features/not-found.js): the wren, one heading, a way back; the same words as the error pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { notFoundView, NOT_FOUND } from './not-found.js';
const require = createRequire(import.meta.url);

test('not found: the wren, the heading of the error pages, a way back to the door home (and Today from an app door); no hint line', () => {
  const t = notFoundView({ door: 'today', landing: 'today' });
  assert.match(t, /mascot-thinking-light-24\.svg/); assert.match(t, /mascot-thinking-dark-24\.svg/);
  assert.match(t, new RegExp(`<h1[^>]*>${NOT_FOUND.h1}</h1>`)); assert.match(t, /data-act="nav\|today"[^>]*>Go to Today</);
  assert.doesNotMatch(t, /<p\b/, 'no line under the heading (RULES U-10)');
  const c = notFoundView({ door: 'clock', landing: 'clock' });
  assert.match(c, /data-act="nav\|clock"[^>]*>Go to Clock</); assert.match(c, /data-act="open\|today"[^>]*>Go to Today</);
  assert.equal(require('../tools/release/error-pages.js').KINDS['404'].h1, NOT_FOUND.h1, 'the same words as the 404 pages');
});
