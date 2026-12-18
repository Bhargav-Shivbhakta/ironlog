// The page script, moved out of the HTML so the CSP allows scripts from this site only (review L4).
(function () {
  'use strict';
  // Frame-buster (review L4): a meta tag cannot set frame-ancestors, so a page shown inside another site's frame hides itself and stops.
  if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = window.self.location.href; } catch (e) {} return; }
  var app = document.getElementById('app');
  var base = (document.querySelector('meta[name="hub-functions"]') || {}).content || '';
  var token = (location.hash || '').replace(/^#/, '');

  var WORDS = {
    'helper.stopped': 'This link was stopped by the household. Ask them for a new one.',
    'helper.ended': 'This link has run out. Ask the household for a new one.',
    'not.found': 'This link does not work. Check that you copied all of it.',
    'rate.limited': 'Too many tries. Wait a minute and try again.',
    'helper.off': 'This page is switched off for now.',
    'feature.off': 'This page is switched off for now.',
    'input.invalid': 'That did not work. Reload the page and try again.'
  };
  function say(text, cls) { app.textContent = ''; var p = document.createElement('p'); p.className = cls || 'msg'; p.textContent = text; app.appendChild(p); }
  function post(name, body) {
    return fetch(base.replace(/\/+$/, '') + '/' + name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.code || 'server.error'); e.code = j.code || 'server.error'; throw e; } return j; }); });
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function when(ms) { try { return new Date(ms).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return ''; } }

  if (!token) { say(WORDS['not.found']); return; }

  function render(d) {
    app.textContent = '';
    app.appendChild(el('h1', '', 'Chores for ' + (d.label || 'you')));
    app.appendChild(el('p', 'sub', 'This link works until ' + when(d.expiresAt) + '. Tap Done when a chore is finished. The household checks it.'));
    var ticked = {}; (d.ticked || []).forEach(function (id) { ticked[id] = true; });
    if (!d.chores || !d.chores.length) { app.appendChild(el('p', 'msg', 'There is nothing on your list right now.')); return; }
    d.chores.forEach(function (c) {
      var card = el('section', 'chore'); card.appendChild(el('h2', '', c.name));
      var bits = []; if (c.room) bits.push(c.room); if (c.minutes) bits.push(c.minutes + ' min'); if (bits.length) card.appendChild(el('p', 'meta', bits.join(' · ')));
      if (c.supplies) card.appendChild(el('p', 'meta', 'Bring: ' + c.supplies));
      if (c.steps && c.steps.length) { var ol = el('ol'); c.steps.forEach(function (s) { ol.appendChild(el('li', '', s)); }); card.appendChild(ol); }
      var slot = el('div'); card.appendChild(slot); app.appendChild(card);
      function showDone() { slot.textContent = ''; slot.appendChild(el('p', 'done', 'Done. Waiting for the household to check it.')); }
      if (ticked[c.id]) { showDone(); return; }
      var b = el('button', 'btn btn--primary', 'Done'); b.type = 'button'; b.setAttribute('aria-label', 'Done: ' + c.name); slot.appendChild(b);
      var err = el('p', 'err'); err.hidden = true; slot.appendChild(err);
      b.addEventListener('click', function () {
        b.disabled = true; err.hidden = true;
        post('choreHelperTick', { token: token, choreId: c.id }).then(showDone).catch(function (e) { b.disabled = false; err.hidden = false; err.textContent = WORDS[e.code] || 'Could not send that. Check your connection and try again.'; });
      });
    });
    app.appendChild(el('p', 'note', 'You can only see this list and mark chores done. You cannot change or remove anything.'));
  }
  post('choreHelperPage', { token: token }).then(render).catch(function (e) { say(WORDS[e.code] || 'Could not open the list. Check your connection and reload.'); });
})();
