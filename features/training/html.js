// Small HTML helpers shared by the widget and the sheets (same shapes as the approved mockup design/widgets/training.html).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const fmtN = (v) => Math.round(v).toLocaleString('en-US');
export const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
// every control of this feature has data-act="t.<name>|<arg>"; widget.js routes them
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn ${cls || 'btn--neutral'}" data-act="t.${act}"${extra || ''}>${icn ? ic(icn) : ''}${label}</button>`;
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="t.${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export function ring(v, size, big, small) {
  v = Math.max(0, Math.min(1, v)); const r = 45, c = 2 * Math.PI * r, fs = Math.min(0.26, 0.86 / Math.max(String(big).length, 1));
  return `<span class="ring" style="--d:${(size / 16).toFixed(3)}em;--fs:${fs.toFixed(3)}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="${r}" fill="none" stroke-width="10"/><circle class="value" cx="50" cy="50" r="${r}" fill="none" stroke-width="10" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v)).toFixed(2)}"/></svg>` +
    (big !== '' ? `<span class="ring-label"><b>${big}</b>${small ? `<small>${small}</small>` : ''}</span>` : '') + '</span>';
}
export const effSeg = (act, v) => `<div class="seg" role="radiogroup" aria-label="Effort">${['Easy', 'Good', 'Hard'].map((x) => `<button type="button" role="radio" aria-checked="${v === x}" data-act="t.${act}|${x}">${x}</button>`).join('')}</div>`;
export const stepRow = (label, sub, act, val, unit) => `<div class="row"><span class="row-text"><span class="row-title">${label}</span>${sub ? `<span class="row-sub">${sub}</span>` : ''}</span><div class="stepper" role="group" aria-label="${label}"><button type="button" data-act="t.${act}|-1" aria-label="Less ${label.toLowerCase()}">${ic('minus', 'icon--s')}</button><output>${val}${unit ? ' ' + unit : ''}</output><button type="button" data-act="t.${act}|1" aria-label="More ${label.toLowerCase()}">${ic('plus', 'icon--s')}</button></div></div>`;
