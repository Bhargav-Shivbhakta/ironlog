// Tests of app/sw.js: the real file runs in a vm with a fake `self`, `caches` and `fetch` (an in-memory site served from the repo).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const REPO = path.resolve(new URL('..', import.meta.url).pathname), BASE = 'http://hub.test/';
function memCaches() {
  const stores = new Map(), keyOf = (r, o) => { const u = new URL(typeof r === 'string' ? r : r.url); if (o && o.ignoreSearch) u.search = ''; return u.href; };
  const open = async (n) => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n); return { put: async (r, res) => { m.set(keyOf(r), res); }, match: async (r, o) => [...m].find(([k]) => k === keyOf(r, o) || (o && o.ignoreSearch && keyOf(k, o) === keyOf(r, o)))?.[1] }; };
  return { stores, open, keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n), match: async (r, o) => { for (const n of stores.keys()) { const x = await (await open(n)).match(r, o); if (x) return x; } } };
}
const site = (down = () => false) => { const log = []; const f = async (r) => { const u = typeof r === 'string' ? r : r.url; log.push(u); if (down()) throw new TypeError('offline'); const p = path.join(REPO, new URL(u).pathname); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return new Response('', { status: 404 }); return new Response(fs.readFileSync(p), { status: 200 }); }; return { f, log }; };
function loadSw(version) {
  let src = fs.readFileSync(path.join(REPO, 'app/sw.js'), 'utf8'); if (version) src = src.replace(/const VERSION = '[^']+'/, `const VERSION = '${version}'`);
  const self = { location: { href: BASE + 'app/sw.js' } }; vm.runInNewContext(src, { self, URL, Response, Request, console, fetch: () => { throw new Error('no network'); } }); return self.__sw;
}
const nav = (p) => ({ url: BASE + p, method: 'GET', mode: 'navigate' }), get = (p) => ({ url: BASE + p, method: 'GET', mode: 'cors' });

test('the import reader finds static imports and exports, not dynamic ones', () => {
  const sw = loadSw();
  assert.deepEqual([...sw.staticImports("import { a } from './a.js';\nimport b from '../b.js'; export * from './c.js'; export { d } from './d.js';\nconst x = await import('./lazy.js');\nimport './e.js';")], ['./a.js', '../b.js', './c.js', './d.js', './e.js']);
});
test('install precaches the shell: door pages, boot, every statically imported module and the CSS; none of it is missing', async () => {
  const sw = loadSw(), caches = memCaches(), { f } = site(), files = await sw.precache(caches, f);
  for (const need of ['app/index.html', 'app/budget/index.html', 'doors/boot.js', 'doors/door.js', 'core/bus/bus.js', 'features/integration/hub-core.js', 'features/integration/hub-rules.js', 'features/integration/lazy.js', 'design/kit/index.css', 'features/today/today.css']) assert.ok(files.includes(BASE + need), need);
  assert.ok(!files.some((x) => /features\/(budget|diet|grocery)\/widget\.js/.test(x)), 'feature files are lazy, not in the shell');
  assert.ok(caches.stores.has('hub-app-shell-' + sw.VERSION));
});
test('a missing shell file fails the install', async () => {
  const sw = loadSw(), caches = memCaches(), real = site().f; await assert.rejects(sw.precache(caches, async (u, o) => (/boot\.js$/.test(u) ? new Response('', { status: 404 }) : real(u, o))), /shell file missing/);
});
test('offline: the door page opens from the cache, and a precached module is served without the network', async () => {
  const sw = loadSw(), caches = memCaches(), up = site(); await sw.precache(caches, up.f);
  let down = true; const off = site(() => down);
  const page = await sw.handle(nav('app/index.html'), caches, off.f); assert.equal(page.status, 200); assert.match(await page.text(), /app-root/);
  const other = await sw.handle(nav('app/budget/index.html?x=1'), caches, off.f); assert.equal(other.status, 200, 'any door page, with a query');
  const boot = await sw.handle(get('doors/boot.js'), caches, off.f); assert.equal(boot.status, 200); assert.equal(off.log.filter((u) => /boot\.js/.test(u)).length, 0, 'no network used');
});
test('feature files are cached the first time an app opens, then work offline', async () => {
  const sw = loadSw(), caches = memCaches(), on = site(); await sw.precache(caches, on.f);
  const file = 'features/budget/widget.js'; assert.equal(await caches.match(get(file)), undefined);
  assert.equal((await sw.handle(get(file), caches, on.f)).status, 200); assert.ok(caches.stores.has('hub-app-lazy-' + sw.VERSION));
  const off = site(() => true); assert.equal((await sw.handle(get(file), caches, off.f)).status, 200); assert.equal(off.log.length, 0);
  await assert.rejects(sw.handle(get('features/diet/widget.js'), caches, off.f), /offline/, 'never opened and offline: nothing to serve');
});
test('other origins, non-GET and failed answers are not cached', async () => {
  const sw = loadSw(), caches = memCaches(), on = site();
  await sw.handle({ url: 'https://fonts.googleapis.com/x.css', method: 'GET', mode: 'cors' }, caches, async () => new Response('x'));
  await sw.handle({ url: BASE + 'features/x.js', method: 'POST', mode: 'cors' }, caches, async () => new Response('x'));
  await sw.handle(get('features/missing.js'), caches, on.f); assert.equal((await caches.keys()).length, 0);
});
test('update: a new version installs beside the old one; activating removes the old caches only', async () => {
  const caches = memCaches(), on = site(), v1 = loadSw('t1'), v2 = loadSw('t2');
  await v1.precache(caches, on.f); await v1.handle(get('features/todo/widget.js'), caches, on.f); caches.stores.set('fit-hub-v125', new Map());           // the live app's own cache is not ours
  await v2.precache(caches, on.f); assert.ok(caches.stores.has('hub-app-shell-t1') && caches.stores.has('hub-app-shell-t2'), 'both while waiting');
  await v2.activate(caches); assert.deepEqual([...caches.stores.keys()].sort(), ['fit-hub-v125', 'hub-app-shell-t2'], 'old app caches gone, live app cache kept');
});
test('the worker waits for the page: no skipWaiting at install, and it answers SKIP_WAITING and VERSION', () => {
  const src = fs.readFileSync(path.join(REPO, 'app/sw.js'), 'utf8');
  assert.ok(!/addEventListener\('install'.*self\.skipWaiting\(\)/.test(src.replace(/\/\/.*$/gm, ''))); assert.match(src, /SKIP_WAITING/); assert.match(src, /type: 'VERSION'/);
});

test('a built service worker (PRECACHE written by tools/release/build.js) caches exactly that list and nothing is read for imports', async () => {
  const src = fs.readFileSync(path.join(REPO, 'app/sw.js'), 'utf8').replace('const PRECACHE = null;', `const PRECACHE = ${JSON.stringify(['app/index.html', 'assets/boot-AAAA.js', 'design/kit/icons.svg'])};`);
  const self = { location: { href: BASE + 'app/sw.js' } }; vm.runInNewContext(src, { self, URL, Response, Request, console, fetch: () => { throw new Error('no network'); }, caches: {} });
  const got = [], f = async (u) => { got.push(typeof u === 'string' ? u : u.url); return new Response('x', { status: 200 }); }, caches = memCaches();
  const files = await self.__sw.precache(caches, f);
  const want = [BASE + 'app/index.html', BASE + 'assets/boot-AAAA.js', BASE + 'design/kit/icons.svg']; assert.deepEqual([...files], want); assert.deepEqual([...got], want);
  await assert.rejects(self.__sw.precache(caches, async () => new Response('', { status: 404 })), /shell file missing/);
});

test('CACHE_URLS: what the page loaded before the worker controlled it is cached once; other origins and already cached files are skipped', async () => {
  const sw = loadSw(), caches = memCaches(), got = [], f = async (u) => { got.push(u); return new Response('x', { status: 200 }); };
  await (await caches.open(sw.LAZY_CACHE)).put(BASE + 'assets/have.js', new Response('y'));
  await sw.keepUrls(caches, f, [BASE + 'assets/a.js', BASE + 'assets/have.js', 'https://other.example/x.js', BASE + 'assets/a.css']);
  assert.deepEqual([...got], [BASE + 'assets/a.js', BASE + 'assets/a.css']); assert.ok(await caches.match(BASE + 'assets/a.js'));
});
test('the release switch is never stale: app/config.js and the Firebase settings are network first, the kept copy only when offline', async () => {
  let down = false; const sw = loadSw(), caches = memCaches(), s = site(() => down);
  await sw.precache(caches, s.f);
  for (const p of ['app/config.js', 'assets/firebase-config.js']) {
    const before = s.log.length; const r = await sw.handle(get(p), caches, s.f); assert.equal(r.status, 200); assert.ok(s.log.length > before, p + ' fetched from the network although cached');
  }
  down = true; const off = await sw.handle(get('app/config.js'), caches, s.f); assert.equal(off.status, 200, 'offline: the kept copy');
});
test('the release switch skips the HTTP cache too (cache: no-cache), so a roll back is not held for the max-age', async () => {
  const sw = loadSw(), caches = memCaches(), seen = []; const { f } = site();
  await sw.handle(get('app/config.js'), caches, async (r) => { seen.push(r.cache); return f(r); });
  assert.deepEqual(seen, ['no-cache']);
});

// ---- alerts with the app closed --------------------------------------------------------------------------------------------------
function loadWorker(clients) {
  const on = {}, shown = [];
  const self = { location: { href: BASE + 'app/sw.js' }, addEventListener: (t, f) => { on[t] = f; }, skipWaiting() {}, clients, registration: { showNotification: async (title, options) => { shown.push({ title, ...options }); } } };
  vm.runInNewContext(fs.readFileSync(path.join(REPO, 'app/sw.js'), 'utf8'), { self, URL, Response, Request, console });
  const fire = async (type, event) => { let wait; on[type]({ waitUntil: (p) => { wait = p; }, ...event }); await wait; };
  return { sw: self.__sw, shown, fire };
}
const push = (json) => ({ data: { json: () => json } });

test('push: the notify engine\'s message is shown, from our web push and from FCM; an unreadable one still shows something', async () => {
  const { shown, fire } = loadWorker({});
  const { pushChannel } = await import('../engines/notify/channels.js');
  let rec; await pushChannel(async (p, r) => { rec = r; }, { uid: 'u', tz: 'UTC' }).send({ id: 'n1', fireAt: 1, title: 'Call the school', body: 'Due now', link: '#todo', tag: 'todo:due:t1', actions: ['done'] });
  await fire('push', push({ title: rec.title, body: rec.body, route: rec.link, link: rec.link, door: rec.door, rid: rec.id, sourceId: 'n1' }));       // functions/push/webpush.js
  await fire('push', push({ notification: { title: 'Water', body: 'A glass?' }, data: { route: '#water', rid: 'w1', door: 'today' } }));                  // FCM
  await fire('push', { data: { json: () => { throw new Error('not json'); } } });
  assert.deepEqual(shown.map((n) => [n.title, n.body, n.tag, n.data.url]), [
    ['Call the school', 'Due now', 'n1', BASE + 'app/todo/index.html#todo'], ['Water', 'A glass?', 'w1', BASE + 'app/water/index.html#water'], ['Wrenna', '', undefined, BASE + 'app/index.html#today']]);
  for (const n of shown) assert.ok(fs.existsSync(path.join(REPO, new URL(n.icon).pathname)), n.icon);
});
test('a tap opens the deep link: each app\'s own page, Today\'s screens in the Today page, nothing outside the app', () => {
  const { sw } = loadWorker({}), at = (l) => sw.routeUrl(l).slice(BASE.length);
  assert.deepEqual(['#calendar', '#schedule', '#todo', '#water', '#clock', 'budget', '#grocery-list', 'inbox', '', 'https://other.example/x', '#../x'].map(at),
    ['app/index.html#calendar', 'app/schedule/index.html#schedule', 'app/todo/index.html#todo', 'app/water/index.html#water', 'app/clock/index.html#clock', 'app/budget/index.html#budget', 'app/grocery/index.html#grocery-list', 'app/index.html#inbox', 'app/index.html#today', 'app/index.html#today', 'app/index.html#today']);
});
test('a tap brings an open window of that page forward, else opens one', async () => {
  const log = [], win = (u) => ({ url: u, navigate: async (to) => { log.push(['navigate', to]); }, focus: async () => { log.push(['focus', u]); } });
  let open = [win(BASE + 'app/'), win(BASE + 'app/todo/index.html#todo-board')];
  const { fire } = loadWorker({ matchAll: async () => open, openWindow: async (u) => { log.push(['open', u]); } });
  const tap = async (u) => { let closed = false; await fire('notificationclick', { notification: { data: { url: u }, close: () => { closed = true; } } }); assert.ok(closed); };
  await tap(BASE + 'app/todo/index.html#todo'); await tap(BASE + 'app/index.html#calendar'); await tap(BASE + 'app/clock/index.html#clock');
  assert.deepEqual(log, [['navigate', BASE + 'app/todo/index.html#todo'], ['focus', BASE + 'app/todo/index.html#todo-board'], ['navigate', BASE + 'app/index.html#calendar'], ['focus', BASE + 'app/'], ['open', BASE + 'app/clock/index.html#clock']]);
});
test('a second name (ALIASES, written by the release build) is cached from the one download', async () => {
  const src = fs.readFileSync(path.join(REPO, 'app/sw.js'), 'utf8').replace('const ALIASES = {};', "const ALIASES = { 'assets/today.css': 'features/today/today.css' };");
  const self = { location: { href: BASE + 'app/sw.js' } }; vm.runInNewContext(src, { self, URL, Response, Request, console, fetch: () => { throw new Error('no network'); } });
  const caches = memCaches(), up = site(); await self.__sw.precache(caches, up.f);
  assert.equal(up.log.filter((u) => /assets\/today\.css/.test(u)).length, 0, 'not downloaded');
  const off = site(() => true), res = await self.__sw.handle(get('assets/today.css'), caches, off.f);
  assert.equal(res.status, 200); assert.match(await res.text(), /\.wgrid/);
});
test('error pages (tools/release/error-pages.js): precached; a 404 goes to app/404.html, a 5xx to the kept copy or app/500.html, no page at all offline to app/offline.html', async () => {
  const sw = loadSw(), caches = memCaches(), up = site(); const files = await sw.precache(caches, up.f);
  for (const p of ['app/404.html', 'app/500.html', 'app/offline.html']) assert.ok(files.includes(BASE + p), p + ' precached');
  const status = (n) => async () => new Response('x', { status: n });
  const r404 = await sw.handle(nav('app/nothing-here/'), caches, status(404)); assert.equal(r404.status, 302); assert.equal(r404.headers.get('location'), BASE + 'app/404.html');
  const loop = await sw.handle(nav('app/404.html'), caches, status(404)); assert.equal(loop.status, 404, 'the error page itself is never redirected (no loop)');
  const kept = await sw.handle(nav('app/budget/index.html'), caches, status(503)); assert.equal(kept.status, 200, 'a 5xx: the kept copy of the page'); assert.match(await kept.text(), /data-door="budget"/);
  const r500 = await sw.handle(nav('app/never-kept/'), caches, status(502)); assert.equal(r500.status, 302); assert.equal(r500.headers.get('location'), BASE + 'app/500.html');
  const ok = await sw.handle(nav('app/budget/index.html'), caches, up.f); assert.equal(ok.status, 200, 'a normal answer is passed through');
  // offline with no copy of the page: Today first (as before); only when even that is gone, the offline page
  const off = site(() => true); const shell = caches.stores.get('hub-app-shell-' + sw.VERSION);
  shell.delete(BASE + 'app/index.html');
  const r = await sw.handle(nav('app/never-kept/'), caches, off.f); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), BASE + 'app/offline.html');
  const page = await sw.handle(nav('app/offline.html'), caches, off.f); assert.equal(page.status, 200); assert.match(await page.text(), /data-error="offline"/);
});
