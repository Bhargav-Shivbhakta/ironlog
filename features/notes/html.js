// Small HTML helpers (the mockup's ic, esc, btn). Every control has d
import { escHtml as esc } from '../../core/text/escape.js';
import { icon } from '../../core/ui/icon.js';
export const ic = icon;
export { esc };
export const btn = (act, label, cls, icn, extra) => `<button type="button" class="btn btn--s ${cls || 'btn--neutral'}" data-act="nt.${act}"${extra || ''}>${icn ? ic(icn, 'icon--s') : ''}${label}</button>`;
