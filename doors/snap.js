/* The snapshot reader: a classic script in every door page, right after <div id="app-root">. It runs before any module loads.
   It opens the device store (IndexedDB 'home-hub-device', store 'kv', values are JSON text: core/kv/idb-kv.js), reads the last first screen of this door,
   this size class and this look (core/kv/snapshot.js writes it) and, if it was made by this build, puts it in #app-root, inert until the shell has booted.
   Nothing here can fail the page: any problem leaves #app-root empty and the shell draws as usual. the quoted version marker is replaced by tools/release/build.js. */
/* Font warm-up (LAUNCH A10, 2026-12-24). The first layout that uses a text size asks the system for that font size (Linux: a call to the browser per
   size, 1-4 ms each at 4x CPU; ~8-11 sizes in the shell's first frame were half of its 50-65 ms task). Here, in small idle tasks (two sizes each: four were a 50 ms task at 6x CPU) before the shell or the
   snapshot is drawn, the sizes the screens use are laid out once in a hidden box, with the page's own font list less the web font (no font download
   is started early). Nothing is shown; the box is removed at once. The snapshot below waits for it (window.__fontWarm). */
(function () {
  var done = function () { window.__fontWarm = 1; var q = window.__fontWarmQ || []; window.__fontWarmQ = null; for (var k = 0; k < q.length; k++) try { q[k](); } catch (e) {} };
  try {
    var S = [[13, 400], [13, 600], [14, 400], [14, 600], [15, 400], [15, 600], [22, 600], [17, 400], [17, 600], [12, 400], [13.95, 400], [16, 400], [16, 700], [22, 700], [28, 700], [34, 700]], i = 0, fam = null;
    var step = function () {
      try {
        if (fam === null) fam = (getComputedStyle(document.documentElement).fontFamily || '').split(',').filter(function (f) { return !/^\s*["']?Inter( Display)?["']?\s*$/i.test(f); }).join(',');
        var box = document.createElement('div'); box.setAttribute('aria-hidden', 'true');
        box.style.cssText = 'position:absolute;top:0;left:-9999px;width:1px;height:1px;overflow:hidden;visibility:hidden;contain:strict;pointer-events:none;font-family:' + fam;
        for (var j = i; j < Math.min(i + 2, S.length); j++) { var s = document.createElement('span'); s.style.cssText = 'font-size:' + S[j][0] + 'px;font-weight:' + S[j][1]; s.textContent = 'Ag9'; box.appendChild(s); }
        document.body.appendChild(box); void box.offsetWidth; box.parentNode.removeChild(box);
      } catch (e) { i = S.length; }
      i += 2; if (i < S.length) setTimeout(step, 0); else done();
    };
    setTimeout(step, 0);
  } catch (e) { done(); }
})();
(function () {
  /* The snapshot is painted in steps, one frame each (LAUNCH A10): the shell's frame, then (laptop) the sidebar's rows, then its app groups, then the main area. All in one
     frame was one 55-80 ms task on a laptop door. window.__snapFinish() puts back at once whatever is still waiting (features/app.js calls it before it
     replaces the snapshot, so the kept widgets are all there). */
  function stage(root, w) {
    try {
      var parts = [], take = function (host, list) { if (!host || !list.length) return; var f = document.createDocumentFragment(); for (var i = 0; i < list.length; i++) f.appendChild(list[i]); parts.push([host, f]); };
      var side = w >= 701 ? root.querySelector('.hn-side') : null, box = side ? side.querySelector('.hn-scroll') : null, main = root.querySelector('#main'), g = [];
      if (box) for (var c = box.firstElementChild; c; c = c.nextElementSibling) if (/(^| )hn-grp( |$)/.test(c.className)) g.push(c);
      var grp = g.length ? [box, g] : null; if (grp) { var gf = document.createDocumentFragment(); for (var i = 0; i < g.length; i++) gf.appendChild(g[i]); grp = [box, gf]; }
      take(side, side ? Array.prototype.slice.call(side.childNodes) : []); if (grp) parts.push(grp); take(main, main ? Array.prototype.slice.call(main.childNodes) : []);
      if (!parts.length) return;
      var put = function () { var p = parts.shift(); if (p) p[0].appendChild(p[1]); }, next = function () { requestAnimationFrame(function () { setTimeout(function () { if (!parts.length) return; put(); if (parts.length) next(); else window.__snapFinish = null; }, 0); }); };
      window.__snapFinish = function () { while (parts.length) put(); window.__snapFinish = null; };
      next();
    } catch (e) { if (window.__snapFinish) window.__snapFinish(); }
  }
  try {
    var de = document.documentElement, root = document.getElementById('app-root'), v = '__SNAP_V__', w = window.innerWidth; window.__snapV = v;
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
            var paint = function () { if (!window.__fontWarm) { (window.__fontWarmQ = window.__fontWarmQ || []).push(paint); return; } if (root.firstChild || window.__today) return; root.innerHTML = o.html; root.setAttribute('data-snapshot', '1'); window.__snap = Math.round(performance.now()); stage(root, w); };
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
