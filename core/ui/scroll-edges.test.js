import test from 'node:test';
import assert from 'node:assert/strict';
import { moreAt, scrollFor, padFor, mark, watchEdges } from './scroll-edges.js';

test('moreAt: nothing when the row fits, the end at the start, both in the middle, the start at the end', () => {
  assert.equal(moreAt({ left: 0, width: 358, client: 358 }), '');
  assert.equal(moreAt({ left: 0, width: 359, client: 358 }), '');            // 1 px of rounding is not "more"
  assert.equal(moreAt({ left: 0, width: 700, client: 390 }), 'end');
  assert.equal(moreAt({ left: 120, width: 700, client: 390 }), 'both');
  assert.equal(moreAt({ left: 310, width: 700, client: 390 }), 'start');
  assert.equal(moreAt({ left: 309, width: 700, client: 390 }), 'start');     // within the slack of the end
  assert.equal(moreAt({ left: -120, width: 700, client: 390 }), 'both');    // right to left
});
test('scrollFor: an item hidden past either edge comes fully in, clear of the fade; one in view stays', () => {
  assert.equal(scrollFor({ left: 0, client: 390, itemStart: 16, itemEnd: 80, pad: 32 }), null);
  assert.equal(scrollFor({ left: 0, client: 390, itemStart: 600, itemEnd: 690, pad: 32 }), 690 + 32 - 390);
  assert.equal(scrollFor({ left: 300, client: 390, itemStart: 100, itemEnd: 180, pad: 32 }), 68);
  assert.equal(scrollFor({ left: 300, client: 390, itemStart: 10, itemEnd: 80, pad: 32 }), 0);
  assert.equal(scrollFor({ left: 0, client: 390, itemStart: 300, itemEnd: 370, pad: 32 }), 12);   // cut by the fade only: still brought clear
});

// a small stand-in for a scrolling row
function row({ width, client, items = [] }) {
  const ls = {}, el = { dataset: {}, isConnected: true, scrollWidth: width, clientWidth: client, _x: 0, children: [], style: { getPropertyValue: () => '', setProperty() {}, removeProperty() {} },
    get scrollLeft() { return this._x; }, set scrollLeft(v) { this._x = Math.max(0, Math.min(v, width - client)); },
    addEventListener: (k, f) => { ls[k] = f; }, fire: (k) => ls[k] && ls[k](),
    getBoundingClientRect: () => ({ left: 0, right: client }), querySelector: (s) => items.find((i) => i.sel === s) || null };
  for (const i of items) i.getBoundingClientRect = () => ({ left: i.start - el._x, right: i.end - el._x });
  return el;
}
const tick = () => new Promise((r) => setTimeout(r, 5));
globalThis.getComputedStyle = () => ({ scrollPaddingInlineStart: '32px' });

test('mark sets data-more and takes it away when the row fits', () => {
  const el = row({ width: 700, client: 390 });
  assert.equal(mark(el), 'end'); assert.equal(el.dataset.more, 'end');
  el.scrollLeft = 310; mark(el); assert.equal(el.dataset.more, 'start');
  el.scrollWidth = 390; mark(el); assert.equal('more' in el.dataset, false);
});
test('watchEdges brings the current tab in, remembers the place for a new row, and follows scrolling', async () => {
  const cur = { sel: '[aria-current]', dataset: { lap: 'tab|board' }, start: 600, end: 680 };
  const a = row({ width: 760, client: 390, items: [cur] });
  watchEdges(a, '[aria-current]', 't1'); await tick();
  assert.equal(a.scrollLeft, 680 + 32 - 390); assert.equal(a.dataset.more, 'both');
  // the page draws again: a new row element with the same tab current keeps where it was, and does not jump
  const b = row({ width: 760, client: 390, items: [{ ...cur }] });
  watchEdges(b, '[aria-current]', 't1'); await tick();
  assert.equal(b.scrollLeft, 322);
  // the person scrolls to the end: the fade moves to the start only
  b.scrollLeft = 370; b.fire('scroll'); await tick();
  assert.equal(b.dataset.more, 'start');
  // the same tab stays current: no scroll back to it
  watchEdges(b, '[aria-current]', 't1'); await tick();
  assert.equal(b.scrollLeft, 370);
});

test('padFor: a little more padding when the edge falls in a gap, none when a label is already under the fade', () => {
  // Notes at 390, empty: Archive ends just before the fade and the next tab starts past it (only its padding would show)
  const notes = [[16, 56], [58, 147], [149, 210], [212, 300], [302, 373], [375, 503], [505, 553]].map(([l, r]) => ({ l, r }));
  assert.equal(padFor(notes, { client: 390, base: 12, fade: 32 }), 1);
  // To-Do at 390: "Someday" already crosses the edge
  const todo = [[16, 84], [86, 184], [186, 283], [285, 355], [357, 448], [450, 492], [494, 556], [558, 624], [626, 668]].map(([l, r]) => ({ l, r }));
  assert.equal(padFor(todo, { client: 390, base: 12, fade: 32 }), 0);
  // nothing reachable within the cap: no change
  assert.equal(padFor([{ l: 16, r: 100 }, { l: 600, r: 700 }], { client: 390, base: 12, fade: 32, max: 6 }), 0);
});
