// Small HTML helpers, the same shapes as the helpers in design/widgets/water.html (ic, btn, ibtn, tk, seg, chips, tileNum, tileMeter, tbar).
// Every control of this feature has data-act="ck.<name>|<arg>" (the mockup's own names, with the "ck." prefix: the widget frame owns w.move and w.size).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const btn = (act, label, cls, icn, aria) => `<button type="button" class="btn btn--s ${cls || 'btn--secondary'}" data-act="${act}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
export const ibtn = (act, icn, aria, cls, pressed, extra) => `<button type="button" class="icon-btn ${cls || ''}" data-act="${act}" aria-label="${esc(aria)}"${pressed != null ? ` aria-pressed="${pressed}"` : ''}${extra || ''}>${ic(icn)}</button>`;
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export const seg = (name, opts, cur, act, cls) => `<div class="seg ${cls || ''}" role="radiogroup" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${String(cur) === String(v)}" data-act="${act}|${esc(v)}">${l || v}</button>`).join('')}</div>`;
export const chips = (name, opts, cur, act) => `<div class="chips" role="group" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" class="chip" aria-pressed="${String(cur) === String(v)}" data-act="${act}|${esc(v)}">${l || v}</button>`).join('')}</div>`;
export const tileNum = (look, big, small) => (look === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`);
export const tileMeter = (p, big, small) => { const c = 119.4; return `<div class="t-meter"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - Math.max(0, Math.min(1, p)))).toFixed(1)}"/></svg><div><div class="numc">${big}</div><div class="lbl2">${small}</div></div></div>`; };
export const tbar = (v) => `<div class="t-bar"><i style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></i></div>`;
export const xr = (h) => h.replace(/class="/, 'class="xr ');
