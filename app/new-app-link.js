/* "Try the new <App>" entries in the OLD Home Hub (docs/RELEASE.md). Shown only while someone is signed in and has picked their
   profile, and only for the apps listed as released in app/config.js (window.HUB_RELEASE). With no app released this draws nothing.
   It only ADDS a small row at the top of the Today page: no old control is moved, hidden or changed (CLAUDE.md "never lose a feature").
   Each entry wears its app's colour (design/tokens.json ink, text-safe) and opens the new app's own page in the same tab. */
(function () {
  'use strict';
  var APPS = {
    today: ['Today', 'app/', '#1C65E0', '#5CB8FF'], training: ['Training', 'app/training/', '#397E00', '#B6F23E'], diet: ['Diet', 'app/diet/', '#B94E00', '#FFA056'],
    todo: ['To-Do', 'app/todo/', '#D41329', '#FF7A7E'], schedule: ['Schedule', 'app/schedule/', '#564ADE', '#A7AAFF'], grocery: ['Grocery', 'app/grocery/', '#00812F', '#4AD968'],
    budget: ['Budget', 'app/budget/', '#976400', '#FEDF43'], skin: ['Skin', 'app/skin/', '#CC1278', '#FF8CC6'], chores: ['Chores', 'app/chores/', '#AC2EBE', '#EA8DFF'],
    pledge: ['Pledge', 'app/pledge/', '#007D6E', '#54DFCB'],
  };
  var ID = 'new-app-links';
  function released() { var r = window.HUB_RELEASE; return r && r.released ? Array.prototype.filter.call(r.released, function (a) { return APPS[a]; }) : []; }
  function signedIn() {
    try { var u = window.firebase && firebase.apps && firebase.apps.length && firebase.auth().currentUser; return !!u && !!localStorage.getItem('hub-active-profile'); } catch (e) { return false; }
  }
  function style() {
    if (document.getElementById(ID + '-css')) return;
    var s = document.createElement('style'); s.id = ID + '-css';
    s.textContent = '#' + ID + '{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}' +
      '#' + ID + ' a{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:22px;border:1px solid var(--line,#e3e3dc);' +
      'background:var(--surface,#fff);color:var(--text,#20211e);font:600 15px/1.2 Inter,system-ui,sans-serif;text-decoration:none}' +
      '#' + ID + ' a:focus-visible{outline:3px solid var(--na);outline-offset:2px}#' + ID + ' a:hover{border-color:var(--na)}' +
      '#' + ID + ' svg{flex:none;width:18px;height:18px;color:var(--na)}' ;
    document.head.appendChild(s);
  }
  var SVG = 'http://www.w3.org/2000/svg', SPARKLE = ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 'M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z'];
  function icon() {      // a real icon (sparkles), drawn as SVG nodes
    var svg = document.createElementNS(SVG, 'svg');
    [['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']].forEach(function (k) { svg.setAttribute(k[0], k[1]); });
    SPARKLE.forEach(function (d) { var p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
    return svg;
  }
  function render() {
    var old = document.getElementById(ID), list = released(), page = document.getElementById('page-today');
    if (!list.length || !signedIn() || !page) { if (old) old.remove(); return; }
    style();
    var nav = old || document.createElement('nav'); nav.id = ID; nav.setAttribute('aria-label', 'New apps to try');
    nav.textContent = '';
    list.forEach(function (id) {
      var x = APPS[id], a = document.createElement('a'), t = document.createElement('span');
      a.href = x[1]; a.setAttribute('data-new-app', id); a.style.setProperty('--na', x[2]); a.style.setProperty('--na-dark', x[3]);
      a.appendChild(icon()); t.textContent = 'Try the new ' + x[0]; a.appendChild(t); nav.appendChild(a);
    });
    if (!old) page.insertBefore(nav, page.firstChild);
    // the icon takes the app's text-safe colour for the surface it actually sits on (the laptop look and the dark themes are dark)
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) { if (dark(a)) a.style.setProperty('--na', a.style.getPropertyValue('--na-dark')); });
  }
  function dark(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var c = getComputedStyle(e).backgroundColor, m = c && c.match(/[\d.]+/g);
      if (m && m.length >= 3 && (m.length < 4 || +m[3] > 0.5)) return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) < 128;
    }
    return document.documentElement.getAttribute('data-theme') === 'dark' || document.documentElement.getAttribute('data-theme') === 'midnight';
  }
  function start() {
    render();
    try { if (window.firebase && firebase.apps && firebase.apps.length) firebase.auth().onAuthStateChanged(function () { setTimeout(render, 0); }); } catch (e) {}
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-profile-choice],#signout')) setTimeout(render, 50); }, true);
    window.addEventListener('storage', render); document.addEventListener('visibilitychange', function () { if (!document.hidden) render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.__newAppLinks = { render: render, APPS: APPS };
})();
