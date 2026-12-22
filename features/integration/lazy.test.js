import test from 'node:test';
import assert from 'node:assert/strict';
import { createLazyRegistry, APP_OF, LOADERS } from './lazy.js';
import { KINDS } from '../today/catalog.js';

// The real loaders need a browser (the widgets build DOM): they are exercised by the Playwright journeys. Here: the lazy mechanics.
test('every kind is registered; an app is imported only when one of its kinds is first drawn, once, and its CSS is linked once', async () => {
  const seen = [], links = [];
  const mk = (app, types) => async (h, reg) => { seen.push(app); for (const t of types) reg.register({ type: t, app, title: t, icon: 'x', load: async (s) => ({ body: `${t}-${s}` }) }); };
  const loaders = {}; for (const app of new Set(Object.values(APP_OF))) loaders[app] = mk(app, Object.keys(APP_OF).filter((t) => APP_OF[t] === app));
  const r = createLazyRegistry({}, { loaders, link: (x) => links.push(x) });
  assert.equal(r.list().length, Object.keys(KINDS).length); assert.deepEqual(seen, []);
  assert.match(await r.load('photos', 'S'), /widget-big/);                     // a kind with no app yet stays a stand-in
  assert.deepEqual(seen, []);
  assert.deepEqual(await r.load('budget', 'M'), { body: 'budget-M' }); await r.load('budget', 'L');
  assert.deepEqual(seen, ['budget']); assert.deepEqual(links, ['features/budget/budget.css']);
  await Promise.all([r.load('todo', 'S'), r.load('upnext', 'S')]);
  assert.deepEqual(seen, ['budget', 'todo']);                                  // To-Do and Up next share one load
  assert.equal(r.get('budget').lazy, true); assert.ok(r.get('budget').load);
});
test('a loader that fails can be tried again, and a kind its app does not register says so', async () => {
  let n = 0; const loaders = { water: async () => { if (++n === 1) throw new Error('offline'); } };
  const r = createLazyRegistry({}, { loaders });
  await assert.rejects(r.load('water', 'S'), /offline/); await assert.rejects(r.load('water', 'S'), /did not register water/); assert.equal(n, 2);
});
test('every app that has kinds has a loader and CSS list', () => { for (const app of new Set(Object.values(APP_OF))) assert.equal(typeof LOADERS[app], 'function', app); });
test('an app with a peek draws from its small view first; the full app loads on idle and the shell is told', async () => {
  const seen = [], idle = []; let upgraded = null;
  const loaders = { water: async (h, reg) => { seen.push('full'); reg.register({ type: 'water', app: 'water', title: 'w', icon: 'x', load: async () => ({ body: 'full' }) }); } };
  const peeks = { water: async (h, reg) => { seen.push('peek'); reg.register({ type: 'water', load: async () => ({ body: 'peek' }) }); } };
  const r = createLazyRegistry({}, { loaders, peeks, idle: (f) => idle.push(f), upgraded: (a) => { upgraded = a; } });
  assert.deepEqual(await r.load('water', 'S'), { body: 'peek' }); assert.deepEqual(seen, ['peek']);
  await idle[0](); assert.deepEqual(seen, ['peek', 'full']); assert.equal(upgraded, 'water');
  assert.deepEqual(await r.load('water', 'S'), { body: 'full' });
});
test('a peek waits for the stylesheet the release build ships under a hashed name, and never asks for the source name', async () => {
  const links = [], added = [], was = { d: globalThis.document, w: globalThis.window };
  globalThis.window = { __assets: { 'features/skin/skin-widget.css': 'features/skin/skin-widget-ABCD1234.css' } };
  globalThis.document = { querySelectorAll: () => links, createElement: () => ({}), head: { appendChild: (l) => { added.push(l); return l; } } };
  try {
    let styled; const peeks = { skin: async (h, reg, c) => { styled = c.styled; reg.register({ type: 'skin', load: async () => ({ body: 'peek' }) }); } };
    const r = createLazyRegistry({}, { peeks, loaders: {}, idle: () => {}, link: (rel) => links.push({ href: 'https://x.test/' + window.__assets[rel], sheet: {} }) });
    await r.load('skin', 'S'); await styled('features/skin/skin-widget.css');
    assert.equal(links.length, 1); assert.deepEqual(added, []);
  } finally { globalThis.document = was.d; globalThis.window = was.w; }
});
