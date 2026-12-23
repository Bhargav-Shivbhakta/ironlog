// Small HTML helpers for the Grocery and Cook widgets and sheets (same shapes as design/widgets/grocery.html and cook.html).
// Every control has data-act="g.<name>|<arg>" (Grocery) or "c.<name>|<arg>" (Cook); widget.js routes them.
import { icon } from '../../core/ui/icon.js';
import { read as readRegion } from '../../core/region/region.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
let CUR = '$'; export const setCurrency = (c) => { CUR = String(c || '$').slice(0, 4); };
// the symbol of the one currency (Settings v2: Language and region is its home; Grocery's own symbol was copied there once, region-store copyOld)
export const regionSymbol = () => { try { const r = readRegion(); return new Intl.NumberFormat(r.locale || 'en-US', { style: 'currency', currency: r.currency || 'USD' }).formatToParts(0).find((p) => p.type === 'currency').value; } catch { return '$'; } };
const grp = (v, d) => (Math.round((+v || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: 2 });
export const money2 = (v) => CUR + grp(v, 2);
export const money = (v) => { v = Math.round((+v || 0) * 100) / 100; return CUR + grp(v, v % 1 ? 2 : 0); };
export const fmtN = (n) => (n === '' || n == null || !Number.isFinite(+n) ? '' : Math.round(+n).toLocaleString('en-US'));   // never the word NaN
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn btn--s ${cls || 'btn--neutral'}" data-act="${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
export const bar = (v) => `<div class="bar"><span style="--v:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></span></div>`;
export const seg = (name, opts, cur, act, block) => `<div class="seg${block ? ' seg--block' : ''}" role="radiogroup" aria-label="${esc(name)}">${opts.map((o) => { const a = Array.isArray(o), v = a ? o[0] : o, l = a ? o[1] : o; return `<button type="button" role="radio" aria-checked="${String(v) === String(cur)}" data-act="${act}|${esc(v)}">${esc(l)}</button>`; }).join('')}</div>`;
export const sel = (chg, opts, cur, label) => `<div class="selwrap"><select class="input" data-chg="${chg}" aria-label="${esc(label)}">${opts.map((o) => { const a = Array.isArray(o), v = a ? o[0] : o, l = a ? o[1] : o; return `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>${ic('chevron-down')}</div>`;
export const fmtDate = (v) => { if (!v) return ''; const d = new Date(v + 'T12:00:00Z'); return d.getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]; };
export const pill = (t, cls) => `<span class="pill${cls ? ' pill--' + cls : ''}">${esc(t)}</span>`;
export const note = (t) => `<p class="note">${t}</p>`;
// privacy and "what they see" words: one short line behind an info button (keyboard: Tab to it, Enter opens)
export const info = (label, text) => `<details class="g-info"><summary>${ic('info', 'icon--s')}<span>${label}</span></summary><p class="note">${text}</p></details>`;
export const list = (rows) => `<ul class="list" role="list">${rows.map((r) => `<li>${r}</li>`).join('')}</ul>`;
export const sec = (h, body, right) => `<div class="sec"><p class="sec-h">${h}${right ? `<span>${right}</span>` : ''}</p>${body}</div>`;
export const foot = (b) => `<div class="sheet-foot">${b}</div>`;
export const blockBtn = (act, label, cls, icn) => `<button type="button" class="btn ${cls || 'btn--primary'} btn--block" data-act="${act}">${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
