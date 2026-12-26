// Our own page for the links in Firebase's account emails (docs/ACCOUNTS.md), in place of Firebase's default page on its own domain.
// The Firebase console's action URL points at the app (docs/RELEASE-BROWSER.md step 13): Firebase adds ?mode=…&oobCode=…&apiKey=…&continueUrl=…,
// doors/door.js sees oobCode and shows this screen before anything else, signed in or not.
//   verifyEmail            confirm the address; a signed-in tab takes a new token at once (the server then sees email_verified)
//   verifyAndChangeEmail   the new address from "Change email" (core/identity/firebase-adapters.js changeEmail); Firebase then emails the old one
//   recoverEmail           the old address undoes a change it did not ask for; then offers a password reset
//   resetPassword          a new password, same rule as sign-up (core/identity/auth-errors.js MIN_PASSWORD, plus the project's policy)
// An expired or used link says so in plain words and leads to where a new one is asked for. The code leaves the address bar at once (never in
// history or a reload). "Continue" goes to continueUrl only when it is this site (K-7), else to the app.
//   actionOf(search) -> {mode, code, next} | null      actionScreen({win, root, auth, identity}) -> Promise (resolves when the person goes on)
import { BRAND, pair } from '../core/brand.js';
import { escHtml } from '../core/text/escape.js';
import { t } from '../core/i18n/i18n.js';
import { authMessage, passwordProblem, MIN_PASSWORD } from '../core/identity/auth-errors.js';

const MODES = ['resetPassword', 'verifyEmail', 'verifyAndChangeEmail', 'recoverEmail'];
export function actionOf(search) {
  let q; try { q = new URLSearchParams(search || ''); } catch { return null; }
  const code = q.get('oobCode'); if (!code) return null;
  return { mode: q.get('mode') || '', code, next: q.get('continueUrl') || '' };
}
// this site and the app's own pages only (RULES K-7: same origin, and under the app's folder, /app/ in the source tree and the built site
// alike); anything else, or nothing, is the app itself (this page without its query)
const APP_ROOT = new URL('../app/', import.meta.url).pathname;
export function safeNext(next, here, root = APP_ROOT) {
  const home = new URL(here); home.search = ''; home.hash = '';
  try { const u = new URL(next, home); if (u.origin === home.origin && /^https?:$/.test(u.protocol) && u.pathname.startsWith(root)) return u.href; } catch { /* not an address */ }
  return home.href;
}

export function actionScreen({ win, root, auth, identity = null }) {
  const doc = win.document, a = actionOf(win.location.search);
  if (!a) return Promise.resolve({ done: false });
  const next = safeNext(a.next, win.location.href), clean = new URL(win.location.href); clean.search = '';
  try { win.history.replaceState(win.history.state, '', clean.href); } catch { /* the address stays; the code works once anyway */ }
  return new Promise((resolve) => {
    const field = 'display:flex;align-items:center;gap:12px;min-height:52px;padding:0 16px;font-size:var(--type-body-size)', input = 'flex:1;min-width:0;height:48px;border:0;background:none;font:inherit;color:inherit;outline-offset:-2px';
    const big = 'display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;min-height:52px;margin-top:24px;border-radius:14px;font-size:var(--type-body-size);font-weight:600';
    // the sign-in screen's frame (doors/signin.js): the logo, the name, one heading, one line, one big button
    root.innerHTML = `<style>.signin [hidden]{display:none!important}</style><main class="signin" data-auth-action="${escHtml(a.mode)}" style="max-width:400px;margin:0 auto;min-height:100dvh;display:flex;flex-direction:column;align-items:center;padding:max(10vh,48px) 24px 24px;box-sizing:border-box;font:var(--type-body-size)/1.35 var(--font-sans,system-ui);color:var(--color-ink);text-align:center">` +
      `<span role="img" aria-label="${escHtml(t('auth.logo', '{name} logo', { name: BRAND.name }))}" style="display:block;width:84px;height:84px;border-radius:22px;overflow:hidden;box-shadow:0 6px 16px rgba(0,0,0,.18)">${pair(BRAND.icon, 'alt="" width="84" height="84"')}</span>` +
      `<p role="img" aria-label="${escHtml(BRAND.name)}" style="margin:20px 0 0;height:30px;line-height:0;width:178px">${pair(BRAND.word, 'alt="" width="178" height="30" style="width:178px;height:30px;max-width:none;margin:0 auto"')}</p>` +
      `<h1 tabindex="-1" style="margin:28px 0 0;font-size:var(--type-title-2-size);line-height:var(--type-title-2-line);font-weight:600;outline:none"></h1>` +
      `<p data-say role="status" style="margin:8px 0 0;font-size:var(--type-body-size);line-height:var(--type-body-line);color:var(--color-ink-2)"></p>` +
      `<form novalidate hidden style="width:100%;margin-top:24px;text-align:start"><input type="email" name="username" autocomplete="username" hidden aria-hidden="true" tabindex="-1">` +
      `<div style="background:var(--color-surface);border-radius:14px;overflow:hidden"><label style="${field}"><span style="width:88px;flex:none">${escHtml(t('auth.password', 'Password'))}</span>` +
      `<input name="password" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" passwordrules="minlength: ${MIN_PASSWORD}; required: lower; required: digit;" required aria-describedby="action-err" placeholder="${escHtml(t('auth.pw_hint', 'At least {n} characters', { n: MIN_PASSWORD }))}" style="${input}"></label></div>` +
      `<p role="alert" id="action-err" data-err style="color:var(--color-danger,#b00020);min-height:1.4em;margin:12px 4px;font-size:var(--type-subhead-size)"></p>` +
      `<button type="submit" class="btn btn--primary" style="${big};margin-top:0">${escHtml(t('auth.save_password', 'Save new password'))}</button></form>` +
      `<button type="button" class="btn btn--primary" data-go hidden style="${big}"></button><button type="button" class="btn btn--plain" data-also hidden style="font-size:var(--type-body-size);min-height:44px;margin-top:6px"></button></main>`;
    const h1 = root.querySelector('h1'), say = root.querySelector('[data-say]'), form = root.querySelector('form'), err = root.querySelector('[data-err]'), go = root.querySelector('[data-go]'), also = root.querySelector('[data-also]');
    let onGo = () => finish(), onAlso = null;
    const show = (title, line, button = t('auth.continue', 'Continue to {name}', { name: BRAND.name })) => {
      h1.textContent = title; say.textContent = line || ''; form.hidden = true; go.hidden = !button; go.textContent = button || ''; h1.focus?.({ preventScroll: true });
    };
    const second = (label, fn) => { also.hidden = !label; also.textContent = label || ''; onAlso = fn; };
    // leave: the same page goes on with the door (sign-in or the app); another page of this site is opened
    const finish = (to = next) => { root.innerHTML = ''; if (to !== clean.href) { win.location.assign(to); resolve({ done: true, left: true }); } else resolve({ done: true }); };
    const signInAgain = () => finish(clean.href);
    // the address changed (or was put back): Firebase ends the account's sessions; this browser signs out at once, so every tab of it shows
    // sign-in (doors/door.js reloads a tab whose session ends), and this page opens fresh on the sign-in screen
    const endSession = async () => { try { await auth.signOut?.(); } catch { /* already signed out */ } };
    const freshSignIn = () => { root.innerHTML = ''; win.location.replace(clean.href); resolve({ done: true, left: true }); };
    go.addEventListener('click', () => onGo()); also.addEventListener('click', () => onAlso && onAlso());
    const failed = (e) => { show(t('auth.link_bad', 'This link did not work'), authMessage(e, 'action'), t('auth.to_signin', 'Go to sign in')); onGo = signInAgain; second(null); };

    const run = async () => {
      show(t('auth.checking', 'One moment…'), '', null);
      if (a.mode === 'verifyEmail' || a.mode === 'verifyAndChangeEmail') {
        try { await auth.applyCode(a.code); } catch (e) { return failed(e); }
        if (a.mode === 'verifyEmail') { await identity?.checkVerified?.().catch(() => {}); return show(t('auth.verified', 'Email confirmed'), t('auth.verified_line', 'Thank you. Everything in {name} is ready for you.', { name: BRAND.name })); }
        // a changed address ends every session (Firebase): sign in again with the new one
        await endSession(); onGo = freshSignIn; return show(t('auth.email_changed', 'Email changed'), t('auth.email_changed_line', 'Sign in again with your new email.'), t('auth.to_signin', 'Go to sign in'));
      }
      if (a.mode === 'recoverEmail') {
        let info; try { info = await auth.checkCode(a.code); await auth.applyCode(a.code); } catch (e) { return failed(e); }
        await endSession();
        show(t('auth.recovered', 'Your email is back'), t('auth.recovered_line', 'Your account uses {email} again. If you did not ask for the change, reset your password now.', { email: info.email }), t('auth.reset_now', 'Reset my password'));
        onGo = async () => { go.disabled = true; try { await auth.resetPassword(info.email); show(t('auth.reset_sent', 'Check your inbox'), t('auth.reset_sent_line', 'We sent a link to reset your password.')); onGo = freshSignIn; second(null); } catch (e) { say.textContent = authMessage(e, 'reset'); } go.disabled = false; };
        return second(t('auth.continue', 'Continue to {name}', { name: BRAND.name }), freshSignIn);
      }
      if (a.mode === 'resetPassword') {
        let email; try { email = await auth.resetEmailOf(a.code); } catch (e) { return failed(e); }
        h1.textContent = t('auth.choose_password', 'Choose a new password'); say.textContent = t('auth.for_email', 'For {email}', { email }); go.hidden = true; form.hidden = false;
        form.username.value = email; form.password.focus();
        form.addEventListener('submit', async (ev) => {
          ev.preventDefault(); const pw = String(form.password.value || ''), weak = passwordProblem(pw); err.textContent = '';
          if (weak) { err.textContent = weak; return; }
          const btn = form.querySelector('[type=submit]'); btn.disabled = true;
          try {
            if (auth.checkPassword && !(await auth.checkPassword(pw)).ok) throw Object.assign(new Error('x'), { code: 'auth/password-does-not-meet-requirements' });
            await auth.confirmReset(a.code, pw);
          } catch (e) { btn.disabled = false; if (/action-code/.test(String(e && e.code))) return failed(e); err.textContent = authMessage(e, 'password'); return; }
          onGo = signInAgain; show(t('auth.pw_saved', 'Password changed'), t('auth.pw_saved_line', 'Sign in with your new password. Other devices will ask you to sign in again.'), t('auth.to_signin', 'Go to sign in'));
        });
        return;
      }
      // a link for something this page does not handle (Firebase's other modes)
      show(t('auth.unknown_link', 'This link is not for this page'), t('auth.unknown_line', 'Open {name} and try again from there.', { name: BRAND.name }));
    };
    run().catch(failed);
  });
}
