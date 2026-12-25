// The low-stock need sits in its meal's row (CEO 2026-12-25): said in the row's line with Add to my list beside Ate it, so no meal drops off the card;
// what is already on the list says so; an eaten meal shows no need.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mrows } from './widget-views-core.js';
import { needFor, needRow } from './widget-views-pan.js';

const row = (id, slot, status = 'planned') => ({ id, slot, name: slot + ' meal', status, time: '19:30', kcal: 400, extra: false });
test('a planned meal that needs something says so in its row, with one tap to add it', () => {
  const v = { isToday: true, needed: [{ name: 'Tofu', slot: 'Dinner', status: 'finished', listed: false }, { name: 'Rice', slot: 'Lunch', listed: true }], rows: [row('a', 'Lunch'), row('b', 'Dinner'), row('c', 'Snack', 'eaten')] };
  const h = mrows({ ...v, needRow: needRow(needFor(v)) }, 3, 0), rows = h.split('<div class="wl ').slice(1);
  assert.match(rows[1], /<span class="dw-need">Tofu is out<\/span>/); assert.match(rows[1], /data-act="d.buy"[^>]*aria-label="Tofu is out, needed for dinner\. Add to my list"/);
  assert.match(rows[0], /Rice on your list/); assert.doesNotMatch(rows[0], /d.buy/); assert.doesNotMatch(rows[2], /dw-need|d.buy/);
  assert.equal((h.match(/data-act="d.eat\|/g) || []).length, 2, 'Ate it stays on both planned meals');
  assert.deepEqual(needFor({ isToday: false, needed: v.needed }), {});
});
