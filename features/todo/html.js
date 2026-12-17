// Small HTML helpers (the mockup's ic, esc, btn). Every control has data-act="td.<name>|<arg>" (To-Do) or "un.<name>|<arg>" (Up next).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn ${cls || 'btn--secondary'}" data-act="${act}"${extra || ''}>${icn ? ic(icn) : ''}${label}</button>`;
export const ibtn = (act, icn, aria, extra) => `<button type="button" class="icon-btn" data-act="${act}" aria-label="${esc(aria)}"${extra || ''}>${ic(icn)}</button>`;
export const xr = (list, n, fn) => list.map((x, i) => { const h = fn(x, i); return i < n ? h : h.replace(/class="(wl|glab)/, 'class="$1 xr'); }).join('');
export const av = (l) => `<span class="av-s" aria-hidden="true">${esc(l)}</span>`;
export const empty = (icn, text) => `<div class="wempty">${ic(icn)}<span>${esc(text)}</span></div>`;
