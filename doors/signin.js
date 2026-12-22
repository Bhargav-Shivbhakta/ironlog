// The sign-in screen of the Firebase build: email and password, a plain message when it fails. Shown by the door only when nobody is signed in.
// Resolves when sign-in worked. (The dev build never shows it.) "Create account" switches the same form to sign-up.
export function signInScreen({ root, identity, doc = root.ownerDocument }) {
  return new Promise((resolve) => {
    root.innerHTML = `<main class="signin" style="max-width:360px;margin:12vh auto;padding:24px;font:16px/1.4 system-ui"><h1 style="font-size:24px;margin:0 0 16px">Sign in to Home Hub</h1>
      <form novalidate><label style="display:block;margin:0 0 12px">Email<input name="email" type="email" autocomplete="username" required style="display:block;width:100%;font-size:16px;padding:10px;margin-top:4px;box-sizing:border-box"></label>
      <label style="display:block;margin:0 0 12px">Password<input name="password" type="password" autocomplete="current-password" required style="display:block;width:100%;font-size:16px;padding:10px;margin-top:4px;box-sizing:border-box"></label>
      <p role="alert" data-err style="color:var(--color-danger,#b00020);min-height:1.4em;margin:0 0 12px"></p><button type="submit" class="btn btn--primary" style="font-size:16px;padding:12px 20px;min-height:44px">Sign in</button></form>
      <p style="margin:16px 0 0"><button type="button" class="btn btn--plain" data-mode style="font-size:16px;min-height:44px">Create account</button></p></main>`;
    const form = root.querySelector('form'), err = root.querySelector('[data-err]'), mode = root.querySelector('[data-mode]');
    let create = false;
    mode?.addEventListener('click', () => {
      create = !create; err.textContent = '';
      root.querySelector('h1').textContent = create ? 'Create your account' : 'Sign in to Home Hub';
      form.querySelector('[type=submit]').textContent = create ? 'Create account' : 'Sign in'; mode.textContent = create ? 'I already have an account' : 'Create account';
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
