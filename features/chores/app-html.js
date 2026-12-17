// Small helpers for the app screens (pages): same kit classes as the sheets, so a page and a sheet look alike.
import { ic, esc, btn, chip, seg, av } from './html.js';
export { ic, esc, btn, chip, seg, av };
export const sec = (icn, title, small, body) => `<div class="shs"><h4>${ic(icn)}${esc(title)}${small != null && small !== '' ? `<small>${esc(String(small))}</small>` : ''}</h4>${body}</div>`;
export const list = (items) => `<ul class="shl" role="list">${items.join('')}</ul>`;
export const li = (inner) => `<li>${inner}</li>`;
export const t2 = (title, sub) => `<span class="t"><span>${esc(title)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
// a whole row that opens something
export const rowBtn = (act, icn, title, sub) => `<li><button type="button" class="rowbtn" data-act="c.${act}">${icn ? ic(icn, 'icon--s lead-ic') : ''}${t2(title, sub)}${ic('chevron-right', 'chev')}</button></li>`;
export const note = (txt, cls) => `<p class="note${cls ? ' ' + cls : ''}">${ic('info', 'icon--s')}${esc(txt)}</p>`;
export const err = (txt) => (txt ? `<p class="note late" role="alert">${esc(txt)}</p>` : '');
export const empty = (txt) => `<p class="empty-s">${esc(txt)}</p>`;
export const onOff = (name, on, label) => seg(name, [['1', 'On'], ['0', 'Off']], on ? '1' : '0', label, true);
export const field = (id, label, inner) => `<div class="fld"><label for="${id}">${esc(label)}</label>${inner}</div>`;
export const input = (id, key, val, ph, extra) => `<input class="input" id="${id}" data-in="${key}" value="${esc(val == null ? '' : val)}" placeholder="${esc(ph || '')}" autocomplete="off"${extra || ''}>`;
export const checkRow = (act, on, label, sub) => `<li><button type="button" class="rowbtn pick" data-act="c.${act}" role="checkbox" aria-checked="${!!on}"><span class="pickbox" aria-hidden="true">${on ? ic('check', 'icon--s') : ''}</span>${t2(label, sub)}</button></li>`;
export const shortDay = (key) => { const [y, m, d] = key.split('-').map(Number); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] + ' ' + d; };
// pick one chore: a search box and the first few matches (a long list stays short; a native select cannot be searched)
export const chorePick = (key, rows, cur, q) => { const n = (q || '').trim().toLowerCase(), hit = rows.filter((r) => !n || (r.name + ' ' + r.room).toLowerCase().includes(n));
  return `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="${key}-q" data-in="${key}.q" value="${esc(q || '')}" placeholder="Find a chore" autocomplete="off" aria-label="Find a chore"></div>` +
    (hit.length ? list(hit.slice(0, 6).map((r) => `<li><button type="button" class="rowbtn pick" data-act="c.${key}|${esc(r.id)}" role="radio" aria-checked="${r.id === cur}"><span class="pickbox pickbox--r" aria-hidden="true">${r.id === cur ? ic('check', 'icon--s') : ''}</span>${t2(r.name, r.room)}</button></li>`)) + (hit.length > 6 ? `<p class="note">${ic('info', 'icon--s')}${hit.length - 6} more. Type to narrow it down.</p>` : '') : empty('No chore matches.')); };
