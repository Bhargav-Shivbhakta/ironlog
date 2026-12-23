import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRouter, browserHash, parseHash, buildHash } from './router.js';
import { ROUTES } from './routes.js';

function fake(initial = '') {
  let hash = initial; const fns = new Set();
  return { loc: { get: () => hash, set: (h) => { hash = h; }, replace: (h) => { hash = h; } }, win: { on: (f) => { fns.add(f); return () => fns.delete(f); } }, fire: () => fns.forEach((f) => f()), get hash() { return hash; }, put(h) { hash = h; } };
}
const mk = (o = {}, f = fake()) => ({ f, r: createRouter({ table: ROUTES, loc: f.loc, win: f.win, ...o }) });

test('parse and build plain #name hashes with params', () => {
  assert.deepEqual(parseHash('#diet?date=2026-12-17'), { name: 'diet', params: { date: '2026-12-17' } });
  assert.deepEqual(parseHash('#/today'), { name: 'today', params: {} });
  assert.equal(buildHash('diet', { date: '2026-12-17' }), '#diet?date=2026-12-17');
  assert.equal(buildHash('today'), '#today');
});
test('empty hash lands on the landing; without a notfound route, unknown names go to the landing and the address is corrected', () => {
  const { notfound, ...table } = ROUTES; const f = fake(), r = createRouter({ table, loc: f.loc, win: f.win }); assert.equal(r.start().name, 'today');
  f.put('#nonsense'); f.fire(); assert.equal(r.current().name, 'today'); assert.equal(f.hash, '#today');
});
test('an unknown name shows the notfound screen and keeps the address (Back leaves it); an unknown page of an app goes to that app', () => {
  const { r, f } = mk(); assert.equal(r.start().name, 'today'); assert.equal(f.hash, '', 'an empty hash is not "not found"');
  f.put('#nonsense'); f.fire(); assert.equal(r.current().name, 'notfound'); assert.equal(r.current().params.path, 'nonsense'); assert.equal(f.hash, '#nonsense'); assert.equal(r.current().title, 'Page not found');
  f.put('#budget-gone'); f.fire(); assert.equal(r.current().name, 'budget'); assert.equal(f.hash, '#budget', 'an old page of an app: its home, address corrected');
  f.put('#diet-recipes'); f.fire(); assert.equal(r.current().name, 'diet-recipes', 'known pages are untouched');
  f.put('#' + 'x'.repeat(300)); f.fire(); assert.equal(r.current().params.path.length, 80, 'the name kept is short');
  assert.equal(r.back(), 'screen', 'Back leaves the screen for the one before');
});
test('go changes the hash and notifies once; the same route twice does not notify twice', () => {
  const { r, f } = mk(); r.start(); let n = 0; r.on(() => n++);
  r.go('diet'); assert.equal(f.hash, '#diet'); assert.equal(r.current().door, 'diet'); assert.equal(n, 1);
  r.go('diet'); assert.equal(n, 1);
});
test('hashchange from the system (back gesture, link) is followed', () => {
  const { r, f } = mk(); r.start(); f.put('#schedule'); f.fire(); assert.equal(r.current().name, 'schedule');
});
test('guard: a route whose needs are not met goes to the landing', () => {
  const table = { ...ROUTES, budget: { door: 'budget', title: 'Budget', needs: ['plan.budget'] } };
  const f = fake('#budget'); const r = createRouter({ table, loc: f.loc, win: f.win, can: (n) => !n.includes('plan.budget') });
  assert.equal(r.start().name, 'today');
});
test('back closes the top sheet first, then goes one screen back, then to the landing', () => {
  let sheets = 1; const { r, f } = mk({ closeSheet: () => (sheets ? (sheets--, true) : false) });
  r.start(); r.go('diet'); r.go('training');
  assert.equal(r.back(), 'sheet'); assert.equal(r.current().name, 'training');
  assert.equal(r.back(), 'screen'); assert.equal(r.current().name, 'diet'); assert.equal(f.hash, '#diet');
  assert.equal(r.back(), 'screen'); assert.equal(r.current().name, 'today');
  assert.equal(r.back(), 'none');
});
test('back from a first screen that is not the landing goes to the landing', () => {
  const { r } = mk({}, fake('#skin')); r.start(); assert.equal(r.back(), 'landing'); assert.equal(r.current().name, 'today');
});
test('every route has a door and a title; the eleven app doors and Today', () => {
  for (const [k, v] of Object.entries(ROUTES)) assert.ok(v.door && v.title, k);
  assert.deepEqual([...new Set(Object.values(ROUTES).map((v) => v.door))].sort(), ['budget', 'chores', 'clock', 'diet', 'grocery', 'pledge', 'schedule', 'skin', 'today', 'todo', 'training', 'water']);
});

test('every Chores page is a route of the chores door, same names as the app', async () => {
  const { ROUTES } = await import('./routes.js'), { PAGE_ROUTES } = await import('../../features/chores/pages.js');
  for (const [k, v] of Object.entries(PAGE_ROUTES)) assert.deepEqual(ROUTES[k], v, k);
});
test('every Grocery and To-Do page is a route of its door, same names as the app (register.js re-exports Grocery\'s)', async () => {
  const { ROUTES } = await import('./routes.js'), g = await import('../../features/grocery/pages.js'), t = await import('../../features/todo/pages.js');
  for (const P of [g.PAGE_ROUTES, t.PAGE_ROUTES]) for (const [k, v] of Object.entries(P)) assert.deepEqual(ROUTES[k], v, k);
});

test('in a browser, back goes back in history, else to the app home', () => {
  const entries = [{ hash: '#chores-history', state: null }]; let i = 0; const on = [];
  const w = {
    location: { get hash() { return entries[i].hash; }, set hash(h) { entries.splice(++i, entries.length, { hash: h, state: null }); } },
    history: { get state() { return entries[i].state; }, replaceState(s, _, h) { entries[i] = { hash: h ?? entries[i].hash, state: s }; }, back() { if (i > 0) { i--; on.forEach((f) => f()); } } },
    addEventListener: (_, f) => on.push(f), removeEventListener() {},
  };
  const { loc, win } = browserHash(w);
  const table = Object.fromEntries(['today', 'chores', 'chores-history', 'chores-people'].map((n) => [n, { title: n }]));
  const r = createRouter({ table, loc, win }); r.start();
  assert.equal(r.back(), 'home'); assert.equal(r.current().name, 'chores');
  r.go('chores-people'); assert.equal(r.back(), 'screen'); assert.equal(r.current().name, 'chores');
  assert.equal(i, 0); assert.equal(r.back(), 'landing');
});
