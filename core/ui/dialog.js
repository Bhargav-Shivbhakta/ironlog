// Dialog (components-surfaces.md): a decision that needs an answer now. Native <dialog> + showModal(): focus is trapped,
// Escape cancels. confirmDialog resolves true for the action, false for Cancel / Escape. One at a time.
import { overlayRoot } from './root.js';
import { escapeHTML } from '../widgets/frame.js';

let open = null;

export function confirmDialog({ title, body = '', confirm = 'OK', cancel = 'Cancel', danger = false }) {
  if (open) open.close('');
  return new Promise(resolve => {
    const d = document.createElement('dialog'); d.className = 'dialog'; d.setAttribute('aria-labelledby', 'dlg-title');
    d.innerHTML = `<form method="dialog" class="dialog-card"><h3 id="dlg-title">${escapeHTML(title)}</h3>${body ? `<p>${escapeHTML(body)}</p>` : ''}` +
      `<div class="dialog-actions"><button type="submit" value="" class="btn btn--neutral">${escapeHTML(cancel)}</button>` +
      `<button type="submit" value="ok" class="btn ${danger ? 'btn--danger' : 'btn--primary'}">${escapeHTML(confirm)}</button></div></form>`;
    d.addEventListener('close', () => { const ok = d.returnValue === 'ok'; d.remove(); if (open === d) open = null; resolve(ok); });
    overlayRoot().append(d); open = d; d.showModal();
  });
}
