/* The one head snippet of every door page (a classic script, inlined by tools/release/build.js): puts the saved look on the
   page before the first paint (no flash) and keeps the browser's install offer for Settings > Install app. The keys are
   written by features/today/settings-prefs.js. */
(function () {
  try {      // warm-intl.js: started with the page, so its answer is in before the app's modules are
    var at = new URL('warm-intl.js', (document.currentScript && document.currentScript.src) || location.href);
    window.__warm = new Promise(function (ok) { try { var w = new Worker(at); w.onmessage = w.onerror = function () { w.terminate(); ok(); }; } catch (e) { ok(); } });      // a refused worker never stops the boot
  } catch (e) {}
  try {
    var de = document.documentElement, get = function (k) { return localStorage.getItem('hub.' + k); };
    var t = get('theme'), l = get('look');
    if (t === 'light' || t === 'dark' || t === 'auto') de.setAttribute('data-theme', t);
    if (l === 'precision' || l === 'almanac' || l === 'daylight') de.setAttribute('data-look', l);
    if (get('textSize') === 'large') de.setAttribute('data-text-size', 'large');
    if (get('contrast') === 'more') de.setAttribute('data-contrast', 'more');
    if (get('transparency') === 'reduce') de.setAttribute('data-transparency', 'reduce');
    if (get('side') === 'rail' || innerWidth < 1024) de.setAttribute('data-side', 'rail');        // the icon rail (features/shell.js; the default below 1024 px), without a jump
    var css = get('css');
    if (css) { var s = document.createElement('style'); s.id = 'hub-look'; s.textContent = css.replace('__HUB_PHOTO__', function () { return get('photo') || ''; }); document.head.appendChild(s); }
    var dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches), m = document.querySelector('meta[name="theme-color"]');
    if (m && dark) m.setAttribute('content', '#000000');
    var cs = document.querySelector('meta[name="color-scheme"]');   // form controls and scrollbars follow the chosen look, not only the system's
    if (cs) cs.setAttribute('content', dark ? 'dark' : 'only light');   // 'only light' also opts out of the browser's forced dark mode
  } catch (e) {}
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__installEvent = e; });
})();
