// Small HTML helpers shared by the widget, the sheets and the app screens (same shapes as the approved mockups design/widgets/skin.html and design/skin-10.html).
// Every control of this feature has data-act="k.<name>|<arg>"; widget.js routes them.
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
import { ic, esc, mmss, btn, tk, seg, stepper, pill, meter, tileNum, plural } from './html-core.js';
export { ic, esc, mmss, btn, tk, seg, stepper, pill, meter, tileNum, plural } from './html-core.js';
export const ibtn = (act, icn, label, extra) => `<button type="button" class="icon-btn" data-act="k.${act}" aria-label="${esc(label)}"${extra || ''}>${ic(icn)}</button>`;
export const bar = (v) => `<div class="t-bar"><i style="width:${Math.round(Math.max(0, Math.min(100, v)))}%"></i></div>`;
export function ring(v, size, big, small) {
  v = Math.max(0, Math.min(1, v)); const r = 45, c = 2 * Math.PI * r, fs = Math.min(0.26, 0.86 / Math.max(String(big).length, 1));
  return `<span class="ring" style="--d:${(size / 16).toFixed(3)}em;--fs:${fs.toFixed(3)}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="${r}" fill="none" stroke-width="10"/><circle class="value" cx="50" cy="50" r="${r}" fill="none" stroke-width="10" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v)).toFixed(2)}"/></svg>` +
    (big !== '' ? `<span class="ring-label"><b data-pleft>${big}</b>${small ? `<small>${small}</small>` : ''}</span>` : '') + '</span>';
}
