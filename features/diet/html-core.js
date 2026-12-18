// The HTML helpers the widget bodies need on the first screen (the Today peek loads this file; html.js adds the rest the sheets use).
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon, esc = escapeHTML;
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
// every control of this feature has data-act="d.<name>|<arg>"; widget.js routes them
export const btn = (act, label, cls, icn, aria) => `<button type="button" class="btn btn--s ${cls || 'btn--secondary'}" data-act="d.${act}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
export const tk = (act, on, label) => `<button type="button" class="tick" data-act="d.${act}" aria-pressed="${!!on}" aria-label="${esc(label)}"><span>${ic('check')}</span></button>`;
export function ring(v, size, big, small) {
  v = Math.max(0, Math.min(1, v)); const r = 45, c = 2 * Math.PI * r, fs = Math.min(0.23, 0.86 / Math.max(String(big).length, 1));
  return `<div class="ring" style="--d:${(size / 16).toFixed(3)}em;--fs:${fs.toFixed(3)}" aria-hidden="true"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="${r}" fill="none" stroke-width="10"/><circle class="value" cx="50" cy="50" r="${r}" fill="none" stroke-width="10" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v)).toFixed(2)}"/></svg><div class="ring-label"><b>${big}</b>${small ? `<small>${small}</small>` : ''}</div></div>`;
}
export const bar = (v) => `<div class="bar"><span style="--v:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></span></div>`;
export const meter = (name, val, v) => `<div class="meter"><div class="meter-top"><b>${name}</b><span>${val}</span></div>${bar(v)}</div>`;
