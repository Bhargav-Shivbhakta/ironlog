const CACHE_NAME = 'fit-hub-v125';
// Every page + shared asset the Hub actually needs to work offline on a
// completely fresh install — not just the Hub shell itself. Before this,
// only 7 files were pre-cached at install; everything else (every app
// page, the banner/theme assets, the tile icons) only became available
// offline *after* you'd opened it at least once while online, since the
// fetch handler below only caches things as they're actually requested.
// That's fine for a device that's been used for a while, but means a
// fresh install (or a cleared cache) wouldn't open Gym/Diet/To-Do/etc. at
// all with no connection until each had been visited once. Listing them
// here means they're all ready offline from the very first install.
const ASSETS = [
  './', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png',
  './assets/app.css', './assets/laptop-look.css', './assets/laptop-look.js', './assets/budget-widget.js', './assets/grocery-widget.js', './assets/pledge-widget.js', './assets/widget-settings-extra.js', './assets/laptop-widgets.js', './assets/app.js', './assets/banners.css', './assets/banners.js', './assets/theme.js', './assets/schedcats.js', './assets/voice.js', './assets/motion.css', './assets/motion.js', './assets/waterpantry.js', './assets/fscache.js', './assets/bhargav-plan.js', './assets/plan-engine.js', './assets/plan-loader.js', './assets/personal-loader.js', './assets/owner-personal.js', './assets/day-blocks.js', './assets/skin-plan.js', './assets/diet-core.js', './assets/skin-core.js', './assets/notes-core.js', './assets/todo-core.js', './assets/todo-widget.js', './assets/calendar-core.js', './assets/calendar-widget.js', './assets/firebase-config.js', './assets/ticklog.js', './assets/phone-home.js', './assets/phone-home.css',
  './apps/todo.html', './apps/diet.html', './apps/schedule.html', './apps/grocery.html',
  './apps/chores.html', './apps/skin.html', './apps/calendar.html', './apps/clock.html',
  './apps/budget.html', './apps/pledge.html', './apps/checklist.html',
  './apps/diet-v2.css','./apps/diet-v2.js','./apps/todo-v2.css','./apps/todo-v2.js','./apps/schedule-v2.css','./apps/calendar-v2.css','./apps/skin-v2.css','./apps/chores-v2.css','./apps/grocery-v2.css','./apps/budget-v2.css','./apps/pledge-v2.css','./apps/clock-v2.css','./apps/clock-v2.js','./apps/checklist-v2.css',
  './gym/index.html','./gym/gym-v2.css','./gym/gym-v2.js','./gym/gym.webmanifest',
  './apps/diet.webmanifest','./apps/icons/diet-180.png','./apps/icons/diet-192.png','./apps/icons/gym-180.png','./apps/icons/gym-192.png',
  './tile-icons/gym.png', './tile-icons/diet.png', './tile-icons/todo.png', './tile-icons/schedule.png',
  './tile-icons/grocery.png', './tile-icons/chores.png', './tile-icons/skin.png', './tile-icons/calendar.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // One failed fetch used to sink the entire precache via cache.addAll
      // (it's all-or-nothing) — a single renamed/missing file in the list
      // above would then silently mean NONE of the rest got pre-cached
      // either, with zero visible error. allSettled + per-file add means
      // one bad entry only loses that one file, not the whole warm-up.
      Promise.allSettled(ASSETS.map((url) => cache.add(url)))
    ).catch(()=>{})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // Only handle same-origin requests. Cross-origin requests (CDN scripts
  // for the world map, Firebase, fonts, etc.) are left to the browser
  // untouched — intercepting and caching those "opaque" cross-origin
  // responses is fragile and was very likely why the world map's CDN
  // scripts were silently failing to load.
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for our own pages/scripts, with the cache only as an
  // offline fallback. The previous cache-first strategy ("return cached
  // if we have it, refresh the cache in the background for next time")
  // meant a fresh deploy was invisible until a *second* reload — the
  // first reload would still serve the old cached HTML/JS while quietly
  // updating the cache behind the scenes. Network-first means today's
  // file is what you see today.
  event.respondWith(
    fetch(event.request, {cache:'no-cache'})
      .then((networkResponse) => {
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone)).catch(()=>{});
        return networkResponse;
      })
      .catch(() => caches.match(event.request, {ignoreSearch:true}))
  );
});
