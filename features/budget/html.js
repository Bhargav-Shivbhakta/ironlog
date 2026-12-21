// Small HTML helpers for the Budget widget and sheets (same shapes as the approved mockup design/widgets/budget.html).
// Every control has data-act="b.<name>|<arg>"; widget.js routes them.
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
import { weekday } from '../../engines/time/civil.js';
import { fmtMoney, currencyInfo } from '../../engines/budget/core.js';
export const ic = icon, esc = escapeHTML;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// "$1,234.50" (cents only when there are some), whole units with {round}: a true minus sign; the symbol, grouping and decimals follow the household currency
// (engines/budget/core.js). `sym` is kept for old callers and ignored: the currency decides.
export function money(v, opt) {
  const d = currencyInfo().digits, f = Math.pow(10, d), a = Math.round(Math.abs(Number(v) || 0) * f) / f, whole = !!(opt && opt.round) || Math.abs(a % 1) < 0.5 / f;
  return fmtMoney(v, { round: whole });
}
export const dayLabel = (key, today) => { if (key === today) return 'Today'; const [y, m, d] = key.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d)); const diff = Math.round((Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8)) - t) / 86400000); return diff === 1 ? 'Yesterday' : WD[weekday(key)] + ' ' + d; };
export const shortDate = (key) => (key ? (+key.slice(8)) + ' ' + MON[+key.slice(5, 7) - 1] : 'Pick a date');
export const bar = (v, over) => `<div class="bar${over ? ' over' : ''}"><span style="--v:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></span></div>`;
export const btn = (act, label, cls, icn, aria) => `<button type="button" class="btn btn--s ${cls || 'btn--secondary'}" data-act="b.${act}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
export const ibtn = (act, icn, aria, cls, pressed) => `<button type="button" class="icon-btn ${cls || ''}" data-act="b.${act}" aria-label="${esc(aria)}"${pressed != null ? ` aria-pressed="${pressed}"` : ''}>${ic(icn)}</button>`;
export const seg = (name, opts, cur, act, cls) => `<div class="seg ${cls || ''}" role="radiogroup" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${cur === v}" data-act="b.${act}|${esc(v)}">${l || v}</button>`).join('')}</div>`;
export const chips = (name, opts, cur, act) => `<div class="chips" role="group" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" class="chip" aria-pressed="${cur === v}" data-act="b.${act}|${esc(v)}">${esc(l || v)}</button>`).join('')}</div>`;
export const tileNum = (big, small, lk) => (lk === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`);
export const tileMeter = (p, big, small) => { const c = 119.4; return `<div class="t-meter"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - Math.max(0, Math.min(1, p)))).toFixed(1)}"/></svg><div><div class="numc">${big}</div><div class="lbl2">${small}</div></div></div>`; };
export const tbar = (v) => `<div class="t-bar"><i style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></i></div>`;
export const xr = (h) => h.replace(/class="/, 'class="xr ');
export const field = (id, label, inner, help) => `<div class="field"><label class="field-label" for="${id}">${label}</label>${inner}${help ? `<p class="field-help">${help}</p>` : ''}</div>`;
export const dayName = (key) => WD[weekday(key)] + ' ' + (+key.slice(8));
// friendly dates (never 2026-12-31): "Thu 31 Dec" (with the year when it is not this year), and "Oct 2029" for a month
export const niceDate = (key, today) => { if (!key || !/^\d{4}-\d{2}-\d{2}/.test(key)) return key || ''; const y = key.slice(0, 4), same = today && today.slice(0, 4) === y; return WD[weekday(key)] + ' ' + (+key.slice(8, 10)) + ' ' + MON[+key.slice(5, 7) - 1] + (same ? '' : ' ' + y); };
export const monthYear = (key) => (/^\d{4}-\d{2}/.test(key || '') ? MON[+key.slice(5, 7) - 1] + ' ' + key.slice(0, 4) : key || '');
