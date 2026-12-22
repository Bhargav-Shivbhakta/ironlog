/* A released app REPLACES the old one in the current Home Hub (CEO decision 2026-12-21, docs/RELEASE.md). Loaded right after app/config.js
   (window.HUB_RELEASE) by the Hub (index.html) and at the very top of every old app page. For an app in RELEASED:
   - an old app page (apps/budget.html, gym/index.html, …), however it was reached (deep link, home-screen icon, "Open in new tab", the Hub's
     app viewer), goes straight to the new app's door before anything of the old page runs; inside the Hub's viewer it moves the whole Hub tab;
   - in the Hub, every way it opens that app (tiles, Apps list, phone home, widget taps: all go through openAppFrame or a link) opens the door.
   Apps that are not released are untouched: their old page opens exactly as before. Roll back = take the id out of RELEASED.
   Emergency only: `?old=1` on an old page opens the old page anyway. */
(function (w, d) {
  'use strict';
  var PAGES = {                                     // old page (from the site root) -> [door id, route in that door]
    'apps/todo.html': ['todo'], 'apps/diet.html': ['diet'], 'apps/schedule.html': ['schedule'], 'apps/grocery.html': ['grocery'],
    'apps/chores.html': ['chores'], 'apps/skin.html': ['skin'], 'apps/budget.html': ['budget'],
    'apps/pledge.html': ['pledge'], 'gym/index.html': ['training'], 'gym/': ['training'],
    'apps/calendar.html': ['today', 'calendar'], 'apps/clock.html': ['clock'],
  };
  // Training's Classic look (CEO: dropped) is not a page of its own: it is a choice saved on the device that gym/gym-v2.js reads on
  // gym/index.html. This script runs before that one, so the two gym entries above send Classic users to the new Training too.
  var DOOR = { today: 'app/', training: 'app/training/', diet: 'app/diet/', todo: 'app/todo/', schedule: 'app/schedule/', grocery: 'app/grocery/',
    budget: 'app/budget/', skin: 'app/skin/', chores: 'app/chores/', pledge: 'app/pledge/',
    water: 'app/water/', clock: 'app/clock/' };
  var me = d.currentScript && d.currentScript.src, root = new URL('../', me || w.location.href);      // this file is app/old-routing.js
  function pageOf(href) {
    var u; try { u = new URL(href, w.location.href); } catch (e) { return null; }
    if (u.origin !== root.origin || u.pathname.indexOf(root.pathname) !== 0) return null;
    var rel = u.pathname.slice(root.pathname.length); if (rel === 'gym') rel = 'gym/';
    return Object.prototype.hasOwnProperty.call(PAGES, rel) ? rel : null;
  }
  // the door URL for an old page link, or null (not an app page, not released, or ?old=1)
  function target(href) {
    var rel = pageOf(href), R = w.HUB_RELEASE; if (!rel || !R || typeof R.has !== 'function') return null;
    var t = PAGES[rel]; if (!R.has(t[0])) return null;
    if (/[?&]old=1(&|$)/.test(new URL(href, w.location.href).search)) return null;
    return new URL(DOOR[t[0]], root).href + (t[1] ? '#/' + t[1] : '');
  }
  w.HUB_ROUTING = { target: target, pageOf: pageOf, PAGES: PAGES };

  // 1. an old app page: leave before the old page loads anything (no sign-in, no reads, no writes)
  if (pageOf(w.location.href)) {
    var t = target(w.location.href); if (!t) return;
    d.documentElement.style.visibility = 'hidden';
    try { if (w.top !== w && w.top.location.origin === w.location.origin) { w.top.location.assign(t); } else { w.location.replace(t); } } catch (e) { w.location.replace(t); }
    // the rest of the old page becomes inert text, so none of its scripts run while the browser leaves (window.stop() would cancel the move)
    try { if (d.readyState === 'loading' && typeof d.write === 'function') d.write('<plaintext style="display:none">'); } catch (e) { /* not while parsing: the page is hidden and replaced in a moment */ }
    return;
  }
  // 2. the Hub: a released app's OWN widgets are hidden (CEO 2026-12-21) on the Today page, the laptop widgets and the phone home screen.
  //    Hidden in place (visibility), so every other widget and control stays exactly where it was; unreleased apps' widgets are untouched.
  var WIDGETS = {      // door -> [Hub widget types (data-widget-type), phone widget keys (data-wk)]
    budget: [['budget'], ['budget']], chores: [['chores'], ['chores']], diet: [['diet', 'cook'], ['diet', 'recipes']], grocery: [['grocery'], ['grocery']],
    pledge: [['pledge'], ['pledge']], schedule: [['schedule'], ['schedule', 'next']], skin: [['skin'], ['skin']], todo: [['todo'], ['tasks']],
    training: [['training'], ['gym']], today: [['agenda'], ['agenda']], water: [['water'], ['water']], clock: [[], ['clock']],
  };
  var R0 = w.HUB_RELEASE, sel = [];
  if (R0 && typeof R0.has === 'function') for (var id in WIDGETS) if (R0.has(id)) {
    WIDGETS[id][0].forEach(function (t) { sel.push('.widget-card[data-widget-type="' + t + '"]'); });
    WIDGETS[id][1].forEach(function (k) { sel.push('.w[data-wk="' + k + '"]', ':has(> .w[data-wk="' + k + '"]) > *'); });
  }
  if (sel.length) { var css = d.createElement('style'); css.id = 'released-widgets-hidden'; css.textContent = sel.join(',') + '{visibility:hidden!important;pointer-events:none!important}'; (d.head || d.documentElement).appendChild(css); }
  w.HUB_ROUTING.WIDGETS = WIDGETS;

  // 3. the Hub: its one app opener and any plain link to an old page
  function wrap() {
    var f = w.openAppFrame; if (typeof f !== 'function' || f.__routed) return;
    var routed = function (url) { var t = target(url); if (t) { w.location.assign(t); return; } return f.apply(this, arguments); };
    routed.__routed = true; w.openAppFrame = routed;
  }
  wrap(); d.addEventListener('DOMContentLoaded', wrap); w.addEventListener('load', wrap);
  d.addEventListener('click', function (e) {
    if (e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;      // new tab / window: the browser opens the old page, which forwards to the door itself
    var a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var t = target(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); e.stopPropagation(); w.location.assign(t);
  }, true);
})(window, document);
