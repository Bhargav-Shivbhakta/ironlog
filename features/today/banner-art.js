// Banner options (HUB-034, 059, 060): pages or long scroll, which lights of the sky may show (the old banner pool), when they change,
// shuffle now and replay. The sky is drawn by the Daylight look; replay works in every look.
import { openSheet } from '../../core/ui/sheet.js';
import { icon as ic } from '../../core/ui/icon.js';
import * as P from './settings-prefs.js';

import { LIGHTS, MODES, banner, save, shuffle } from './banner-pick.js';
export { LIGHTS, MODES, banner, shuffle, skyFor } from './banner-pick.js';

export function replay(root) {
  root.querySelectorAll('.banner-slot').forEach((el) => { el.classList.remove('is-replay'); void el.offsetWidth; el.classList.add('is-replay'); el.addEventListener('animationend', () => el.classList.remove('is-replay'), { once: true }); });
}

export function bannerSheet({ pages, setPages, redraw, root, today }) {
  const sky = () => document.documentElement.dataset.look === 'daylight';
  const body = () => {
    const b = banner(), all = b.pool.length === LIGHTS.length;
    return `<div class="set-form"><p class="list-head">Today on phone and tablet</p><div class="seg seg--block" role="radiogroup" aria-label="Today on phone and tablet">${[['pages', 'Pages'], ['scroll', 'Long scroll']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${(k === 'pages') === pages()}" data-act="ban.pages|${k}">${l}</button>`).join('')}</div>` +
      `<button type="button" class="btn btn--secondary btn--block" data-act="ban.replay">${ic('rotate-ccw', 'icon--s')}Replay the banner animation</button>` +
      (sky() ? `<p class="list-head">Sky lights in the mix</p><ul class="list" role="list">${LIGHTS.map(([k, l]) => `<li><label class="row"><span class="row-text"><span class="row-title">${l}</span></span><input type="checkbox" class="toggle" role="switch" data-act="ban.pool|${k}"${b.pool.includes(k) ? ' checked' : ''} aria-label="${l}"></label></li>`).join('')}</ul>` +
        `<button type="button" class="btn btn--neutral btn--block" data-act="ban.all">${all ? 'Keep only one' : 'Select all'}</button>` +
        `<label class="set-field"><span>Change the sky</span><select class="input" data-act="ban.mode">${MODES.map(([k, l]) => `<option value="${k}"${b.mode === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` +
        (b.mode === 'minutes' ? `<label class="set-field"><span>Minutes</span><input class="input" type="number" min="1" max="1440" inputmode="numeric" data-act="ban.minutes" value="${b.minutes}"></label>` : '') +
        `<button type="button" class="btn btn--secondary btn--block" data-act="ban.shuffle">${ic('shuffle', 'icon--s')}Shuffle now</button>`
        : `<p class="wsub set-note">Sky lights and shuffle belong to the Daylight look.</p><button type="button" class="btn btn--neutral btn--block" data-act="ban.look">Use Daylight</button>`) + '</div>';
  };
  const s = openSheet({ title: 'Banner', body: body(), detent: 'large' });
  const draw = () => { const y = s.body.scrollTop; s.body.innerHTML = body(); s.body.scrollTop = y; };
  const act = (el) => {
    const [k, v] = el.dataset.act.split('|'), b = banner();
    if (k === 'ban.pages') { setPages(v === 'pages'); draw(); }
    else if (k === 'ban.replay') { s.close(true).then(() => replay(root)); }
    else if (k === 'ban.pool') { b.pool = el.checked ? [...new Set([...b.pool, v])] : b.pool.filter((x) => x !== v); if (!b.pool.length) b.pool = [v]; save(b); draw(); redraw(); }
    else if (k === 'ban.all') { b.pool = b.pool.length === LIGHTS.length ? [b.pick || b.pool[0]] : LIGHTS.map((l) => l[0]); save(b); draw(); redraw(); }
    else if (k === 'ban.mode') { b.mode = el.value; b.at = b.mode === 'time' ? 0 : Date.now(); b.date = today(); if (b.mode !== 'time') b.pick = shuffle(b); else b.pick = null; save(b); draw(); redraw(); }
    else if (k === 'ban.minutes') { b.minutes = Math.max(1, Math.min(1440, Math.round(+el.value) || 30)); save(b); draw(); }
    else if (k === 'ban.shuffle') { b.pick = shuffle(b); b.at = Date.now(); b.date = today(); save(b); redraw(); }
    else if (k === 'ban.look') { P.set('look', 'daylight'); P.apply(); draw(); }
  };
  s.el.addEventListener('click', (e) => { const el = e.target.closest('[data-act^="ban."]'); if (el && !['INPUT', 'SELECT'].includes(el.tagName)) act(el); });
  s.el.addEventListener('change', (e) => { const el = e.target.closest('[data-act^="ban."]'); if (el) act(el); });
  return s;
}
