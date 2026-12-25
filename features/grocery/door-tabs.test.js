// CEO 2026-12-23 (approved proposal): the Grocery door on a phone has List · Meals · Pantry · Cook, each one tap; only there (Today's widget does not show it).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { doorTabs, DOOR_TABS, groceryBody } from './widget-views.js';

const D = { items: [], budget: 90, wk: 1, active: 1, weeks: [], predicted: [], due: [], low: [], canFinish: true, check: {}, cur: { done: false, stats: { n: 0, bought: 0, left: 0, spent: 0, planned: 0 } } };
test('the row: four views, each a real control, List marked as where you are', () => {
  assert.deepEqual(DOOR_TABS.map((t) => t[1]), ['List', 'Meals', 'Pantry', 'Cook']); const h = doorTabs(true);
  assert.match(h, /^<nav class="hchips gtabs" aria-label="Grocery views">/); assert.match(h, /data-act="g\.list" aria-current="page">List/);
  for (const a of ['g.smart', 'g.pantry', 'c.cook']) assert.match(h, new RegExp(`data-act="${a.replace('.', '\\.')}">`)); assert.ok(!groceryBody(D, 'L', {}).includes('gtabs'), 'off the door (Today, tests): not drawn at all');
});
test('shown only on the phone door; Pantry is not also in the footer there', () => {
  const css = fs.readFileSync(new URL('./shared.css', import.meta.url), 'utf8'), door = fs.readFileSync(new URL('../integration/app-entry.css', import.meta.url), 'utf8'), phone = door.slice(door.indexOf('@media (max-width:700px){'), door.indexOf('@media (min-width:701px){'));
  assert.match(css, /\.gtabs\{display:none\}/); assert.match(phone, /html\[data-app-door="grocery"\][^{]*\.gtabs\{display:flex\}/); assert.match(phone, /\.wfoot \[data-act="g\.pantry"\]\{display:none\}/);
});
