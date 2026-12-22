// The sign-in screen of the Firebase build: email and password, a plain message when it fails. Shown by the door only when nobody is signed in.
// Resolves when sign-in worked. (The dev build never shows it.) "Create account" switches the same form to sign-up.
import { BRAND } from '../core/brand.js';

export function signInScreen({ root, identity, doc = root.ownerDocument }) {
  return new Promise((resolve) => {
    // the approved sign-in (design/nav-mockup-v2.html P0): the logo slot and the name, one inset group for email and password, one big button
    const field = 'display:flex;align-items:center;gap:12px;min-height:52px;padding:0 16px;font-size:17px', input = 'flex:1;min-width:0;height:48px;border:0;background:none;font:inherit;color:inherit;outline-offset:-2px';
    root.innerHTML = `<main class="signin" style="max-width:400px;margin:0 auto;min-height:100dvh;display:flex;flex-direction:column;align-items:center;padding:max(10vh,48px) 24px 24px;box-sizing:border-box;font:17px/1.35 var(--font-sans,system-ui);color:var(--color-ink)">` +
      (BRAND.mark ? `<img src="${new URL('../' + BRAND.mark, import.meta.url).href}" alt="${BRAND.name} logo" width="84" height="84" style="border-radius:22px">` : `<span role="img" aria-label="${BRAND.name} logo" style="width:84px;height:84px;border-radius:22px;background:var(--color-fill);box-shadow:inset 0 0 0 1px var(--glass-edge)"></span>`) + `<p style="margin:18px 0 0;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-.01em">${BRAND.name}</p>` +
      `<h1 style="margin:6px 0 0;font-size:17px;font-weight:400;color:var(--color-ink-2)">Sign in</h1>` +
      `<form novalidate style="width:100%;margin-top:32px"><div style="background:var(--color-surface);border-radius:14px;overflow:hidden">` +
      `<label style="${field}"><span style="width:88px;flex:none">Email</span><input name="email" type="email" autocomplete="username" required placeholder="name@example.com" style="${input}"></label>` +
      `<label style="${field};box-shadow:inset 0 1px 0 var(--color-line)"><span style="width:88px;flex:none">Password</span><input name="password" type="password" autocomplete="current-password" required placeholder="Required" style="${input}"></label></div>` +
      `<p role="alert" data-err style="color:var(--color-danger,#b00020);min-height:1.4em;margin:12px 4px;font-size:15px"></p><button type="submit" class="btn btn--primary" style="width:100%;min-height:52px;border-radius:14px;font-size:17px;font-weight:600">Sign in</button></form>` +
      `<p style="margin:auto 0 0;padding-top:32px"><button type="button" class="btn btn--plain" data-mode style="font-size:17px;min-height:44px">Create an account</button></p></main>`;
    const form = root.querySelector('form'), err = root.querySelector('[data-err]'), mode = root.querySelector('[data-mode]');
    let create = false;
    mode?.addEventListener('click', () => {
      create = !create; err.textContent = '';
      root.querySelector('h1').textContent = create ? 'Create your account' : 'Sign in';
      form.querySelector('[type=submit]').textContent = create ? 'Create account' : 'Sign in'; mode.textContent = create ? 'I already have an account' : 'Create an account';
      form.querySelector('[name=password]').autocomplete = create ? 'new-password' : 'current-password';
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const f = new doc.defaultView.FormData(form), email = String(f.get('email') || '').trim(), password = String(f.get('password') || '');
      if (!email || !password) { err.textContent = 'Enter your email and password.'; return; }
      if (create && password.length < 8) { err.textContent = 'Use at least 8 characters for the password.'; return; }
      try { await (create ? identity.signUp({ email, password }) : identity.signIn({ email, password })); root.innerHTML = ''; resolve(); }
      catch (x) {
        const code = String(x && x.code);
        err.textContent = /network|unavailable/.test(code) ? 'No connection. Try again when you are online.'
          : !create ? 'That email and password do not match.'
            : /email-already-in-use/.test(code) ? 'That email already has an account. Sign in instead.'
              : /invalid-email/.test(code) ? 'That email address is not complete.'
                : /weak-password/.test(code) ? 'Use a longer password.'
                  : /not-allowed|sign-up-closed/.test(code) ? 'New accounts are closed right now.' : 'The account could not be made. Try again.';
      }
    });
  });
}
