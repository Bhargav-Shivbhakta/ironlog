// The "who is not a function" bug, and every app page drawn on the real engine (made-up Alex and Sam): no throw, the words that matter are there, long names do not break it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevChores } from './dev.js';
import { createModel } from './model.js';
import { createApp } from './lazy.js';
import { PAGE_VIEWS, PAGE_ROUTES, viewOf, routeOf } from './pages.js';

const TODAY = '2026-12-14', text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const flags = { weather: true, proof: true, helper: true }, call = async () => ({ days: [{ date: TODAY, code: 61, rainPct: 90, maxC: 15, minC: 8 }, { date: '2026-12-15', code: 1, rainPct: 5, maxC: 15, minC: 8 }] });
const mk = (o = {}) => createDevChores({ bus: createBus({ strict: false }), today: () => TODAY, history: true, call, flags, ...o });

test('who is not a function: the model takes who as a function, a string or nothing, and never throws', async () => {
  const { engine, model } = await mk();
  for (const who of [() => 'alex', 'alex', undefined, null]) { const m = createModel({ engine, who, people: who === undefined ? undefined : ['alex', 'sam'], nameOf: undefined, today: TODAY, kv: model.kv }); await m.load(); assert.equal(typeof m.me, 'function'); assert.ok(m.b.today); m.people(); m.name('sam'); }
});
test('page routes: one per page, named chores-<page>, and the router name maps back', () => {
  assert.equal(Object.keys(PAGE_ROUTES).length, PAGE_VIEWS.length);
  for (const v of PAGE_VIEWS) { assert.equal(PAGE_ROUTES[routeOf(v)].door, 'chores'); assert.equal(viewOf(routeOf(v)), v); }
  assert.equal(viewOf('chores'), null); assert.equal(viewOf('diet-history'), null);
});
test('every page draws on real data, with long names too', async () => {
  for (const long of [false, true]) {
    const { engine, model: m } = await mk({ long }); await m.load();
    await engine.services.set('helper', true); const app = createApp({ m, eng: engine }), seen = {};
    for (const n of PAGE_VIEWS) { const arg = n === 'link' ? m.b.all[0].id : undefined, D = await app.prep(n, arg, {}), c = app.views[n](m, D); assert.ok(c.t && c.b.length > 20, n); seen[n] = text(c.b); }
    assert.match(seen.history, /Consistency/); assert.match(seen.history, /Activity/); assert.match(seen.people, /You are Alex/); assert.match(seen.backup, /Save a copy/);
    assert.match(seen.points, /Off by default/); assert.match(seen.season, /Resting now/); assert.match(seen.services, /Weather/); assert.match(seen.helpers, /Live links/);
  }
});
test('history: the log search finds a person by name, not only by id', async () => {
  const { engine, model: m } = await mk(); await m.load(); const app = createApp({ m, eng: engine }), D = await app.prep('history', undefined, {});
  const { filterRows } = await import('./app-b.js'); const sam = filterRows(m, D.all, { q: 'Sam', person: 'all', from: '', to: '' });
  assert.ok(sam.length > 0 && sam.every((h) => (h.doers || [h.by]).includes('sam') || /sam/i.test(h.task + (h.notes || ''))));
  assert.equal(filterRows(m, D.all, { q: 'zzzz', person: 'all', from: '', to: '' }).length, 0);
});
