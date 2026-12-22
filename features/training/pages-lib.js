// Shared by the Training app pages: friendly dates and small HTML pieces. No DOM, no state.
import { addDays, weekday } from '../../engines/time/civil.js';
import { ic, esc } from './html.js';
export { ic, esc };

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (key) => key.split('-').map(Number);
// "19 Dec", with the year only when it is not this year
export function dayMonth(key, today) { const [y, m, d] = parts(key); return d + ' ' + MON[m - 1] + (today && y !== parts(today)[0] ? ' ' + y : ''); }
export function niceDate(key, today) {
  if (today && key === today) return 'Today';
  if (today && key === addDays(today, -1)) return 'Yesterday';
  return WD[weekday(key)] + ' ' + dayMonth(key, today);
}
// week starting on Monday: "14 – 20 Dec" or "28 Dec – 3 Jan"
export function weekLabel(start, today) {
  const end = addDays(start, 6), [, m1, d1] = parts(start), [, m2] = parts(end);
  return (m1 === m2 ? d1 : dayMonth(start, today)) + ' – ' + dayMonth(end, today);
}
export const plural = (n, word, many) => n + ' ' + (n === 1 ? word : many || word + 's');
export const num = (v) => (Math.round(v * 100) / 100).toLocaleString('en-US');

export const seg = (act, items, on, label) => `<div class="seg seg--block" role="radiogroup" aria-label="${esc(label)}">${items.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === on}" data-act="tp.${act}|${k}">${esc(t)}</button>`).join('')}</div>`;
export const button = (act, label, cls = 'btn--neutral', icon = '', extra = '') => `<button type="button" class="btn ${cls}" data-act="tp.${act}"${extra}>${icon ? ic(icon) : ''}<span>${esc(label)}</span></button>`;
export const iconButton = (act, icon, label, attrs = '') => `<button type="button" class="icon-btn" data-act="tp.${act}" aria-label="${esc(label)}"${attrs}>${ic(icon, 'icon--s')}</button>`;
export const tiles = (list) => `<div class="tr-tiles">${list.map(([v, l]) => `<div class="tr-tile"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>`;
export const section = (title, body, right = '') => `<section class="card tr-sec" aria-label="${esc(title)}"><h4 class="tr-h"><span>${esc(title)}</span>${right ? `<small>${esc(right)}</small>` : ''}</h4>${body}</section>`;
export const empty = (text) => `<p class="tr-empty">${esc(text)}</p>`;
export function table(caption, head, rows) {
  return `<table class="tr-table"><caption class="sr-only">${esc(caption)}</caption><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
}
export const select = (id, label, chg, options, value) => `<div class="fld"><label for="${id}">${esc(label)}</label><div class="select-wrap input-wrap"><select class="input select" id="${id}" data-tpc="${chg}">${options.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${ic('chevron-down', 'icon--s chev')}</div></div>`;
export const field = (id, label, value, attrs = '') => `<div class="fld"><label for="${id}">${esc(label)}</label><input class="input" id="${id}" autocomplete="off" value="${esc(value ?? '')}" ${attrs}></div>`;
