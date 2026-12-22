// Small HTML helpers. Every control has data-act="cal.<name>|<arg>" (the Today frame owns w.move and w.size).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn ${cls || 'btn--secondary'}" data-act="${act}"${extra || ''}>${icn ? ic(icn) : ''}${label}</button>`;
export const ibtn = (act, icn, aria, extra) => `<button type="button" class="icon-btn" data-act="${act}" aria-label="${esc(aria)}"${extra || ''}>${ic(icn)}</button>`;
export const empty = (icn, text) => `<div class="wempty">${ic(icn)}<span>${esc(text)}</span></div>`;
export const chip = (act, label, on, group) => `<button type="button" class="chip" role="radio" aria-checked="${!!on}" data-act="${act}">${esc(label)}</button>`;
export const chips = (items, label) => `<div class="chips" role="radiogroup" aria-label="${esc(label)}">${items.join('')}</div>`;
export const seg = (act, opts, cur, label) => `<div class="seg seg--block" role="radiogroup" aria-label="${esc(label)}">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${String(cur) === String(v)}" data-act="${act}|${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
export const tog = (chg, label, on, o = {}) => `<label class="row toggle-row"><span class="row-text"><span class="row-title">${esc(label)}</span>${o.sub ? `<span class="row-sub">${esc(o.sub)}</span>` : ''}</span><input type="checkbox" class="toggle" role="switch" data-chg="${chg}"${on ? ' checked' : ''}${o.off ? ' disabled' : ''} aria-label="${esc(label)}"></label>`;
export const box = (h) => `<ul class="list" role="list">${h.split('\u0001').filter(Boolean).map((x) => `<li>${x}</li>`).join('')}</ul>`;
export const sg = (title, body) => `<section class="f-grp"><p class="list-head">${esc(title)}</p>${body}</section>`;
export const kv = (icn, title, sub) => `<li><div class="row"><span class="row-lead">${ic(icn)}</span><span class="row-text"><span class="row-title">${esc(title)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span></div></li>`;
export const notice = (icn, text, extra = '') => `<div class="notice" role="status">${ic(icn)}<div>${text}${extra}</div></div>`;
// A double tap must save once: the same control used again within half a second is ignored. Steppers (week, month) stay as fast as the finger.
const STEPS = /^cal\.(wk|mo|bmo|f\.wk|year\.go)\|/;
export function createGuard(now = () => Date.now(), ms = 500) { const at = new Map(); return (key) => { if (STEPS.test(key)) return true; const n = now(), last = at.get(key); if (last !== undefined && n - last < ms) return false; at.set(key, n); return true; }; }
