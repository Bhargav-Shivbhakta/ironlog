// Small HTML helpers shared by the widget and the sheets (same shapes as the approved mockup design/widgets/training.html).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
import { ic, esc, fmtN, mmss, btn, tk, ring, effSeg, dfmt } from './html-core.js';
export { ic, esc, fmtN, mmss, btn, tk, ring, effSeg, dfmt } from './html-core.js';
// one line, the reason behind it on tap (U-10)
export const why = (text) => `<details class="why"><summary>Why?</summary><p>${text}</p></details>`;
// every control of this feature has data-act="t.<name>|<arg>"; widget.js routes them
export const stepRow = (label, sub, act, val, unit) => `<div class="row"><span class="row-text"><span class="row-title">${label}</span>${sub ? `<span class="row-sub">${sub}</span>` : ''}</span><div class="stepper" role="group" aria-label="${label}"><button type="button" data-act="t.${act}|-1" aria-label="Less ${label.toLowerCase()}">${ic('minus', 'icon--s')}</button><output>${val}${unit ? ' ' + unit : ''}</output><button type="button" data-act="t.${act}|1" aria-label="More ${label.toLowerCase()}">${ic('plus', 'icon--s')}</button></div></div>`;
