// Rating 2026-12-23, Chores gap 3: marking a chore done answers the tap (the circle fills, a ring goes out, the row settles), and the last one says "All done for today".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { celebrate, allClear, DONE_MS } from './widget.js';

const el = (cls, pressed, row) => { const c = new Set(cls.split(' ')), a = { 'aria-pressed': pressed }; const rowEl = row ? { classList: new Set() } : null; if (rowEl) rowEl.classList.add = rowEl.classList.add.bind(rowEl.classList);
  return { classList: { contains: (k) => c.has(k), add: (k) => c.add(k), has: (k) => c.has(k) }, getAttribute: (k) => a[k], setAttribute: (k, v) => { a[k] = v; }, closest: (s) => (/\.wl|\.lp-rw/.test(s) ? rowEl : null), row: rowEl, attrs: a }; };
test('a tick from not done to done: filled at once, the motion classes go on, the list redraws after the motion', async () => {
  const t = el('tick', 'false', true), t0 = Date.now(), p = celebrate(t, false);
  assert.equal(t.attrs['aria-pressed'], 'true'); assert.ok(t.classList.has('c-pop')); assert.ok(t.row.classList.has('c-settle'));
  assert.equal(await p, true); assert.ok(Date.now() - t0 >= DONE_MS - 20); assert.ok(DONE_MS <= 400, 'short: under the tap budget for a list change');
});
test('Reduce motion: filled at once, nothing moves, the list redraws at once; a done row (Undo) and other controls play nothing', async () => {
  const t = el('tick', 'false', true); assert.equal(await celebrate(t, true), false); assert.equal(t.attrs['aria-pressed'], 'true'); assert.ok(!t.classList.has('c-pop'));
  const d = el('tick', 'true', true); assert.equal(await celebrate(d, false), false); assert.ok(!d.classList.has('c-pop'));
  assert.equal(await celebrate(el('btn', 'false', false), false), false); assert.equal(await celebrate(null), false);
});
test('All done for today only when nothing is late or left and something was done', () => {
  assert.equal(allClear({ counts: () => ({ late: 0, today: 0, done: 3, left: 0 }) }), true);
  assert.equal(allClear({ counts: () => ({ late: 1, today: 0, done: 3, left: 1 }) }), false);
  assert.equal(allClear({ counts: () => ({ late: 0, today: 1, done: 3, left: 1 }) }), false);
  assert.equal(allClear({ counts: () => ({ late: 0, today: 0, done: 0, left: 0 }) }), false);
  assert.equal(allClear({ counts: () => { throw new Error('not loaded'); } }), false);
});
test('the motion uses kit tokens only and stops with Reduce motion', () => {
  const css = fs.readFileSync(new URL('./chores.css', import.meta.url), 'utf8');
  assert.match(css, /\.tick\.c-pop>span::after\{[^}]*animation:c-ring var\(--motion-slow\) var\(--ease-enter\)/); assert.match(css, /\.c-settle>:not\(\.tick\)\{opacity:\.6;transition:opacity var\(--motion-slow\) var\(--ease-standard\)\}/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[^}]*\.tick\.c-pop>span::after[^}]*\{animation:none\}/);
});
