/* The snapshot reader: a classic script in every door page, right after <div id="app-root">. It runs before any module loads.
   It opens the device store (IndexedDB 'home-hub-device', store 'kv', values are JSON text: core/kv/idb-kv.js), reads the last first screen of this door,
   this size class and this look (core/kv/snapshot.js writes it) and, if it was made by this build, puts it in #app-root, inert until the shell has booted.
   Nothing here can fail the page: any problem leaves #app-root empty and the shell draws as usual. the quoted version marker is replaced by tools/release/build.js. */
(function () {
  try {
    var de = document.documentElement, root = document.getElementById('app-root'), v = '__SNAP_V__', w = window.innerWidth; window.__snapV = v;
    if (typeof setTimeout === 'function' && document.body) { setTimeout(function () { var c = document.createElement('canvas').getContext('2d'); if (c) { c.font = getComputedStyle(document.body).font; c.measureText('a'); } }, 0); setTimeout(function () { void document.body.offsetHeight; }, 0); }
    var cls = w >= 1440 ? 'large' : w >= 1024 ? 'expanded' : w >= 600 ? 'medium' : 'compact';
    var key = 'snap.' + (de.getAttribute('data-door') || 'today') + '.' + cls + '.' + (de.getAttribute('data-look') || 'precision');
    var open = indexedDB.open('home-hub-device', 1);
    open.onupgradeneeded = function () { open.transaction.abort(); };               // first visit: no store, nothing to show (and nothing created here)
    open.onsuccess = function () {
      try {
        var db = open.result; if (!db.objectStoreNames.contains('kv')) return db.close();
        var g = db.transaction('kv', 'readonly').objectStore('kv').get(key);
        g.onsuccess = function () {
          try {
            var o = g.result ? JSON.parse(g.result) : null; db.close();
            var own = null, mode = null; try { own = localStorage.getItem('hub.owner'); mode = localStorage.getItem('hub.auth'); } catch (e) {}
            if (!o || o.v !== v || (o.u || null) !== (own || null) || !o.html || !root || root.firstChild || window.__today) return;       // another account's screen is never shown
            var paint = function () { if (root.firstChild || window.__today) return; root.innerHTML = o.html; root.setAttribute('data-snapshot', '1'); window.__snap = Math.round(performance.now()); };
            if (mode !== 'firebase') return paint();
            // Signed-in pages (review M4): `hub.owner` can outlive the session (expired, signed out on another device). Paint only while Firebase still keeps
            // a saved sign-in for that same account on this device (its own store, firebaseLocalStorageDb); no saved sign-in, or another one, paints nothing.
            // Only THIS app's saved sign-in counts (key ends in ':' + HUB_APP_NAME from app/config.js), not the old Hub's [DEFAULT] one (same uid; review L4).
            var fo = indexedDB.open('firebaseLocalStorageDb');
            fo.onupgradeneeded = function () { fo.transaction.abort(); };
            fo.onsuccess = function () {
              try {
                var fdb = fo.result; if (!fdb.objectStoreNames.contains('firebaseLocalStorage')) return fdb.close();
                var all = fdb.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage').getAll();
                all.onsuccess = function () {
                  try { fdb.close(); var app = window.HUB_APP_NAME || '[DEFAULT]', hit = (all.result || []).some(function (r) { var k = r && r.fbase_key || ''; return /^firebase:authUser:/.test(k) && k.slice(-(app.length + 1)) === ':' + app && r.value && r.value.uid === own; }); if (hit && own) paint(); } catch (e) {}
                };
              } catch (e) {}
            };
          } catch (e) {}
        };
      } catch (e) {}
    };
  } catch (e) {}
})();
