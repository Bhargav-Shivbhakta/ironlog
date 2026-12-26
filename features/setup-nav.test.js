// Launch check 2026-12-26 (A4): an app's first-run setup page (#settings?p=setup:<app>) belongs to that app. The nav marks the app's sidebar row and
// the Apps tab, in the app's colour (shell data-app), never Profile. Other settings pages still mark Profile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.document = globalThis.document || { documentElement: { dataset: {} } };
const { shellHTML, GROUPS } = await import('./chrome.js');
const groups = GROUPS.map(([name, apps]) => ({ name, apps })), me = { name: 'Alex Rivera', sub: '' };
const cur = (h) => [...h.matchAll(/<(a|button)[^>]*aria-current="page"[^>]*>/g)].map((m) => (m[0].match(/aria-label="([^"]+)"/) || m[0].match(/data-act="([^"]+)"/))[1]);
for (const app of ['training', 'water', 'grocery', 'budget', 'chores']) test(`setup:${app} marks ${app}, not Profile`, () => {
  const h = shellHTML({ route: 'settings', setup: app, app, title: 'Settings', owned: () => true, main: '', groups, me, panelOn: true });
  const c = cur(h); assert.ok(c.some((x) => x.toLowerCase() === app), c.join(',')); assert.ok(c.includes('nav|apps'), 'the Apps tab'); assert.ok(!c.some((x) => /^Profile/.test(x)), 'not Profile');
  assert.match(h, new RegExp(`class="shell[^"]*" data-app="${app}"`)); assert.match(h, new RegExp(`class="hn-bar" data-tabbar data-app="${app}"`));
});
test('any other settings page still marks Profile', () => {
  const h = shellHTML({ route: 'settings', setup: null, app: 'today', title: 'Settings', owned: () => true, main: '', groups, me, panelOn: true });
  assert.ok(cur(h).some((x) => /^Profile/.test(x)));
});
test('the shell passes the setup app from the route (app.js)', () => {
  const s = readFileSync(new URL('./app.js', import.meta.url), 'utf8'); assert.match(s, /\/\^setup:\(\[a-z\]\+\)\$\/\.exec/); assert.match(s, /setup: setupOf, app: setupOf \|\|/);
});
