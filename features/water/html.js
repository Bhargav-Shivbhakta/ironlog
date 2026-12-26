// Small HTML helpers, the same shapes as the helpers in design/widgets/water.html (ic, btn, ibtn, tk, seg, chips, tileNum, tileMeter, tbar).
// Every control of this feature has data-act="wt.<name>|<arg>" (the mockup's "w." renamed: the widget frame already owns w.move and w.size).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const btn = (act, label, cls, icn, aria) => `<button type="button" class="btn btn--s ${cls || 'btn--secondary'}" data-act="${act}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
export const ibtn = (act, icn, aria, cls, pressed, extra) => `<button type="button" class="icon-btn ${cls || ''}" data-act="${act}" aria-label="${esc(aria)}"${pressed != null ? ` aria-pressed="${pressed}"` : ''}${extra || ''}>${ic(icn)}</button>`;
export const tileNum = (look, big, small) => (look === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`);
export { tileMeter } from '../../core/ui/ring.js';
