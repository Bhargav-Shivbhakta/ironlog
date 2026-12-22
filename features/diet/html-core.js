// The HTML helpers the widget bodies need on the first screen (the Today peek loads this file; html.js adds the rest the sheets use).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
// every control of this feature has data-act="d.<name>|<arg>"; widget.js routes them
export const btn = (act, label, cls, icn, aria) => `<button type="button" class="btn btn--s ${cls || 'btn--secondary'}" data-act="d.${act}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="d.${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export const bar = (v) => `<div class="bar"><span style="--v:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></span></div>`;
export const meter = (name, val, v) => `<div class="meter"><div class="meter-top"><b>${name}</b><span>${val}</span></div>${bar(v)}</div>`;
