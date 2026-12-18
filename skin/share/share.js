// The page script, moved out of the HTML so the CSP allows scripts from this site only (review L4).
(function () {
  'use strict';
  // Frame-buster (review L4): a meta tag cannot set frame-ancestors, so a page shown inside another site's frame hides itself and stops.
  if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = window.self.location.href; } catch (e) {} return; }
  var app = document.getElementById('app');
  var base = (document.querySelector('meta[name="hub-functions"]') || {}).content || '';
  var id = (new URLSearchParams(location.search).get('i') || '');
  var hm = /(?:^#|&)k=([A-Za-z0-9+\/_=-]+)/.exec(location.hash || ''); var keyText = hm ? hm[1] : '';

  var WORDS = {
    'share.stopped': 'The person stopped sharing this summary.',
    'share.ended': 'This link has run out.',
    'not.found': 'This link does not work. Check that you copied all of it.',
    'rate.limited': 'Too many tries. Wait a minute and try again.',
    'feature.off': 'Sharing is switched off for now.',
    'input.invalid': 'This link does not work. Check that you copied all of it.'
  };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function say(text) { app.textContent = ''; app.appendChild(el('p', 'msg', text)); }
  // Same recipe as engines/skin/vault.js openBytes (AES-GCM, 12-byte iv, additional data 'photo:' + 'clinician'); kept here so the page needs no app code.
  function unb64(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function open(d) {
    var raw = unb64(keyText); if (raw.length !== 32) return Promise.reject(new Error('key'));
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(d.iv), additionalData: new TextEncoder().encode('photo:clinician') }, key, unb64(d.ciphertext));
    }).then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
  }
  function section(title) { var h = el('h2', '', title); app.appendChild(h); }
  function render(b, expiresAt) {
    app.textContent = '';
    app.appendChild(el('h1', '', 'Skin summary'));
    var sub = 'Shared by the person' + (b.generatedOn ? ' on ' + b.generatedOn : '') + '.'; if (expiresAt) { try { sub += ' This link works until ' + new Date(expiresAt).toLocaleDateString() + '.'; } catch (e) {} }
    app.appendChild(el('p', 'sub', sub));
    if (b.routine && b.routine.length) { section('Routine'); b.routine.forEach(function (s) { app.appendChild(el('h3', '', String(s.name))); var ul = el('ul'); (s.steps || []).forEach(function (x) { ul.appendChild(el('li', '', [x.name, x.amount, x.freqLabel].filter(Boolean).join(' · '))); }); app.appendChild(ul); }); }
    if (b.products && b.products.length) { section('Products'); var ul2 = el('ul'); b.products.forEach(function (p) { ul2.appendChild(el('li', '', [p.name, p.startDate ? 'started ' + p.startDate : '', p.opened ? 'opened ' + p.opened : ''].filter(Boolean).join(' · '))); }); app.appendChild(ul2); }
    if (b.trend && b.trend.length) {
      section('Trend'); var t = el('table'), head = el('tr'); ['Week', 'Spots', 'Feel'].forEach(function (h) { var th = el('th', '', h); th.scope = 'col'; head.appendChild(th); }); t.appendChild(head);
      b.trend.forEach(function (r) { var tr = el('tr'); [r.week, r.spots, r.feel].forEach(function (v) { tr.appendChild(el('td', '', v === undefined || v === null ? '' : String(v))); }); t.appendChild(tr); }); app.appendChild(t);
    }
    if (b.photos && b.photos.length) {
      section('Photos chosen by the person'); var g = el('div', 'photos');
      b.photos.forEach(function (p) {
        var mime = /^image\/(jpeg|png|webp)$/.test(p.mime) ? p.mime : 'image/jpeg'; var f = el('figure'), im = document.createElement('img');
        im.src = URL.createObjectURL(new Blob([unb64(p.data)], { type: mime })); im.alt = 'Skin photo, ' + (p.angle || 'angle not given') + ', ' + (p.date || 'date not given'); f.appendChild(im); f.appendChild(el('figcaption', '', [p.date, p.angle].filter(Boolean).join(' · '))); g.appendChild(f);
      }); app.appendChild(g);
    }
    app.appendChild(el('p', 'note', (b.note || 'Shared by the person. Not medical advice from the app.') + ' This page is read-only. It was opened and decrypted in your browser only; the key never reached our server.'));
  }
  if (!/^[A-Za-z0-9_-]{22}$/.test(id) || !keyText) { say(WORDS['not.found']); return; }
  fetch(base.replace(/\/+$/, '') + '/skinShareData', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: id }), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.code || 'server.error'); e.code = j.code || 'server.error'; throw e; } return j; }); })
    .then(function (d) { return open(d).then(function (b) { render(b, d.expiresAt); }, function () { say('This link is incomplete, so the summary cannot be opened. Ask the person to send the whole link again.'); }); })
    .catch(function (e) { say(WORDS[e.code] || 'Could not open the summary. Check your connection and reload.'); });
})();
