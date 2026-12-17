// Small HTML helpers for the Settings sheet; the same class names as design/kit (list, row, toggle, seg, btn, icon-btn).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const sw = (act, label, on, { disabled = false, sub = '' } = {}) => `<li><label class="row"><span class="row-text"><span class="row-title">${esc(label)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span><input type="checkbox" class="toggle" role="switch" data-act="${esc(act)}"${on ? ' checked' : ''}${disabled ? ' disabled' : ''} aria-label="${esc(label)}"></label></li>`;
export const seg = (name, opts, cur, act) => `<div class="seg seg--block" role="radiogroup" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${String(cur) === String(v)}" data-act="${act}|${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
export const time = (act, label, val) => `<label class="nt-time"><span class="row-title">${esc(label)}</span><input class="input timein" type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="22:00" data-bind="${esc(act)}" value="${esc(val)}" aria-label="${esc(label)}, 24-hour"></label>`;
export const frow = (label, body) => `<div class="frow"><span class="lab">${esc(label)}</span>${body}</div>`;
export const link = (act, label, expanded) => `<button type="button" class="btn btn--plain btn--s" data-act="${esc(act)}" aria-expanded="${!!expanded}">${esc(label)}${ic('chevron-right', 'icon--s')}</button>`;
