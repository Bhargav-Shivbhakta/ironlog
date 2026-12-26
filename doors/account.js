// Account pieces of the signed-in (Firebase) door, loaded only in that mode (doors/door.js):
//   verifyBanner   the calm "Check your inbox to finish setting up" card while the email is not verified (LAUNCH-READINESS AC-1):
//                  "I've confirmed" reads the account again (a new token, so the server sees it), "Send again" re-sends the link, the
//                  cross hides it for this visit. A server call refused with auth.emailUnverified shows it again with why.
//   watchCalls     wraps the door's call(name, payload) so that refusal reaches the banner; the error still goes to the app as before.
//   accountBlock / accountAct   the Account screen's sign-in rows (features/today/settings-account.js): send the verification link again
//                  (a minute between sends), change email and change password (both ask for the current password first: re-authentication;
//                  docs/ACCOUNTS.md), and "Sign out everywhere".
// Kit parts only: .notice, .btn, .icon-btn, icons from the sprite (core/ui/icon.js).
import { icon } from '../core/ui/icon.js';
import { escapeHTML } from '../core/widgets/frame.js';
import { authMessage, MIN_PASSWORD } from '../core/identity/auth-errors.js';
import { t } from '../core/i18n/i18n.js';

export const UNVERIFIED = 'auth.emailUnverified';
export const isUnverified = (e) => !!e && [e.code, e.message, e.details && e.details.code].some((x) => String(x || '').replace(/^functions\//, '') === UNVERIFIED);
const HIDE = 'hub.verifyHidden';
export const TEXT = {
  title: 'Check your inbox to finish setting up',
  body: 'We sent you a link to confirm your email. AI help, sharing and the free trial start once it is confirmed.',
  needed: 'Confirm your email to use this. The link is in your inbox.',
  sent: 'Sent. Check your inbox, and the spam folder too.',
  notYet: 'Not confirmed yet. Open the link in the email, then try again.',
  failed: 'That did not work. Try again in a minute.',
  wait: t('auth.cooldown', 'Sent already. You can send it again in a minute.'),
  emailSent: (to) => t('account.email_sent', 'Link sent to {to}. Open it to finish. Your email changes only then, and we tell your old address.', { to }),
  pwDone: t('account.pw_done', 'Password changed. Your other devices will ask you to sign in again.'),
};
const cooled = (e) => String(e && e.code) === 'auth/cooldown';

export function verifyBanner({ win, identity }) {
  const doc = win.document; let el = null, note = '';
  const ss = (() => { try { return win.sessionStorage; } catch { return null; } })();
  const hidden = () => { try { return ss?.getItem(HIDE) === '1'; } catch { return false; } };
  const draw = () => {
    if (!el) return;
    el.innerHTML = `<div class="notice" style="background:var(--color-surface);box-shadow:0 6px 24px rgba(0,0,0,.16)">${icon('mail')}<div class="notice-text">` +
      `<p class="notice-title">${escapeHTML(TEXT.title)}</p><p>${escapeHTML(note || TEXT.body)}</p>` +
      `<div style="display:flex;flex-wrap:wrap;gap:4px 8px"><button type="button" class="btn btn--secondary btn--s" data-v="check">I've confirmed</button><button type="button" class="btn btn--plain btn--s" data-v="send">Send again</button></div></div>` +
      `<button type="button" class="icon-btn" data-v="hide" aria-label="Hide for now">${icon('x')}</button></div>`;
  };
  const remove = () => { el?.remove(); el = null; };
  const show = (why = '') => {
    if (identity.emailVerified()) { remove(); return false; }
    note = why || note;
    if (!el) { el = doc.createElement('div'); el.className = 'verify-banner'; el.setAttribute('role', 'status'); el.setAttribute('data-private', '');
      el.style.cssText = 'position:fixed;z-index:60;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top, 0px) + 8px);width:min(560px, calc(100% - 24px));box-sizing:border-box';
      el.addEventListener('click', act); doc.body.append(el); }
    draw(); return true;
  };
  async function act(e) {
    const b = e.target.closest && e.target.closest('[data-v]'); if (!b) return;
    const v = b.dataset.v; b.disabled = true;
    try {
      if (v === 'hide') { try { ss?.setItem(HIDE, '1'); } catch { /* storage closed */ } remove(); return; }
      if (v === 'send') { await identity.sendVerification(); note = TEXT.sent; }
      if (v === 'check') { if (await identity.checkVerified()) { remove(); return; } note = TEXT.notYet; }
    } catch (x) { note = cooled(x) ? TEXT.wait : TEXT.failed; }
    draw();
  }
  return { show, remove, start: () => (hidden() ? false : show()), get el() { return el; } };
}

// the door's call(name, payload): a refusal for an unverified email shows the banner (even if hidden) with the reason; nothing else changes
export function watchCalls(call, banner) {
  if (typeof call !== 'function') return call;
  return async (name, payload) => { try { return await call(name, payload); } catch (e) { if (isUnverified(e)) banner.show(TEXT.needed); throw e; } };
}

// For the Account screen (features/today/settings-account.js formSheet): rows as HTML, and one handler for their data-act keys.
// "Sign out everywhere" asks once, then calls identity.signOutEverywhere() (server revokeSessions, then this device), then the door's signOut.
//   open: null | 'email' | 'password' (which change is being typed)   draft: the new email typed so far (kept when a try fails)
export function accountBlock({ identity, sure = false, open = null, draft = '' }) {
  const verified = identity.emailVerified(), email = identity.email ? identity.email() : '';
  const head = (t) => `<p class="list-head">${escapeHTML(t)}</p>`;          // the same markup as features/today/settings-ui.js head/note/button
  const p = (t) => `<p class="wsub set-note">${escapeHTML(t)}</p>`;
  const btn = (k, t, cls) => `<button type="button" class="btn ${cls}" data-act="${k}">${escapeHTML(t)}</button>`;
  // fields as the sheet's own .set-field; autocomplete tells password managers what each one is (a hidden username ties the password to the account)
  const field = (label, attrs) => `<label class="set-field"><span>${escapeHTML(label)}</span><input class="input" ${attrs}></label>`;
  const user = `<input type="email" autocomplete="username" value="${escapeHTML(email)}" hidden aria-hidden="true" tabindex="-1">`;
  const change = open === 'email'
    ? field(t('account.new_email', 'New email'), `type="email" data-acc="newEmail" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" value="${escapeHTML(draft)}" data-enter="acc.email.go"`) +
      user + field(t('account.your_password', 'Your password'), 'type="password" data-acc="password" autocomplete="current-password" data-enter="acc.email.go"') + btn('acc.email.go', t('account.send_link', 'Send the link'), 'btn--primary') + btn('acc.close', t('account.cancel', 'Cancel'), 'btn--neutral')
    : open === 'password'
      ? user + field(t('account.current_password', 'Current password'), 'type="password" data-acc="password" autocomplete="current-password"') +
        field(t('account.new_password', 'New password'), `type="password" data-acc="newPassword" autocomplete="new-password" minlength="${MIN_PASSWORD}" passwordrules="minlength: ${MIN_PASSWORD}; required: lower; required: digit;" placeholder="${escapeHTML(t('auth.pw_hint', 'At least {n} characters', { n: MIN_PASSWORD }))}" data-enter="acc.pw.go"`) +
        btn('acc.pw.go', t('account.change_password', 'Change password'), 'btn--primary') + btn('acc.close', t('account.cancel', 'Cancel'), 'btn--neutral')
      : btn('acc.email', t('account.change_email', 'Change email'), 'btn--neutral') + btn('acc.pw', t('account.change_password', 'Change password'), 'btn--neutral');
  return head(t('account.email', 'Email')) + (email ? p(email) : '') + (verified ? '' : p('Your email is not confirmed yet. AI help, sharing and the free trial start once it is.') + btn('acc.verify.send', 'Send the link again', 'btn--secondary')) +
    head(t('account.sign_in', 'Sign-in')) + change +
    head('Signed-in devices') +       // what it does is said in the confirm step, not as a hint line under the button (LAUNCH A7)
    (sure ? p('Signs you out on every phone, tablet and computer, this one too. Another device may keep showing your data for up to an hour, until it next checks in.') + btn('acc.everywhere.yes', 'Yes, sign out everywhere', 'btn--danger') + btn('acc.everywhere.no', 'Cancel', 'btn--neutral') : btn('acc.everywhere', 'Sign out everywhere', 'btn--neutral'));
}
// returns {sure, open, draft, said} for the next draw, or {signedOut:true}; throws an Error with a plain message the sheet can show
//   el: the sheet (its fields are read here, never kept)
export async function accountAct(key, { identity, signOut, el = null, guard = async (o) => (await import('./unsent.js')).guardUnsent(o) }) {
  const val = (k) => String(el?.querySelector(`[data-acc="${k}"]`)?.value || '');
  if (key === 'acc.everywhere') return { sure: true };
  if (key === 'acc.everywhere.no') return { sure: false };
  if (key === 'acc.email') return { sure: false, open: 'email' };
  if (key === 'acc.pw') return { sure: false, open: 'password' };
  if (key === 'acc.close') return { sure: false, open: null };
  if (key === 'acc.verify.send') { try { await identity.sendVerification(); return { sure: false, said: TEXT.sent }; } catch (e) { throw new Error(cooled(e) ? TEXT.wait : TEXT.failed); } }
  if (key === 'acc.email.go') {
    const to = val('newEmail').trim(), pw = val('password'), keep = { sure: false, open: 'email', draft: to };
    if (!to || !pw) throw Object.assign(new Error(t('account.type_both', 'Type the new email and your password.')), { keep });
    try { await identity.changeEmail(to, pw); } catch (e) { throw Object.assign(new Error(authMessage(e, 'email')), { keep }); }
    return { sure: false, open: null, said: TEXT.emailSent(to) };
  }
  if (key === 'acc.pw.go') {
    const cur = val('password'), next = val('newPassword'), keep = { sure: false, open: 'password' };
    if (!cur || !next) throw Object.assign(new Error(t('account.type_pw', 'Type your current and your new password.')), { keep });
    try { await identity.changePassword(cur, next); } catch (e) { throw Object.assign(new Error(authMessage(e, 'password')), { keep }); }
    return { sure: false, open: null, said: TEXT.pwDone };
  }
  if (key === 'acc.everywhere.yes') {
    // through the door's sign-out (doors/session.js): unsent changes asked first, this tab marked before Firebase signs out, every clear awaited
    try { if (signOut) await signOut({ everywhere: true }); else { await guard({ identity }); await identity.signOutEverywhere(); } }
    catch (e) { throw new Error(/unavailable|network/.test(String(e && e.code)) ? 'No connection. You are still signed in. Try again when you are online.' : 'That did not work, so you are still signed in. Try again.'); }
    return { signedOut: true };
  }
  return null;
}
