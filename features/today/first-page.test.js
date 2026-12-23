// Rating 2026-12-23, Today gap 4: the phone's first page showed three "Free —" rows and half a screen of nothing. Empty rows of the thread are not drawn,
// and the day's cards (Needs you, the morning pick) follow Now on page 1 while they fit, instead of always starting page 2.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { threadHTML } from './units.js';

test('the thread starts with its empty rows hidden (no "Free —" before the day is read)', () => {
  const h = threadHTML(), fut = h.match(/<li class="fut"[^>]*>/g) || [];
  assert.equal(fut.length, 4); for (const li of fut) assert.match(li, / hidden /);
});
test('the thread fill hides a row with no block and the CSS ends the line at the last drawn row', () => {
  const js = fs.readFileSync(new URL('./banner-data.js', import.meta.url), 'utf8'), css = fs.readFileSync(new URL('./today-layout.css', import.meta.url), 'utf8');
  assert.match(js, /f\.toggleAttribute\('aria-hidden', !b\); f\.hidden = !b;/);
  assert.match(css, /\.thr li\[hidden\]\{display:none\}/); assert.match(css, /\.thr li\.cur:not\(:has\(~ li:not\(\[hidden\]\)\)\)::after\{display:none\}/);
});
test('paging: no forced break before the day\'s cards; page 1 fills up', () => {
  const js = fs.readFileSync(new URL('./paginate.js', import.meta.url), 'utf8');
  assert.doesNotMatch(js, /pri\[0\]\.dataset\.br/); assert.match(js, /if \(u\.dataset\.br && n\) next\(\);/, 'a unit that asks for its own page still gets one');
});
