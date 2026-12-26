// The new app's own service worker (NOT the live /sw.js: that one keeps serving the old app). Scope /app/.
//   install   precaches the shell: the door pages, the boot module and every module it imports statically (found by reading the files, so the list
//             can't go stale), the kit CSS, icons. A failed file fails the install, so a half-cached shell never goes live.
//   fetch     navigations: network first, the cached door page when offline; a 404, a 5xx or no page at all goes to app/404.html, 500.html, offline.html. Everything else same-origin GET: cache first; a miss is fetched and kept
//             (feature files, engines and CSS are cached the first time an app opens: "lazy"). Other origins and non-GET go straight to the network.
//   push      an alert with the app closed (Calendar, Schedule, To-Do, Water, Clock …): shown as sent by the notify engine; a tap opens its page
//   update    a new VERSION installs beside the old worker and WAITS; the page shows "Update ready" and posts {type:'SKIP_WAITING'}; activate removes old caches.
// Bump VERSION in the same commit as any change to a cached file (cache names are versioned: hub-app-<VERSION>).
const VERSION = 'a14';
const PRECACHE = null;       // tools/release/build.js writes the exact shell file list here (dist/app/sw.js); null = the dev tree: the list is found by reading the imports
const ALIASES = {};          // tools/release/build.js: second names of precached files ({ 'assets/x.css': 'features/…/x-HASH.css' }), stored from the one download
const SHELL_CACHE = 'hub-app-shell-' + VERSION, LAZY_CACHE = 'hub-app-lazy-' + VERSION, PREFIX = 'hub-app-';
const ROOT = new URL('../', self.location.href);
if (typeof importScripts === 'function') importScripts('../features/grocery/family-share-sw.js');     // self.hhShare: the Grocery share target
if (typeof importScripts === 'function') importScripts('../features/notes/share-sw.js');               // self.ntShare: Share to Home Hub (the Notes chooser)
const url = (p) => new URL(p, ROOT).href;
const ENTRIES = ['app/index.html', 'app/404.html', 'app/500.html', 'app/offline.html', 'app/training/index.html', 'app/diet/index.html', 'app/todo/index.html', 'app/schedule/index.html', 'app/grocery/index.html', 'app/budget/index.html', 'app/chores/index.html', 'app/skin/index.html', 'app/pledge/index.html', 'app/water/index.html', 'app/clock/index.html',
  'app/config.js', 'assets/firebase-config.js', 'doors/boot.js', 'features/app.js', 'features/integration/lazy.js', 'features/integration/hub-core.js', 'features/integration/hub-rules.js', 'features/today/today.js', 'design/kit/index.css', 'design/kit/icons.svg', 'features/today/today.css', 'features/today/today-layout.css'];       // hub.js and today.js are import()ed by the boot (loaded in parallel with the first paint), so they are part of the shell

// "import x from './y.js'", "export … from './y.js'", "import './y.js'" (static, so the shell needs them); dynamic import('./y.js') is lazy
const FRESH = ['/app/config.js', '/assets/firebase-config.js'];      // never served stale (see handle)
const staticImports = (src) => [...src.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[^'"()]*?\bfrom\s*)?['"]([^'"]+)['"]/g)].map((m) => m[1]).filter((s) => /^\.{1,2}\//.test(s));
const cssLinks = (html) => [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/g)].map((m) => m[1]).filter((h) => !/^https?:/.test(h));

async function shellFiles(fetchFn) {
  const seen = new Set(), got = new Map(), queue = (PRECACHE || ENTRIES).map(url);
  if (PRECACHE) { for (const u of queue) { const res = await fetchFn(u, { cache: 'reload' }); if (!res.ok) throw new Error('shell file missing: ' + u); got.set(u, res); } return got; }
  while (queue.length) {
    const u = queue.shift(); if (seen.has(u)) continue; seen.add(u);
    const res = await fetchFn(u, { cache: 'reload' }); if (!res.ok) throw new Error('shell file missing: ' + u);
    const copy = res.clone();
    if (/\.js$/.test(u)) for (const s of staticImports(await copy.text())) queue.push(new URL(s, u).href);
    else if (/\.html$/.test(u)) for (const h of cssLinks(await copy.text())) queue.push(new URL(h, u).href);
    got.set(u, res);
  }
  return got;
}
async function precache(caches, fetchFn) {
  const files = await shellFiles(fetchFn), c = await caches.open(SHELL_CACHE);
  for (const [u, res] of files) await c.put(u, res);
  for (const [also, of] of Object.entries(ALIASES)) await c.put(url(also), await c.match(url(of)));
  return [...files.keys()];
}
async function handle(req, caches, fetchFn) {
  const u = new URL(req.url), same = u.origin === new URL(ROOT).origin;
  if (req.method !== 'GET' || !same) return fetchFn(req);
  if (req.mode === 'navigate') {
    // the error pages (tools/release/error-pages.js) by a redirect, so their relative links hold: a 404 -> app/404.html; a 5xx -> the kept copy,
    // else app/500.html; no network -> the kept copy, else Today, else app/offline.html
    const errorPage = (name) => (u.pathname.endsWith('/app/' + name) ? null : Response.redirect(url('app/' + name), 302));
    let res;
    try { res = await fetchFn(req); }
    catch { return (await caches.match(req, { ignoreSearch: true })) || (await caches.match(url('app/index.html'))) || (await caches.match(url('app/offline.html')) ? errorPage('offline.html') : null) || Response.error(); }
    if (res.ok) { (await caches.open(SHELL_CACHE)).put(req, res.clone()); return res; }
    if (res.status === 404) return errorPage('404.html') || res;
    if (res.status >= 500) return (await caches.match(req, { ignoreSearch: true })) || errorPage('500.html') || res;
    return res;
  }
  // the release switch (app/config.js) and the Firebase settings it reads: network first, so taking an app off the list (roll back) applies
  // at the next online open; the last copy is kept for offline use
  if (FRESH.some((p) => u.pathname.endsWith(p))) {
    // past the browser's HTTP cache too (GitHub Pages sends max-age=600): an unlisted app is unlisted at the next online open (review L5)
    const fresh = typeof Request === 'function' ? new Request(u.href, { cache: 'no-cache', credentials: 'same-origin' }) : req;
    try { const res = await fetchFn(fresh); if (res.ok) (await caches.open(LAZY_CACHE)).put(req, res.clone()); return res; }
    catch { return (await caches.match(req, { ignoreSearch: true })) || Response.error(); }
  }
  const hit = await caches.match(req); if (hit) return hit;
  const res = await fetchFn(req); if (res.ok && res.type !== 'opaque') (await caches.open(LAZY_CACHE)).put(req, res.clone());
  return res;
}
// the page lists what it loaded before this worker controlled it; keep what is not cached yet (same origin only)
async function keepUrls(caches, fetchFn, urls) {
  const c = await caches.open(LAZY_CACHE), origin = new URL(ROOT).origin;
  for (const u of urls) { try { if (new URL(u).origin !== origin || await caches.match(u)) continue; const res = await fetchFn(u); if (res.ok) await c.put(u, res); } catch { /* offline or gone: skipped */ } }
}
async function activate(caches) { for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== SHELL_CACHE && k !== LAZY_CACHE) await caches.delete(k); }

// ---- alerts ----------------------------------------------------------------------------------------------------
// What arrives is the notify engine's message (title, body, link = '#<route>', tag) as functions/push sends it: flat from our own web push (with `route`,
// `rid`), or under `notification` / `data` from FCM. A push must always show something, so an unreadable one shows the plain name.
function notice(json) {
  const j = json && typeof json === 'object' ? json : {}, d = { ...j, ...j.notification, ...j.data };
  const link = d.link || d.route || (j.fcmOptions && j.fcmOptions.link) || '', tag = d.tag || d.sourceId || d.rid;
  const icon = url('design/brand/wrenna/pwa/icon-192.png');
  return { title: String(d.title || 'Wrenna'), options: { body: String(d.body || ''), icon, badge: icon, ...(tag ? { tag: String(tag), renotify: true } : {}), data: { url: routeUrl(link) } } };
}
// '#todo', 'budget', 'grocery-list' -> the page of the door that owns the route. Anything else (another site, a made-up shape) opens Today.
function routeUrl(link) {
  const r = String(link || '').replace(/^#/, ''), name = /^[a-z]+(-[a-z0-9]+)*$/.test(r) ? r : 'today', page = 'app/' + name.split('-')[0] + '/index.html';
  return url(ENTRIES.includes(page) ? page : 'app/index.html') + '#' + name;
}
// an open window of the same page is brought forward and sent to the route; else a new one opens
async function openRoute(clients, to) {
  const page = (u) => u.split(/[?#]/)[0].replace(/index\.html$/, '');
  for (const c of await clients.matchAll({ type: 'window', includeUncontrolled: true })) {
    if (page(c.url) !== page(to)) continue;
    try { const moved = await c.navigate(to); return await (moved || c).focus(); } catch { /* not controlled by this worker: open one instead */ }
  }
  return clients.openWindow(to);
}

self.__sw = { notice, routeUrl, openRoute, keepUrls, FRESH, VERSION, SHELL_CACHE, LAZY_CACHE, ENTRIES, staticImports, cssLinks, precache, handle, activate };      // for the tests (app/sw.test.js)
if (typeof self.addEventListener === 'function' && typeof self.skipWaiting === 'function') {
  self.addEventListener('install', (e) => e.waitUntil(precache(caches, (u, o) => fetch(u, o))));      // no skipWaiting here: the page decides when to update
  self.addEventListener('activate', (e) => e.waitUntil(activate(caches).then(() => self.clients.claim())));
  self.addEventListener('fetch', (e) => { const shared = (self.ntShare && self.ntShare(e.request)) || self.hhShare && self.hhShare(e.request); e.respondWith(shared || handle(e.request, caches, (r) => fetch(r))); });
  self.addEventListener('push', (e) => { let json = null; try { json = e.data && e.data.json(); } catch { /* not ours to read */ } const n = notice(json); e.waitUntil(self.registration.showNotification(n.title, n.options)); });
  self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(openRoute(self.clients, (e.notification.data && e.notification.data.url) || routeUrl('today'))); });
  self.addEventListener('message', (e) => { if (e.data && e.data.type === 'CACHE_URLS' && Array.isArray(e.data.urls)) e.waitUntil(keepUrls(caches, (u) => fetch(u), e.data.urls.slice(0, 400))); if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); if (e.data && e.data.type === 'VERSION') e.source && e.source.postMessage({ type: 'VERSION', version: VERSION }); });
}
