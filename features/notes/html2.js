// More HTML helpers for the sheets (loaded with them, not on first paint).
import { ic, esc } from './html.js';
export { ic, esc, btn } from './html.js';
export const ibtn = (act, icn, aria, extra) => `<button type="button" class="icon-btn" data-act="nt.${act}" aria-label="${esc(aria)}"${extra || ''}>${ic(icn)}</button>`;
export const seg = (lab, opts, cur, act) => `<div class="seg seg--block" role="radiogroup" aria-label="${esc(lab)}">${opts.map((o) => `<button type="button" role="radio" aria-checked="${o[0] === cur}" data-act="nt.${act}|${esc(o[0])}">${o[2] ? ic(o[2], 'icon--s') : ''}${esc(o[1])}</button>`).join('')}</div>`;
export const chip = (act, label, on, extra) => `<button type="button" class="chip" role="radio" aria-checked="${!!on}" data-act="nt.${act}"${extra || ''}>${label}</button>`;
export const row = (lead, title, sub, trail, act) => `<li><button type="button" class="row" data-act="nt.${act}"><span class="row-lead">${ic(lead, 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(title)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span>${trail || ''}${ic('chevron-right', 'icon--s chev')}</button></li>`;
export const toggleRow = (title, sub, act, on) => `<li><label class="row"><span class="row-text"><span class="row-title">${esc(title)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span><input type="checkbox" class="toggle" role="switch" data-act="nt.${act}"${on ? ' checked' : ''}></label></li>`;
// the detail behind a tap, not a hint under every control (U-10)
export const why = (text) => `<details class="nt-why"><summary>Why?</summary><p>${esc(text)}</p></details>`;
