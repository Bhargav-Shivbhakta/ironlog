// An empty list reads as empty, not as "everything is bought" (rating 2026-12-23, Grocery gap 1: "0 of 0 bought" and "Everything is bought" on a new list).
import test from 'node:test';
import assert from 'node:assert/strict';
import { groceryBody, meter, wfoot } from './widget-views.js';

const D = (items) => { const n = items.length, bought = items.filter((x) => x.done).length;
  return { items, budget: 90, wk: 1, active: 1, weeks: [], predicted: [], due: [], low: [], canFinish: true, check: {}, cur: { done: false, stats: { n, bought, left: n - bought, spent: 0, planned: 0 } } }; };
const item = (id, done) => ({ id, n: 'Milk ' + id, q: 1, b: done ? 1 : 0, p: 1.2, u: '', c: 'Dairy', s: 'Supermarket', done });

test('an empty list: no "0 of 0 bought", no "Everything is bought", an Add control on every size', () => {
  const d = D([]);
  for (const size of ['S', 'M', 'L']) { const h = groceryBody(d, size, { cat: 'All' }); assert.doesNotMatch(h, /0 of 0 bought|Everything is bought|All bought/, size); }
  assert.match(groceryBody(d, 'S', {}), /Nothing on the list/); assert.match(groceryBody(d, 'S', {}), /data-act="g.add"[^>]*aria-label="Add an item"/);
  assert.match(groceryBody(d, 'M', {}), /Nothing on the list\./);
  const L = groceryBody(d, 'L', {}); assert.match(L, /Nothing on the list yet/); assert.match(L, /data-act="g.add"/); assert.doesNotMatch(L, /data-act="g.finish"/, 'nothing to finish on an empty list (rating 2026-12-25)');
  assert.match(meter(d), /<b>Trip budget<\/b>/); assert.match(meter(d), /aria-label="Open the whole list: Trip budget, \$0 of \$90 spent"/);
  assert.doesNotMatch(wfoot(d), /g.finish/); assert.match(wfoot(d), /g.pantry/, 'Pantry stays'); assert.equal(wfoot(d, 1), '');
});
test('a list where everything is bought still says so, with Finish trip as the main button', () => {
  const d = D([item('a', true), item('b', true)]);
  assert.match(groceryBody(d, 'L', {}), /Everything is bought/); assert.match(groceryBody(d, 'S', {}), /All bought/); assert.match(groceryBody(d, 'M', {}), /Everything is bought\./);
  assert.match(meter(d), /<b>2 of 2 bought<\/b>/); assert.match(wfoot(d), /btn--primary" data-act="g.finish"/);
});
test('an empty list shows what is usually bought, one Add each, leaving out what is already listed', () => {
  const d = { ...D([]), recents: [{ id: 'p1', name: 'Oat milk', store: 'Supermarket' }, { id: 'p2', name: 'Eggs', store: '' }] };
  const L = groceryBody(d, 'L', {}); assert.match(L, /Usually on your list/); assert.match(L, /data-act="g.addc\|p1"[^>]*aria-label="Add Oat milk"/); assert.match(L, /class="wl xr"/, 'the rows after the first show while they fit');
  assert.doesNotMatch(groceryBody(D([]), 'L', {}), /Usually on your list/, 'nothing bought before: no section');
  const one = { ...D([{ ...item('a', false), pid: 'p1' }]), recents: d.recents }; assert.doesNotMatch(groceryBody(one, 'L', {}), /Usually on your list/, 'only on an empty list');
});
test('with nothing bought before, the empty list offers what is running low, or your products', () => {
  const L = groceryBody({ ...D([]), again: { title: 'Running low at home', items: [{ id: 'p9', name: 'Rice', store: 'Running low' }] } }, 'L', {});
  assert.match(L, /Running low at home/); assert.match(L, /data-act="g.addc\|p9"/);
});
