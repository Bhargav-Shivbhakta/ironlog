// Small HTML helpers shared by the widget and the sheets (same shapes as the approved mockup design/widgets/schedule.html).
// Every control has data-act="s.<name>|<arg>" (the mockup's names get the s. prefix); widget.js routes them.
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
import { timeText, hour24 } from '../../core/ui/time-text.js';
export const ic = icon, esc = (v) => escapeHTML(v == null || (typeof v === 'number' && !Number.isFinite(v)) ? '' : v);   // never prints "undefined", "null" or "NaN"
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn btn--s ${cls || 'btn--secondary'}" data-act="s.${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="s.${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export const ibtn = (act, icn, label, extra) => `<button type="button" class="icon-btn" data-act="s.${act}" aria-label="${esc(label)}"${extra || ''}>${ic(icn)}</button>`;
export const chip = (act, label, on, role) => `<button type="button" class="chip" data-act="s.${act}" ${role === 'radio' ? `role="radio" aria-checked="${!!on}"` : `aria-pressed="${!!on}"`}>${label}</button>`;
export const seg = (name, opts, cur, label, block) => `<div class="seg${block ? ' seg--block' : ''}" role="radiogroup" aria-label="${esc(label)}">${opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${String(v) === String(cur)}" data-act="s.${name}|${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
export const bar = (v) => `<div class="bar"><span style="--v:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></span></div>`;
export const toggle = (act, on, label) => `<input type="checkbox" class="toggle" data-act="s.${act}" aria-label="${esc(label)}"${on ? ' checked' : ''}>`;
export const dur = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };
export const hmOf = (min) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
// a time of day as the person reads it (core/ui/time-text.js: Auto / 12 / 24 hour): minutes after midnight or a stored "07:30"; hmOf stays the stored shape
// a typed time field: the stored "HH:MM" shown in the person's format; letters allowed on a 12-hour clock ("6:30 pm"), digits only on 24-hour
export const timeIn = (id, key, v, ph) => `<input class="input" id="${id}" data-in="${key}" inputmode="${hour24() ? 'numeric' : 'text'}" autocomplete="off"${ph ? ` placeholder="${hmShow(ph)}"` : ''} value="${v ? hmShow(v) : ''}">`;
export const hmShow = (t) => (t == null || t === '' ? '' : timeText(typeof t === 'number' ? hmOf(t) : t) || esc(t));
