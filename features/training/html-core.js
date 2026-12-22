// html.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const fmtN = (v) => Math.round(v).toLocaleString('en-US');
// 'Sat 19 Dec' (with the year when asked): the only way a date is shown
export const dfmt = (key, year) => { const [y, m, d] = String(key).split('-').map(Number); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + d + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] + (year ? ' ' + y : ''); };
export const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn ${cls || 'btn--neutral'}" data-act="t.${act}"${extra || ''}>${icn ? ic(icn) : ''}${label}</button>`;
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="t.${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export function ring(v, size, big, small) {
  v = Math.max(0, Math.min(1, v)); const r = 45, c = 2 * Math.PI * r, fs = Math.min(0.26, 0.86 / Math.max(String(big).length, 1));
  return `<span class="ring" style="--d:${(size / 16).toFixed(3)}em;--fs:${fs.toFixed(3)}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="${r}" fill="none" stroke-width="10"/><circle class="value" cx="50" cy="50" r="${r}" fill="none" stroke-width="10" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v)).toFixed(2)}"/></svg>` +
    (big !== '' ? `<span class="ring-label"><b>${big}</b>${small ? `<small>${small}</small>` : ''}</span>` : '') + '</span>';
}
export const effSeg = (act, v) => `<div class="seg" role="radiogroup" aria-label="Effort">${['Easy', 'Good', 'Hard'].map((x) => `<button type="button" role="radio" aria-checked="${v === x}" data-act="t.${act}|${x}">${x}</button>`).join('')}</div>`;
