// The controls only the sheets and the laptop sizes draw (the phone's first paint does not carry them).
import { ic, esc } from './html.js';
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export const seg = (name, opts, cur, act, cls) => `<div class="seg ${cls || ''}" role="radiogroup" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${String(cur) === String(v)}" data-act="${act}|${esc(v)}">${l || v}</button>`).join('')}</div>`;
export const chips = (name, opts, cur, act) => `<div class="chips" role="group" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" class="chip" aria-pressed="${String(cur) === String(v)}" data-act="${act}|${esc(v)}">${l || v}</button>`).join('')}</div>`;
export const xr = (h) => h.replace(/class="/, 'class="xr ');
