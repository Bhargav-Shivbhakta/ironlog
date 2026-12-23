// The public site's service worker (launch ops 2026-12-23; tools/release/error-pages.js). It does ONE thing: a page of the site that cannot be
// fetched gets a real page instead of the browser's error. Navigations only, network first, nothing else is touched:
//   no network            -> offline.html (kept at install)
//   a 5xx from the server -> 500.html (kept at install)
// The app (/app/, its own worker app/sw.js) and the admin site (/admin/) are left alone, and so is every request that is not a navigation:
// the landing's files, its counters and the waitlist always go to the network as before. Registered by site/landing/landing.js.
const VERSION = 's1';
const CACHE = 'wrenna-site-' + VERSION;
const PAGES = ['offline.html', '500.html'];
const here = (p) => new URL(p, self.registration ? self.registration.scope : self.location.href).href;

// the handlers (a worker only; the test runs this file in a vm and reads self.__siteSw)
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PAGES.map(here))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('wrenna-site-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

// pure, for the test: should this request be answered here?
function ours(req, scope) {
  if (req.mode !== 'navigate' || req.method !== 'GET') return false;
  const u = new URL(req.url), s = new URL(scope);
  if (u.origin !== s.origin || !u.pathname.startsWith(s.pathname)) return false;
  const rest = u.pathname.slice(s.pathname.length);
  return !/^(app|admin)(\/|$)/.test(rest);
}
async function answer(req, fetchFn, match) {
  try {
    const res = await fetchFn(req);
    if (res.status >= 500) return (await match(here('500.html'))) || res;
    return res;
  } catch {
    return (await match(here('offline.html'))) || Response.error();
  }
}
self.addEventListener('fetch', (e) => {
  if (!ours(e.request, self.registration.scope)) return;          // not answered: the browser fetches it as if there were no worker
  e.respondWith(answer(e.request, (r) => fetch(r), (u) => caches.match(u, { cacheName: CACHE })));
});
self.__siteSw = { ours, answer, PAGES };      // for the test (tools/release/error-pages.test.js)
