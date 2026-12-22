// What the Budget and Schedule laptop pages share: the style sheet, the header and tab row, the More menu and small drawing helpers.
import { icon } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
export const ic = icon;
export function pagesCss(doc = document) {
  if (doc.querySelector('link[data-pages-a]')) return;
  const rel = 'features/pages-a.css', win = doc.defaultView, l = doc.createElement('link'); l.rel = 'stylesheet'; l.dataset.pagesA = '';
  l.href = new URL((win.__assets && win.__assets[rel]) || rel, new URL('../', import.meta.url)).href; doc.head.append(l);
}
export const page = (app, name, { tools = '', tabs = [], tab = '', body = '', over = '' }) => `<div class="pa" data-app="${app}" data-page="${tab}"><header class="hd"><h1>${name}</h1><div class="tools">${tools}</div></header>` +
  (tabs.length ? `<nav class="tabs" aria-label="${name} pages">${tabs.map((t) => (t === '|' ? '<span class="dv" aria-hidden="true"></span>' : `<a href="#${app}-${t[0]}" data-app-tab="${t[0]}"${t[0] === tab ? ' aria-current="page"' : ''}>${t[1]}</a>`)).join('')}</nav>` : '') + `<div class="body">${body}</div>${over}</div>`;
export const seg = (label, items, on, act) => `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${items.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === on}" data-act="${act}|${esc(k)}">${esc(t)}</button>`).join('')}</div>`;
export const nav = (label, what, prev, next) => `<div class="nav2"><button type="button" class="icon-btn" data-act="${prev}" aria-label="Previous ${what}">${ic('chevron-left')}</button><span class="lab">${esc(label)}</span><button type="button" class="icon-btn" data-act="${next}" aria-label="Next ${what}">${ic('chevron-right')}</button></div>`;
// every control is a kit component (design/kit/controls.css, overlays.css): these helpers only choose the variant
const KIND = { pri: 'btn--primary', out: 'btn--neutral', ghost: 'btn--plain', dng: 'btn--danger' };
export const bc = (cls = '') => `btn btn--s ${cls.split(' ').map((c) => KIND[c]).find(Boolean) || 'btn--neutral'}`;
export const b = (act, label, cls = '', icn = '', aria = '') => `<button type="button" class="${bc(cls)}" data-act="${esc(act)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${icn ? ic(icn) : ''}${label}</button>`;
export const ib = (act, icn, aria, extra = '') => `<button type="button" class="icon-btn" data-act="${esc(act)}" aria-label="${esc(aria)}"${extra}>${ic(icn)}</button>`;
export const moreBtn = (act, open) => `<button type="button" class="icon-btn" data-act="${act}" aria-label="More" aria-haspopup="menu" aria-expanded="${!!open}">${ic('ellipsis')}</button>`;
export const menu = (groups) => `<div class="menu pop" role="menu">${groups.map(([g, items], i) => `${i ? '<hr>' : ''}${g ? `<div class="mh">${g}</div>` : ''}${items.map(([icn, label, act]) => `<button type="button" role="menuitem" data-act="${esc(act)}">${ic(icn)}<span>${esc(label)}</span></button>`).join('')}`).join('')}</div>`;
export const bar = (p, over) => `<span class="pb${over ? ' over' : ''}"><i style="width:${Math.round(Math.max(0, Math.min(1, p || 0)) * 100)}%"></i></span>`;
export const empty = (icn, h, p, acts) => `<div class="empty"><div class="eic">${ic(icn)}</div><h2>${h}</h2><p>${p}</p><div class="acts">${acts}</div></div>`;
export const sw = (act, on, label) => `<input type="checkbox" class="toggle" role="switch"${on ? ' checked' : ''} aria-label="${esc(label)}" data-act="${esc(act)}">`;
