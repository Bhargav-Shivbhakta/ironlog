// Banner options (HUB-034, 059, 060): pages or long scroll, which lights of the sky may show (the old banner pool), when they change,
// shuffle now and replay. The sky is drawn by the Daylight look; replay works in every look.
import { openSheet } from '../../core/ui/sheet.js';
import { icon as ic } from '../../core/ui/icon.js';
import * as P from './settings-prefs.js';

import { LIGHTS, MODES, banner, shuffle, isOwn } from './banner-pick.js';
import { getHub } from '../hub-ref.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { say } from './settings-ui.js';
// a choice made here follows the account (settings/look-banner); the start-up code's own picks stay on the device
const save = (b) => P.setJSON('banner', b);

// the sets (old All / Originals / Characters): the built-in skies, and the person's own pictures
export const SETS = [['all', 'All'], ['skies', 'Skies'], ['own', 'Your own']];
export const inSet = (set, lights, own) => [...(set === 'own' ? [] : lights), ...(set === 'skies' ? [] : own)];
const ownPictures = async () => (await (await getHub()).store.query('photos', []).catch(() => [])).filter((p) => !p.deleted && p.album === 'banner').map((p, i) => [`own:${p.id}`, p.caption || `Your picture ${i + 1}`]);
export { LIGHTS, MODES, banner, shuffle, skyFor } from './banner-pick.js';

export function replay(root) {
  root.querySelectorAll('.banner-slot').forEach((el) => { el.classList.remove('is-replay'); void el.offsetWidth; el.classList.add('is-replay'); el.addEventListener('animationend', () => el.classList.remove('is-replay'), { once: true }); });
}

export function bannerSheet({ pages, setPages, redraw, root, today }) {
  const sky = () => document.documentElement.dataset.look === 'daylight';
  let set = 'all', own = [];
  const shownSet = () => inSet(set, LIGHTS, own);
  const body = () => {
    const b = banner(), rows = shownSet(), all = rows.length > 0 && rows.every(([k]) => b.pool.includes(k));
    return `<div class="set-form"><p class="list-head">Today on phone and tablet</p><div class="seg seg--block" role="radiogroup" aria-label="Today on phone and tablet">${[['pages', 'Pages'], ['scroll', 'Long scroll']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${(k === 'pages') === pages()}" data-act="ban.pages|${k}">${l}</button>`).join('')}</div>` +
      `<button type="button" class="btn btn--secondary btn--block" data-act="ban.replay">${ic('rotate-ccw', 'icon--s')}Replay the banner animation</button>` +
      (sky() ? `<p class="list-head">Banners in the mix</p><div class="seg seg--block" role="radiogroup" aria-label="Banner set">${SETS.map(([k, l]) => `<button type="button" role="radio" aria-checked="${k === set}" data-act="ban.set|${k}">${l}</button>`).join('')}</div><ul class="list" role="list">${rows.map(([k, l]) => `<li><label class="row"><span class="row-text"><span class="row-title">${esc(l)}</span></span><input type="checkbox" class="toggle" role="switch" data-act="ban.pool|${k}"${b.pool.includes(k) ? ' checked' : ''} aria-label="${esc(l)}"></label></li>`).join('')}</ul>` + (set === 'skies' ? '' : `<div class="set-field"><label class="btn btn--neutral btn--block ph-add">${ic('upload', 'icon--s')}Add your own picture<input type="file" accept="image/*" data-act="ban.add"></label></div>`) + (set === 'own' && own.length ? own.map(([k, l]) => `<button type="button" class="btn btn--neutral btn--block" data-act="ban.drop|${k}">${ic('trash-2', 'icon--s')}Remove ${esc(l)}</button>`).join('') : '') +
        `<button type="button" class="btn btn--neutral btn--block" data-act="ban.all">${all ? 'Keep only one' : 'Select all'}</button>` +
        `<label class="set-field"><span>Change the sky</span><select class="input" data-act="ban.mode">${MODES.map(([k, l]) => `<option value="${k}"${b.mode === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` +
        (b.mode === 'minutes' ? `<label class="set-field"><span>Minutes</span><input class="input" type="number" min="1" max="1440" inputmode="numeric" data-act="ban.minutes" value="${b.minutes}"></label>` : '') +
        `<button type="button" class="btn btn--secondary btn--block" data-act="ban.shuffle">${ic('shuffle', 'icon--s')}Shuffle now</button>`
        : `<p class="wsub set-note">Sky and shuffle need the Daylight look.</p><button type="button" class="btn btn--neutral btn--block" data-act="ban.look">Use Daylight</button>`) + '</div>';
  };
  const reload = () => ownPictures().then((l) => { own = l; if (s.el.isConnected) draw(); }).catch(() => {});
  const add = async (file) => {
    if (!file) return;
    const hub = await getHub(), src = await (await import('./settings.js')).photo(file, 1600, 700000);
    const r = await hub.store.create('photos', { album: 'banner', src, at: hub.now() }), b = banner();
    b.pool = [...b.pool, `own:${r.id}`]; save(b); await reload(); say('Banner picture added', async () => { await drop(`own:${r.id}`, true); });
  };
  const drop = async (key, quiet) => {
    const hub = await getHub(), ref = { kind: 'photos', id: key.slice(4) }, b = banner(), was = [...b.pool];
    await hub.store.softDelete(ref); b.pool = b.pool.filter((x) => x !== key); if (!b.pool.length) b.pool = LIGHTS.map((l) => l[0]); if (b.pick === key) b.pick = null; save(b); await reload(); redraw();
    if (!quiet) say('Picture removed', async () => { await hub.store.restore(ref); save({ ...banner(), pool: was }); await reload(); redraw(); });
  };
  const s = openSheet({ title: 'Banner', body: body(), detent: 'large', footer: '<button type="button" class="btn btn--primary" data-act="sheet.close">Done</button>' });
  const draw = () => { const y = s.body.scrollTop; s.body.innerHTML = body(); s.body.scrollTop = y; };
  const act = (el) => {
    const [k, v] = el.dataset.act.split('|'), b = banner();
    if (k === 'ban.pages') { setPages(v === 'pages'); draw(); }
    else if (k === 'ban.replay') { s.close(true).then(() => replay(root)); }
    else if (k === 'ban.pool') { b.pool = el.checked ? [...new Set([...b.pool, v])] : b.pool.filter((x) => x !== v); if (!b.pool.length) b.pool = [v]; save(b); draw(); redraw(); }
    else if (k === 'ban.set') { set = v; draw(); }
    else if (k === 'ban.all') { const keys = shownSet().map((x) => x[0]), every = keys.every((x) => b.pool.includes(x)); b.pool = every ? b.pool.filter((x) => !keys.includes(x)) : [...new Set([...b.pool, ...keys])]; if (!b.pool.length) b.pool = [keys[0]]; save(b); draw(); redraw(); }
    else if (k === 'ban.add') add(el.files?.[0]).catch((e) => say(e?.message || 'That picture could not be added.', null, 'error'));
    else if (k === 'ban.drop') drop(v).catch(() => say('That did not work.', null, 'error'));
    else if (k === 'ban.mode') { b.mode = el.value; b.at = b.mode === 'time' ? 0 : Date.now(); b.date = today(); if (b.mode !== 'time') b.pick = shuffle(b); else b.pick = null; save(b); draw(); redraw(); }
    else if (k === 'ban.minutes') { b.minutes = Math.max(1, Math.min(1440, Math.round(+el.value) || 30)); save(b); draw(); }
    else if (k === 'ban.shuffle') { b.pick = shuffle(b); b.at = Date.now(); b.date = today(); save(b); redraw(); }
    else if (k === 'ban.look') { P.set('look', 'daylight'); P.apply(); draw(); }
  };
  s.el.addEventListener('click', (e) => { const el = e.target.closest('[data-act^="ban."]'); if (el && !['INPUT', 'SELECT'].includes(el.tagName)) act(el); });
  s.el.addEventListener('change', (e) => { const el = e.target.closest('[data-act^="ban."]'); if (el) act(el); });
  reload();
  return s;
}
