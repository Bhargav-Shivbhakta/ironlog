// Small HTML helpers shared by the widget, the sheets and the app screen (same shapes as design/widgets/pledge.html).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
// every control has data-act="p.<name>|<arg>"; widget.js routes them
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn ${cls && /btn--(s|m)\b/.test(cls) ? '' : 'btn--s '}${cls || 'btn--secondary'}" data-act="p.${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}<span>${label}</span></button>`;
export const bigBtn = (act, label, cls, icn, extra) => `<button type="button" class="btn ${cls || 'btn--primary'} btn--block" data-act="p.${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}<span>${label}</span></button>`;
export const tk = (act, on, label, dis) => `<button type="button" class="tick" data-act="p.${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"${dis ? ' disabled' : ''}><span>${ic('check')}</span></button>`;
export const ibtn = (act, icn, label, extra) => `<button type="button" class="icon-btn" data-act="p.${act}" aria-label="${esc(label)}"${extra || ''}>${ic(icn)}</button>`;
export const chip = (act, label, on) => `<button type="button" class="chip" data-act="p.${act}" aria-pressed="${!!on}">${label}</button>`;
export const seg = (name, opts, cur, label, block) => `<div class="seg${block ? ' seg--block' : ''}" role="radiogroup" aria-label="${esc(label)}">${opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${String(v) === String(cur)}" data-act="p.${name}|${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
export const toggle = (act, on, label, sub) => `<label class="toggle-row"><span class="grow"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><input type="checkbox" class="toggle" role="switch" ${on ? 'checked' : ''} data-chg="p.${act}" aria-label="${esc(label)}"></label>`;
export const meter = (v) => `<div class="t-bar"><i style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></i></div>`;
export const group = (h, inner, sub) => inner ? `<div class="sgroup"><h4>${h}${sub ? ` <small>· ${sub}</small>` : ''}</h4>${inner}</div>` : '';
export const field = (label, control, hint) => `<label class="field"><span class="flabel">${esc(label)}</span>${control}${hint ? `<small class="fhint">${esc(hint)}</small>` : ''}</label>`;
