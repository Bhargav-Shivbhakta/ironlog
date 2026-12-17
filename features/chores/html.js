// Small HTML helpers shared by the widget and the sheets (same shapes as the approved mockup design/widgets/chores.html).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
// every control of this feature has data-act="c.<name>|<arg>" (the mockup's names; the few that were plain there get the c. prefix); widget.js routes them
export const A = (n) => 'c.' + n;
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn btn--s ${cls || 'btn--secondary'}" data-act="c.${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="c.${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export const ibtn = (act, icn, label, extra) => `<button type="button" class="icon-btn" data-act="c.${act}" aria-label="${esc(label)}"${extra || ''}>${ic(icn)}</button>`;
export const chip = (act, label, on, role) => `<button type="button" class="chip" data-act="c.${act}" ${role === 'radio' ? `role="radio" aria-checked="${!!on}"` : `aria-pressed="${!!on}"`}>${label}</button>`;
export const seg = (name, opts, cur, label, block) => `<div class="seg${block ? ' seg--block' : ''}" role="radiogroup" aria-label="${esc(label)}">${opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === cur}" data-act="c.${name}|${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
export const bar = (v) => `<div class="bar"><span style="--v:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></span></div>`;
// a person's avatar: the first letter, a different colour per person (avatar--2 is the second colour of the kit; more people repeat it)
export const av = (name, i, me) => `<span class="avatar who${i > 0 ? ' avatar--2' : ''}" title="${esc(name)}" aria-label="${esc(me ? 'You' : name)}">${esc(String(name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
export const dur = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };
export const fmtN = (v) => Math.round(v).toLocaleString('en-US');
