// Small HTML helpers (the mockup's ic, esc, btn). Every control has data-act="nt.<name>|<arg>|<arg>".
import { icon } from '../../core/ui/icon.js';
import { escapeHTML } from '../../core/widgets/frame.js';
export const ic = icon;
export const esc = (s) => escapeHTML(s == null ? '' : s).replace(/'/g, '&#39;');
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn btn--s ${cls || 'btn--neutral'}" data-act="nt.${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
