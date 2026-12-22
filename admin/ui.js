// Small helpers shared by the admin pages. Every value that reaches innerHTML goes through esc().
import { escapeHTML } from '../core/widgets/frame.js';
import { confirmDialog } from '../core/ui/dialog.js';
import { toast } from '../core/ui/toast.js';
import { icon } from '../core/ui/icon.js';
import { overlayRoot } from '../core/ui/root.js';

export const esc = escapeHTML;
export { confirmDialog, toast, icon };

export const card = (title, body, note = '') => `<section class="card"><h2>${esc(title)}</h2>${note ? `<p class="adm-note">${esc(note)}</p>` : ''}${body}</section>`;
export const line = (label, sub, trail = '') => `<div class="adm-line"><div><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${trail}</div>`;
export const status = (ok, good, bad) => `<span class="status status--${ok ? 'done' : 'danger'}">${esc(ok ? good : bad)}</span>`;
export const table = (head, rows) => `<div class="adm-scrollx"><table class="adm-table"><thead><tr>${head.map((h) => `<th scope="col"${h.num ? ' class="adm-num"' : ''}>${esc(h.t)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${head[i].num ? ' class="adm-num"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const field = (label, attrs, value = '') => `<label class="field"><span class="field-label">${esc(label)}</span><input class="input" ${attrs} value="${esc(value)}"></label>`;

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const time = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const onDay = (v) => (v ? day.format(new Date(v)) : 'Never');
export const at = (v) => (v ? time.format(new Date(v)) : 'Never');
export const num = (v) => new Intl.NumberFormat('en-GB').format(v || 0);
export const usd = (v) => '$' + new Intl.NumberFormat('en-US', { minimumFractionDigits: Number.isInteger(v || 0) ? 0 : 2, maximumFractionDigits: 2 }).format(v || 0);

const MESSAGES = {
  'call.inFlight': 'Someone else published first. The latest version is now loaded; check it and publish again.',
  'input.invalid': 'The server refused that value.', 'entitlement.required': 'This account is not an admin.',
  'appcheck.required': 'App Check is not set up yet, so the server refused the request.', 'auth.revoked': 'You were signed out. Sign in again.',
  'rate.limited': 'Too many requests. Try again in a while.', 'not.found': 'That no longer exists.',
};
export const message = (e) => (MESSAGES[e && e.code] || 'That did not work. Try again.') + (e && e.code === 'input.invalid' && e.details && e.details.field ? ` (${e.details.field})` : '');

// Asks for the password again (admin actions need a sign-in from the last 10 minutes). Resolves true when it worked.
export function askPassword(backend) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog'); d.className = 'dialog'; d.setAttribute('aria-labelledby', 'pw-title');
    d.innerHTML = `<form class="dialog-card"><h3 id="pw-title">Enter your password again</h3><p>Admin actions need a recent sign-in.</p>${field('Password', 'type="password" name="password" autocomplete="current-password" required')}<p class="field-error" role="alert" hidden>Wrong password.</p><div class="dialog-actions"><button type="button" class="btn btn--neutral" data-no>Cancel</button><button type="submit" class="btn btn--primary">Continue</button></div></form>`;
    let ok = false;
    d.addEventListener('close', () => { d.remove(); resolve(ok); });
    d.querySelector('[data-no]').addEventListener('click', () => d.close());
    d.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try { await backend.reauth(d.querySelector('input').value); ok = true; d.close(); }
      catch { d.querySelector('.field-error').hidden = false; }
    });
    overlayRoot().append(d); d.showModal(); d.querySelector('input').focus();
  });
}
