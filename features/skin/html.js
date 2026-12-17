// Small HTML helpers shared by the widget, the sheets and the app screens (same shapes as the approved mockups design/widgets/skin.html and design/skin-10.html).
// Every control of this feature has data-act="k.<name>|<arg>"; widget.js routes them.
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn btn--s ${cls || 'btn--secondary'}" data-act="k.${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}<span>${label}</span></button>`;
export const tk = (act, on, label, dis) => `<button type="button" class="tick" data-act="k.${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"${dis ? ' disabled' : ''}><span>${ic('check')}</span></button>`;
export const ibtn = (act, icn, label, extra) => `<button type="button" class="icon-btn" data-act="k.${act}" aria-label="${esc(label)}"${extra || ''}>${ic(icn)}</button>`;
export const seg = (act, opts, cur, label, cls) => `<div class="seg${cls ? ' ' + cls : ''}" role="radiogroup" aria-label="${esc(label)}">${opts.map((o) => { const v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return `<button type="button" role="radio" aria-checked="${cur === v}" data-act="k.${act}|${esc(v)}">${esc(t)}</button>`; }).join('')}</div>`;
export const stepper = (act, v, label) => `<div class="stepper" role="group" aria-label="${esc(label)}"><button type="button" data-act="k.${act}|-1" aria-label="One fewer"${v <= 0 ? ' disabled' : ''}>${ic('minus', 'icon--s')}</button><output aria-live="polite">${v}</output><button type="button" data-act="k.${act}|1" aria-label="One more">${ic('plus', 'icon--s')}</button></div>`;
export const pill = (text, cls, icn) => `<span class="pill${cls ? ' pill--' + cls : ''}">${icn ? ic(icn) : ''}${text}</span>`;
export const meter = (p, big, small) => { const c = 119.4; return `<div class="t-meter" role="img" aria-label="${esc(big + ' ' + small)}"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - Math.max(0, Math.min(1, p)))).toFixed(1)}"/></svg><div><div class="numc">${big}</div><div class="lbl2">${small}</div></div></div>`; };
export const tileNum = (look, big, small) => (look === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`);
export const bar = (v) => `<div class="t-bar"><i style="width:${Math.round(Math.max(0, Math.min(100, v)))}%"></i></div>`;
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
export function ring(v, size, big, small) {
  v = Math.max(0, Math.min(1, v)); const r = 45, c = 2 * Math.PI * r, fs = Math.min(0.26, 0.86 / Math.max(String(big).length, 1));
  return `<span class="ring" style="--d:${(size / 16).toFixed(3)}em;--fs:${fs.toFixed(3)}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="${r}" fill="none" stroke-width="10"/><circle class="value" cx="50" cy="50" r="${r}" fill="none" stroke-width="10" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v)).toFixed(2)}"/></svg>` +
    (big !== '' ? `<span class="ring-label"><b data-pleft>${big}</b>${small ? `<small>${small}</small>` : ''}</span>` : '') + '</span>';
}
