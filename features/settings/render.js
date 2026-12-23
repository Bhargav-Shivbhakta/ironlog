// Settings v2 as kit markup (design/kit: .list, .row, .toggle, .seg, .btn, .list-head). One drawing for the phone page, the laptop page and an
// app's laptop Settings tab. Every control carries data-sv="<what>|<page>|<row>[|<value>]"; page.js runs it. Links are plain #settings links, so
// Back and deep links are the router's.
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { buildHash } from '../../core/router/router.js';
import { visible, labelOf, valueText, optsOf, recOf, call } from './rows.js';
import { NAMES } from './whole.js';

export const APP_ICON = { today: 'sun', training: 'dumbbell', diet: 'apple', water: 'droplet', skin: 'sparkles', pledge: 'flag', grocery: 'shopping-basket', budget: 'wallet', chores: 'spray-can', notes: 'notebook-pen', todo: 'circle-check-big', schedule: 'calendar-clock', calendar: 'calendar-days', clock: 'alarm-clock' };
export const href = (p, extra = {}) => buildHash('settings', { p: p === 'root' ? null : p, ...extra });
const sv = (...a) => esc(a.join('|'));
const tile = (app, cls = '') => `<span class="sv-tile ${cls}" data-app="${esc(app)}" aria-hidden="true">${ic(APP_ICON[app] || 'settings', 'icon--s')}</span>`;
const lead = (r) => (r.app ? tile(r.app) : r.icon ? `<span class="row-lead">${ic(r.icon, 'icon--s')}</span>` : '');
const val = (t) => (t ? `<span class="sv-v">${esc(t)}</span>` : '');
const chev = ic('chevron-right', 'icon--s chev');
const title = (t, sub = '') => `<span class="row-text"><span class="row-title">${esc(t)}</span>${sub}</span>`;

export function rowHTML(r, s, page) {
  const L = labelOf(r, s), v = valueText(r, s), at = ` data-row="${esc(r.id)}"`;
  switch (r.kind) {
    case 'toggle': return `<li${at}><label class="row">${lead(r)}${title(L)}<input type="checkbox" class="toggle" role="switch" data-sv="${sv('set', page.id, r.id)}" aria-label="${esc(L)}"${call(r.value, s, false) ? ' checked' : ''}></label></li>`;
    case 'seg': case 'rule': {
      const cur = String(call(r.value, s, '')), rec = recOf(r, s);
      const seg = `<div class="seg sv-seg" role="radiogroup" aria-label="${esc(L)}">${optsOf(r, s).map(([k, l]) => `<button type="button" role="radio" aria-checked="${String(k) === cur}" data-sv="${sv('set', page.id, r.id, k)}"${String(k) === String(rec) ? ` class="sv-rec" aria-label="${esc(l)}, recommended"` : ''}>${esc(l)}</button>`).join('')}</div>`;
      return `<li${at}><div class="row sv-row-seg${r.kind === 'rule' || optsOf(r, s).length > 2 ? ' sv-stack' : ''}">${lead(r)}${title(L)}${seg}</div></li>`;
    }
    case 'pick': return `<li${at}><a class="row" href="${href(page.id, { pick: r.id })}">${lead(r)}${title(L)}${val(v)}${chev}</a></li>`;
    case 'nav': case 'app':
      if (r.href != null) return `<li${at}><a class="row" href="${esc(call(r.hrefOf, s, r.href))}" target="_blank" rel="noopener"${r.hrefOf ? ' download' : ''}>${lead(r)}${title(L)}${val(v)}${chev}</a></li>`;
      if (r.to) return `<li${at}><a class="row" href="${href(r.to)}">${lead(r)}${title(L)}${val(v)}${chev}</a></li>`;
      return `<li${at}><button type="button" class="row" data-sv="${sv('open', page.id, r.id)}">${lead(r)}${title(L)}${val(v)}${chev}</button></li>`;
    case 'link': return `<li${at}><a class="row sv-link" href="${href(r.to, r.pick ? { pick: r.pick } : r.row ? { row: r.row } : {})}">${lead(r)}${title(L, `<span class="row-sub sv-in">${ic('arrow-up-right', 'icon--s')}in ${esc(r.where)}</span>`)}${val(v)}</a></li>`;
    case 'button': case 'danger': return `<li${at}><button type="button" class="row sv-btn${r.kind === 'danger' ? ' sv-danger' : ''}" data-sv="${sv('run', page.id, r.id)}">${lead(r)}${title(L)}${val(v)}</button></li>`;
    case 'preview': return `<li${at}><div class="row row--static sv-preview" aria-live="polite">${title(v)}</div></li>`;
    default: return `<li${at}><div class="row row--static">${lead(r)}${title(L)}${val(v)}</div></li>`;
  }
}
const helpBtn = (page, g) => (g.help ? `<a class="icon-btn sv-help" href="${href(page.id, { help: g.id })}" aria-label="What does this do? ${esc(g.title || page.title)}">${ic('circle-help', 'icon--s')}</a>` : '');
export function groupsHTML(page, s) {
  return visible(page, s).map((g) => `<section class="sv-group" data-group="${esc(g.id)}">${g.title || g.help ? `<div class="sv-gh"><p class="list-head">${esc(g.title)}</p>${helpBtn(page, g)}</div>` : ''}<ul class="list" role="list">${g.rows.map((r) => rowHTML(r, s, page)).join('')}</ul></section>`).join('') +
    (page.soon ? `<p class="sv-soon">${ic('clock', 'icon--s')}<span><b>Coming soon:</b> ${esc(page.soon)}</span></p>` : '') +
    (page.foot ? `<p class="sv-foot">${esc(page.foot)}</p>` : '');
}
// the head of a page: Back (phone), the app's tile on an app page, the title
export function headHTML(page, back, { phone = true } = {}) {
  const b = back && phone ? `<a class="btn btn--plain sv-back" href="${href(back.id)}">${ic('chevron-left', 'icon--s')}${esc(back.name)}</a>` : '';
  const app = page.id.startsWith('app:') ? `<div class="sv-apphead">${tile(page.app, 'sv-tile--l')}` : '<div class="lt">';
  return `${b}${app}<h1>${esc(page.title)}</h1></div>`;
}
// a list picker: the choices of one row, a check on the chosen one and "Recommended" beside the recommended one
export function pickerHTML(page, r, s) {
  const cur = String(call(r.value, s, '')), rec = String(recOf(r, s));
  return `<ul class="list" role="listbox" aria-label="${esc(labelOf(r, s))}">${optsOf(r, s).map(([k, l]) => `<li role="none"><button type="button" class="row" role="option" aria-selected="${String(k) === cur}" data-sv="${sv('set', page.id, r.id, k)}">${title(l)}${String(k) === rec ? '<span class="sv-v">Recommended</span>' : ''}${String(k) === cur ? ic('check', 'icon--s sv-check') : '<span class="sv-check" aria-hidden="true"></span>'}</button></li>`).join('')}</ul>`;
}
export function helpHTML(page, g) {
  return `<div class="card sv-helptext"><p>${esc(g.help)}</p>${page.help ? `<p>${esc(page.help)}</p>` : ''}</div>` +
    `<ul class="list" role="list"><li><a class="row" href="${esc(typeof location === 'undefined' ? 'app/help/' : new URL('../../app/help/', import.meta.url).href)}" target="_blank" rel="noopener"><span class="row-lead">${ic('book-open', 'icon--s')}</span>${title(`Open full help${page.app && page.app !== 'today' ? ' for ' + NAMES[page.app] : ''}`)}</a></li></ul>`;
}
// the search field (phone: under the title; laptop: at the top of the section list)
export const searchHTML = (q = '') => `<div class="sv-search" role="search"><label class="input-wrap sv-field">${ic('search', 'icon--s')}<input id="sv-q" class="input" type="search" placeholder="Search settings" aria-label="Search settings" autocomplete="off" value="${esc(q)}" enterkeyhint="go"></label></div><div class="sv-results" data-sv-results aria-live="polite"></div>`;
const hl = (t, q) => { const i = t.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<b>' + esc(t.slice(i, i + q.length)) + '</b>' + esc(t.slice(i + q.length)); };
const hitHref = (e) => href(e.page, e.row ? { row: e.row } : {});
export function resultsHTML(g, q) {
  if (!g.top) return `<p class="sv-none" role="status">No settings match “${esc(q)}”</p>`;
  const t = g.top;
  return `<p class="sv-count" role="status">${g.count} setting${g.count === 1 ? '' : 's'} in ${g.places} place${g.places === 1 ? '' : 's'}</p>` +
    `<a class="card sv-top" href="${hitHref(t)}" data-sv-top>${tile(t.app || 'today', 'sv-tile--l')}<span class="row-text"><span class="sv-eyebrow">Top hit</span><span class="sv-toplabel">${hl(t.label, q)}</span><span class="row-sub">${esc(t.path)}</span></span>${chev}</a>` +
    g.groups.map((x) => `<section class="sv-group"><p class="list-head">${esc(x.app ? NAMES[x.app] : 'Wrenna')}</p><ul class="list" role="list">${x.rows.map((e) => `<li><a class="row" href="${hitHref(e)}">${tile(e.app || 'today')}<span class="row-text"><span class="row-title">${hl(e.label, q)}</span><span class="row-sub">${esc(e.path)}</span></span>${chev}</a></li>`).join('')}</ul></section>`).join('');
}
// the laptop's section list: the home page's groups as a sidebar
export function sectionsHTML(home, s, cur) {
  return visible(home, s).map((g) => `${g.title ? `<p class="sv-sh">${esc(g.title)}</p>` : '<span class="sv-sgap"></span>'}<ul class="sv-sections" role="list">${g.rows.map((r) => {
    const on = r.to && (cur === r.to || cur.startsWith(r.to + '|')) ? ' aria-current="page"' : '';
    if (r.kind === 'toggle') return rowHTML(r, s, home);
    if (r.kind === 'button') return `<li><button type="button" class="sv-sec" data-sv="${sv('run', home.id, r.id)}">${lead(r)}<span>${esc(labelOf(r, s))}</span></button></li>`;
    return r.to ? `<li><a class="sv-sec" href="${href(r.to)}"${on}>${lead(r)}<span>${esc(labelOf(r, s))}</span></a></li>` : `<li><button type="button" class="sv-sec" data-sv="${sv('open', home.id, r.id)}">${lead(r)}<span>${esc(labelOf(r, s))}</span></button></li>`;
  }).join('')}</ul>`).join('');
}
