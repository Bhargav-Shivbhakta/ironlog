// The sheets of Today's edit mode (Widget settings, Add a widget, Layouts) and the banner options sheet, from the mockup's
// sheetHTML(). They use the kit's sheet (bottom sheet on the phone, side sheet on tablet and laptop). `api` is the controller.
import { openSheet } from '../../core/ui/sheet.js';
import { overlayCss } from './overlay-css.js';
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { KINDS, SUGGESTED } from './catalog.js';
import { WIDGET_SETTINGS } from './widget-settings.js';
import { PRESETS, presetOf } from './layout-model.js';
import { SIZE_NAMES } from '../../core/widgets/layout.js';
import { widgetHTML } from './frames.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const btn = (act, label, cls = 'btn--secondary', icon = '') => `<button type="button" class="btn btn--s ${cls}" data-act="${act}">${icon ? ic(icon, 'icon--s') : ''}${label}</button>`;
const seg = (name, items, cur, act) => `<div class="seg seg--block" role="radiogroup" aria-label="${name}">${items.map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === cur}" data-act="${act}|${v}">${l}</button>`).join('')}</div>`;
const sizeItems = (sizes) => sizes.map((s) => [s, cap(SIZE_NAMES[s])]);

// the laptop's side panel of the mockup (today-layouts, today-widget): a line under the title, the buttons along the foot
const done = '<button type="button" class="btn btn--primary" data-act="sheet.close">Done</button>';
const shape = (sheet) => { if (innerWidth >= 701) { overlayCss(); sheet.el.dataset.shape = 'side'; } return sheet; };
function wire(sheet, onAct) {
  sheet.el.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b || b.dataset.act === 'sheet.close') return; const [k, v] = b.dataset.act.split('|'); onAct(k, v, b); });
  sheet.el.addEventListener('change', (e) => { const b = e.target.closest('[data-act]'); if (b) { const [k, v] = b.dataset.act.split('|'); onAct(k, v, b); } });
}

// ----- widget settings -----
export function settingsSheet(api, id) {
  const item0 = api.item(id); if (!item0) return null;
  const body = () => {
    const w = api.item(id), kind = w.type, st = w.settings || {}, P = api.pageMap();
    const page = api.paged() ? `<p class="list-head" style="padding:0">Page</p><div class="seg seg--block" role="radiogroup" aria-label="Page" style="flex-wrap:wrap">${P.map((p, k) => `<button type="button" role="radio" aria-checked="${p.includes(id)}" data-act="lay.page|${k}" style="min-width:44px">${k + 1}</button>`).join('')}<button type="button" role="radio" aria-checked="false" data-act="lay.page|${P.length}">${ic('copy-plus', 'icon--s')}New</button></div>` : '';
    const list = (WIDGET_SETTINGS[kind] || []).map((s) => {
      const lab = s[0];
      if (s[1] && s[1].includes('|')) { const cur = st[lab] ?? s[1].split('|')[0]; return `<li><div class="row" style="flex-wrap:wrap;cursor:default"><span class="row-text"><span class="row-title">${lab}</span></span><div class="seg" role="radiogroup" aria-label="${esc(lab)}">${s[1].split('|').map((o) => `<button type="button" role="radio" aria-checked="${cur === o}" data-act="wset.s|${esc(lab)}~${esc(o)}">${o}</button>`).join('')}</div></div></li>`; }
      if (s[1]) return `<li><div class="row" style="cursor:default"><span class="row-text"><span class="row-title">${lab}</span><span class="row-sub">${s[1]} · change it in the app</span></span></div></li>`;
      const on = st[lab] ?? s[2] ?? true; return `<li><label class="row"><span class="row-text"><span class="row-title">${lab}</span></span><input type="checkbox" class="toggle" role="switch" ${on ? 'checked ' : ''}data-act="wset.t|${esc(lab)}~${on ? '0' : '1'}" aria-label="${esc(lab)}"></label></li>`;
    }).join('');
    return `<p class="list-head" style="padding:0">Size</p>${seg('Size', sizeItems(api.sizes()), w.size, 'lay.wsize')}<div class="wrow2">${btn('lay.move|-1', 'Move earlier', 'btn--neutral', 'chevron-left')}${btn('lay.move|1', 'Move later', 'btn--neutral', 'chevron-right')}</div>${page}${list ? `<p class="list-head" style="padding:0">Show</p><ul class="list" role="list">${list}</ul>` : ''}`;
  };
  const sheet = shape(openSheet({ title: KINDS[item0.type] ? KINDS[item0.type][0] + ' widget' : 'Widget', body: body(), detent: 'large', footer: `<button type="button" class="btn btn--neutral" data-act="lay.wrm">${ic('trash-2', 'icon--s')}Remove widget</button>${done}` }));
  const redraw = () => { const top = sheet.body.scrollTop; sheet.body.innerHTML = body(); sheet.body.scrollTop = top; };
  wire(sheet, (k, v, el) => {
    if (k === 'lay.wsize') api.resize(id, v);
    else if (k === 'lay.move') api.move(id, +v);
    else if (k === 'lay.page') api.toPage(id, +v);
    else if (k === 'wset.t' || k === 'wset.s') { const [lab, val] = v.split('~'); api.setting(id, lab, k === 'wset.t' ? val === '1' : val); }
    else if (k === 'lay.wrm') { sheet.close(true); api.remove(id); return; }
    else return;
    redraw();
  });
  return sheet;
}

// ----- add a widget (gallery) -----
export function gallerySheet(api) {
  let kind = null, size = 'M', q = '';
  const list = () => Object.keys(KINDS).filter((k) => !q || KINDS[k][0].toLowerCase().includes(q.toLowerCase()));
  const body = () => kind ? `<button type="button" class="btn btn--neutral btn--s" data-act="gal.back" style="justify-self:start">${ic('chevron-left', 'icon--s')}All widgets</button>${seg('Preview size', sizeItems(['S', 'M', 'L']), size, 'gal.size')}<div class="gal-prev" aria-label="Preview" data-prev></div><button type="button" class="btn btn--primary btn--block" data-act="gal.add">${ic('plus', 'icon--s')}Add widget</button>`
    : `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" aria-label="Search widgets" placeholder="Search widgets" value="${esc(q)}" data-gal-q autocomplete="off"></div>${q ? '' : `<p class="list-head" style="padding:0">Suggested now</p><div class="chips">${SUGGESTED[api.band()].map((k) => `<button type="button" class="chip" data-act="gal.pick|${k}">${ic(KINDS[k][2], 'icon--s')}${KINDS[k][0]}</button>`).join('')}</div>`}<p class="list-head" style="padding:0">Widgets by app</p><ul class="list gal-list" role="list">${list().map((k) => `<li data-app="${KINDS[k][1]}"><button type="button" class="row" data-app="${KINDS[k][1]}" data-act="gal.pick|${k}"><span class="row-lead">${ic(KINDS[k][2], 'icon--s')}</span><span class="row-text"><span class="row-title">${KINDS[k][0]}</span><span class="row-sub">Small, medium and large${k === 'photos' ? ' · add several' : ''}</span></span>${ic('chevron-right', 'icon--s chev')}</button><button type="button" class="icon-btn" data-act="gal.quick|${k}" aria-label="Add ${KINDS[k][0]}">${ic('plus')}</button></li>`).join('')}</ul>`;
  const sheet = openSheet({ title: 'Add a widget', body: body(), detent: 'large' });
  const redraw = async (keepFocus) => {
    sheet.el.querySelector('h3').textContent = kind ? KINDS[kind][0] : 'Add a widget'; sheet.body.innerHTML = body();
    if (kind) { const host = sheet.body.querySelector('[data-prev]'), it = { id: 'prev', type: kind, size }; const r = await api.registry.load(kind, size); host.innerHTML = `<div class="wgrid">${widgetHTML(it, { registry: api.registry, owned: () => true, edit: false, state: 'ready', body: typeof r === 'string' ? r : r.body })}</div>`; }
    else if (keepFocus) { const i = sheet.body.querySelector('[data-gal-q]'); i.focus(); i.setSelectionRange(q.length, q.length); }
  };
  sheet.el.addEventListener('input', (e) => { if (e.target.matches('[data-gal-q]')) { q = e.target.value; redraw(true); } });
  let added = false;      // the sheet stays on screen while it slides away: a second tap of a double tap must not add a second widget (LAUNCH A8)
  wire(sheet, (k, v) => {
    if (k === 'gal.pick') { kind = v; size = 'M'; redraw(); } else if (k === 'gal.size') { size = v; redraw(); } else if (k === 'gal.back') { kind = null; redraw(); }
    else if (k === 'gal.add' || k === 'gal.quick') { if (added) return; added = true; sheet.close(true); api.add(k === 'gal.add' ? kind : v, k === 'gal.add' ? size : 'S'); }      // Edit, Add, +: three taps
  });
  return sheet;
}

// ----- layouts -----
export function presetsSheet(api) {
  const mini = (P) => `<span class="pr-mini" aria-hidden="true">${P.order.slice(0, 7).map((k) => `<i class="pr-${P.size[k] || 'S'}"></i>`).join('')}</span>`;
  const body = () => { const cur = presetOf(api.layout()); return `<p class="list-head" style="padding:0">Today on phone and tablet</p>${seg('Today on phone and tablet', [['pages', 'Pages'], ['scroll', 'Long scroll']], api.pagesPref() ? 'pages' : 'scroll', 'ban.pages')}<button type="button" class="btn btn--neutral btn--s" data-act="lay.banner" style="justify-self:start">${ic('image', 'icon--s')}Change the banner</button><p class="wsub" style="margin:0">Pick a starting layout. You can still move, resize, add and remove widgets after.</p><div class="pr-list" role="radiogroup" aria-label="Layouts">${PRESETS.map((P) => `<button type="button" class="pr-row" role="radio" aria-checked="${P.id === cur}" data-act="lay.preset|${P.id}">${mini(P)}<span class="pr-t"><b>${P.name}</b><small>${P.d}</small></span>${P.id === cur ? ic('check', 'icon--s') : ''}</button>`).join('')}</div>`; };
  const sheet = shape(openSheet({ title: 'Layouts', body: body(), footer: done }));
  wire(sheet, (k, v) => { if (k === 'lay.preset') { api.preset(v); sheet.body.innerHTML = body(); } else if (k === 'ban.pages') { api.setPages(v === 'pages'); sheet.body.innerHTML = body(); }
    else if (k === 'lay.banner') { sheet.close(true); openBanner(); } });
  return sheet;
}
// the app's own banner sheet (features/app.js listens on the app root; the laptop's edit screen has no banner button of its own)
const openBanner = () => { const b = document.createElement('button'); b.hidden = true; b.dataset.act = 'banner.menu'; (document.querySelector('#app-root') || document.body).append(b); b.click(); b.remove(); };

// ----- banner options: the pages / long scroll choice now; the banner art choices come with the art -----
export function bannerSheet(api) {
  const body = () => `<p class="list-head" style="padding:0">Today on phone and tablet</p>${seg('Today on phone and tablet', [['pages', 'Pages'], ['scroll', 'Long scroll']], api.pagesPref() ? 'pages' : 'scroll', 'ban.pages')}<p class="wsub">Pages turn one screen at a time with a swipe or the dots. Long scroll is one screen that scrolls.</p><p class="wsub">Banner style, the lights, rotation and replay come with the banner art.</p>`;
  const sheet = openSheet({ title: 'Banner', body: body() });
  wire(sheet, (k, v) => { if (k === 'ban.pages') { api.setPages(v === 'pages'); sheet.body.innerHTML = body(); } });
  return sheet;
}
