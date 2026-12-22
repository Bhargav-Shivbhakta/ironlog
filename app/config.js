/* Release switch for the new app (docs/RELEASE.md). A classic script, loaded by every door page BEFORE doors/boot.js, and by the
   old Hub and every old app page for app/old-routing.js (a released app replaces the old one). Same origin only (CSP script-src 'self').

   RELEASED: the door ids that run on the real Firebase project for the signed-in owners. Every other door stays the dev demo
   (memory store, made-up people), so nothing unreleased can touch real data. Door ids: doors/doors.config.js
   (today, training, diet, todo, schedule, grocery, budget, skin, chores, pledge, water, clock; Calendar is a route of `today`).
   Release = add the id here (and bump the ?v= in index.html and CACHE_NAME in /sw.js). Roll back = take it out again; the old app
   and its data are never touched by either step.

   The Firebase web config is NOT repeated here: it is read from assets/firebase-config.js (the one public copy, rule K-2), so a
   change of project is still one file. `?backend=dev` on any door forces the demo. */
(function (w, d) {
  'use strict';
  var RELEASED = [];
  var REGION = 'us-central1';                   // Cloud Functions region (Firestore nam5; DECISIONS 2026-12-18)
  var PROJECT = 'iron-log-bfc55';               // the config file must name this project, or the door refuses to start
  var APP_NAME = 'home-hub';                     // own Firebase app name = own saved sign-in, apart from the old Hub's (same site, shared old login)
  var APP_CHECK_SITE_KEY = '';                  // reCAPTCHA Enterprise site key (public). Empty = no App Check: Firestore works, callable functions refuse (appcheck.required)

  var DOORS = ['today', 'training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'water', 'clock'];
  var released = RELEASED.filter(function (id) { return DOORS.indexOf(id) > -1; });
  w.HUB_RELEASE = Object.freeze({ released: Object.freeze(released.slice()), has: function (id) { return released.indexOf(id) > -1; } });

  w.HUB_APP_CHECK = APP_CHECK_SITE_KEY;                                  // the grocery helper page (no door) needs the site key too
  var door = d.documentElement.getAttribute('data-door');
  if (!door) return;                                                    // the old Hub: only the list above
  var forcedDev = /[?&]backend=dev\b/.test(w.location.search);
  if (released.indexOf(door) < 0 || forcedDev) { w.HUB_CONFIG = { mode: 'dev' }; return; }

  // "<field>: "<value>"" from the IRONLOG_FIREBASE object in assets/firebase-config.js; nothing in that file is run here
  function parse(text) {
    var body = /IRONLOG_FIREBASE\s*=\s*\{([\s\S]*?)\}/.exec(String(text || ''));
    if (!body) throw new Error('Firebase settings not found');
    var out = {};
    ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'].forEach(function (k) {
      var m = new RegExp('\\b' + k + '\\s*:\\s*"([^"\\\\]{1,200})"').exec(body[1]); if (m) out[k] = m[1];
    });
    if (out.projectId !== PROJECT || !out.apiKey || !out.appId || !out.authDomain) throw new Error('Firebase settings are not for ' + PROJECT);
    return out;
  }
  w.HUB_APP_NAME = APP_NAME;                                            // doors/snap.js: paint a kept screen only while THIS app's sign-in is saved
  var me = d.currentScript && d.currentScript.src;
  var url = new URL('../assets/firebase-config.js', me || w.location.href).href;
  w.HUB_CONFIG_READY = w.fetch(url, { cache: 'no-cache', credentials: 'same-origin' })
    .then(function (r) { if (!r.ok) throw new Error('Firebase settings missing (' + r.status + ')'); return r.text(); })
    .then(function (text) {
      var cfg = { mode: 'firebase', firebase: parse(text), region: REGION, appName: APP_NAME };
      if (APP_CHECK_SITE_KEY) cfg.appCheck = { siteKey: APP_CHECK_SITE_KEY };
      w.HUB_CONFIG = cfg; return cfg;
    });
  w.HUB_CONFIG = { mode: 'firebase', pending: true, region: REGION };   // a released door never falls back to the demo: it waits for the settings or shows the error
})(window, document);
