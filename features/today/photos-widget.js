// The Photos widget on Today: a slideshow or grid of the person's own pictures, with every control of the old one (WID-115..132).
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { openSheet } from '../../core/ui/sheet.js';
import { sizeClass } from '../../core/ui/size.js';
import { say, formSheet, button, note } from './settings-ui.js';
import { photo as shrink } from './settings.js';
import { createTodayStore } from './store.js';
import * as M from './photos-model.js';

export const bodyHTML = () => '<div class="ph" data-ph aria-busy="true"><p class="widget-sub">Photos</p></div>';
const state = new Map();            // widget id -> {seq, i, playing, timer}
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

async function settingsOf(hub, id) {
  const l = hub.kv ? await createTodayStore(hub.kv).load(sizeClass(window.innerWidth)).catch(() => null) : null;
  return l?.layout.find((w) => w.id === id)?.settings || {};
}
const all = (hub) => hub.store.query('photos', []).catch(() => []);
const btn = (act, icon, label, pressed) => `<button type="button" class="icon-btn" data-ph-act="${act}" aria-label="${label}"${pressed == null ? '' : ` aria-pressed="${pressed}"`}>${ic(icon)}</button>`;
const img = (p, o, i, cls = '') => `<img class="ph-img ${cls}" src="${esc(p.src)}" alt="${esc(p.caption || 'Photo ' + (i + 1))}" style="object-fit:${o.fit};object-position:${M.position(p, o)};transform:scale(${+p.zoom || 1});transform-origin:${M.position(p, o)}">`;

export function viewHTML(size, st, o) {
  const n = st.seq.length, add = `<label class="icon-btn ph-add" aria-label="Add photos">${ic('plus')}<input type="file" accept="image/*" multiple data-ph-add></label>`;
  if (!n) return `<p class="widget-sub">No photos yet.</p><label class="btn btn--s btn--secondary ph-add">${ic('plus', 'icon--s')}Add photos<input type="file" accept="image/*" multiple data-ph-add></label>`;
  const p = st.seq[st.i], frame = (x, i, cls) => (o.enlarge ? `<button type="button" class="ph-frame ${cls}" data-ph-act="zoom|${i}" aria-label="Enlarge ${esc(x.caption || 'photo ' + (i + 1))}">${img(x, o, i)}</button>` : `<span class="ph-frame ${cls}">${img(x, o, i)}</span>`);
  const pics = o.grid && size !== 'S' ? `<div class="ph-grid">${st.seq.slice(st.i, st.i + (size === 'M' ? 4 : 9)).map((x, k) => frame(x, st.i + k, '')).join('')}</div>` : frame(p, st.i, 'ph-one');
  if (size === 'S') return pics;
  const bar = o.buttons === 'Never' ? '' : `<div class="ph-bar${o.buttons === 'On tap' ? ' ph-bar--tap' : ''}">${btn('prev', 'chevron-left', 'Previous photo')}${btn('play', st.playing ? 'pause' : 'play', st.playing ? 'Pause' : 'Play')}${btn('next', 'chevron-right', 'Next photo')}` +
    `${btn('fav', 'heart', 'Favourite', !!p.fav)}${btn('shuffle', 'shuffle', 'Shuffle')}${btn('edit', 'pencil', 'Caption, move and zoom')}${btn('remove', 'trash-2', 'Remove photo')}${add}</div>`;
  return pics + (o.captions && p.caption ? `<p class="widget-sub">${esc(p.caption)}</p>` : '') + bar;
}

async function draw(host, hub, keep = true) {
  const w = host.closest('.widget'), id = w?.dataset.id || M.FIRST_ALBUM, size = w?.dataset.size || 'M';
  const o = M.options(await settingsOf(hub, id)), list = M.albumOf(await all(hub), id);
  let st = state.get(id); const sig = JSON.stringify([list.map((p) => p.id), o.favOnly, o.shuffle]);
  if (!st || st.sig !== sig || !keep) {
    const at = st?.seq[st.i]?.id, seq = M.sequence(list, o);
    st = { sig, seq, i: Math.max(0, seq.findIndex((p) => p.id === at)), playing: st ? st.playing : o.autoplay && !reduced(), timer: st?.timer }; state.set(id, st);
  } else st.seq = st.seq.map((p) => list.find((x) => x.id === p.id) || p);
  st.total = list.length; host.innerHTML = viewHTML(size, st, o); host.removeAttribute('aria-busy');
  if (host.closest('.has-view')) host.querySelectorAll('.ph-add, [data-ph-act="remove"], [data-ph-act="edit"], [data-ph-act="fav"]').forEach((e) => e.remove());      // looking at a partner: nothing to add or change
  clearInterval(st.timer);
  if (st.playing && st.seq.length > 1) st.timer = setInterval(() => {
    if (!host.isConnected) return clearInterval(st.timer);
    if (document.hidden || host.contains(document.activeElement) || document.querySelector('.sheet')) return;
    st.i = M.step(st.i, 1, st.seq.length); draw(host, hub);
  }, o.seconds * 1000);
  host.onclick = (e) => { const b = e.target.closest('[data-ph-act]'); if (!b) return; e.stopPropagation(); e.preventDefault(); const [k, v] = b.dataset.phAct.split('|'); act(k, v, { host, hub, st, id, o }).catch(() => say('That did not work. Try again.', null, 'error')); };
  host.onchange = (e) => { if (e.target.matches('[data-ph-add]')) add(e.target.files, { host, hub, id }).catch((x) => say(x?.message || 'That picture could not be added.', null, 'error')); };
}

async function act(k, v, c) {
  const { host, hub, st, o } = c, p = st.seq[st.i], again = () => draw(host, hub), ref = p && { kind: 'photos', id: p.id };
  if (k === 'prev' || k === 'next') { st.i = M.step(st.i, k === 'next' ? 1 : -1, st.seq.length); return again(); }
  if (k === 'play') { st.playing = !st.playing; return again(); }
  if (k === 'shuffle') { st.seq = M.sequence(st.seq, { shuffle: true }); st.i = 0; return again(); }
  if (k === 'fav') { const was = !!p.fav; await hub.store.update(ref, { fav: !was }); say(was ? 'Not a favourite' : 'Favourite', async () => { await hub.store.update(ref, { fav: was }); again(); }); return again(); }
  if (k === 'remove') { await hub.store.softDelete(ref); say('Photo removed', async () => { await hub.store.restore(ref); again(); }); return again(); }
  if (k === 'edit') return editSheet(hub, p, o, again);
  if (k === 'zoom') { const x = st.seq[+v]; return openSheet({ title: x.caption || 'Photo', body: `<img class="ph-full" src="${esc(x.src)}" alt="${esc(x.caption || 'Photo')}">`, detent: 'large' }); }
}
async function add(files, { host, hub, id }) {
  const have = M.albumOf(await all(hub), id).length, take = [...files].slice(0, Math.max(0, M.MAX_PHOTOS - have)), made = [];
  if (!take.length) return say(`This widget holds ${M.MAX_PHOTOS} photos. Remove one first.`, null, 'error');
  for (const [k, f] of take.entries()) made.push(await hub.store.create('photos', { album: id, src: await shrink(f, 1400, 700000), caption: '', fav: false, at: hub.now() + k }));
  const left = M.MAX_PHOTOS - have - made.length;
  say(`${made.length === 1 ? 'Photo' : made.length + ' photos'} added · room for ${left} more`, async () => { for (const r of made) await hub.store.softDelete({ kind: 'photos', id: r.id }); draw(host, hub); });
  draw(host, hub);
}
function editSheet(hub, p, o, again) {
  const ref = { kind: 'photos', id: p.id }, was = { caption: p.caption || '', x: p.x ?? null, y: p.y ?? null, zoom: p.zoom ?? 1 };
  const [x0, y0] = M.position(p, o).split(' ').map(parseFloat);
  const range = (k, label, v, min, max, step) => `<label class="set-field"><span>${label}</span><input type="range" class="set-range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
  return formSheet('Photo', () => `<div class="ph-frame ph-one">${img({ ...p }, o, 0)}</div><label class="set-field"><span>Caption</span><input class="input" data-k="caption" data-enter="ph.done" maxlength="120" value="${esc(was.caption)}"></label>` +
    range('x', 'Move left or right', x0, 0, 100, 1) + range('y', 'Move up or down', y0, 0, 100, 1) + range('zoom', 'Zoom', was.zoom, 1, 4, 0.05) + button('ph.done', 'Done', 'btn--primary') + button('ph.reset', 'Reset', 'btn--neutral', 'rotate-ccw'),
  async (k, v, el, s) => {
    const val = (n) => s.el.querySelector(`[data-k="${n}"]`).value;
    if (k !== 'ph.done' && k !== 'ph.reset') return false;
    const next = k === 'ph.reset' ? { caption: val('caption'), x: null, y: null, zoom: 1 } : { caption: val('caption').trim(), x: +val('x'), y: +val('y'), zoom: +val('zoom') };
    await hub.store.update(ref, next); await s.close(true); say(k === 'ph.reset' ? 'Position reset' : 'Photo saved', async () => { await hub.store.update(ref, was); again(); }); again(); return false;
  });
}
// fills every Photos widget as it is drawn (the registry gives a body, not its element)
let wired = false;
export function wire(getHub) {
  if (wired || typeof MutationObserver !== 'function') return; wired = true;
  const fill = () => document.querySelectorAll('[data-ph]:not([data-ph-on])').forEach((h) => { h.dataset.phOn = '1'; getHub().then((hub) => draw(h, hub)).catch(() => {}); });
  new MutationObserver(fill).observe(document.body, { childList: true, subtree: true }); queueMicrotask(fill);
}
