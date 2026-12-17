// The sign-in screen of the Firebase build: email and password, a plain message when it fails. Shown by the door only when nobody is signed in.
// Resolves when sign-in worked. (The dev build never shows it.) Sign-up is not offered here: accounts are created on invitation.
export function signInScreen({ root, identity, doc = root.ownerDocument }) {
  return new Promise((resolve) => {
    root.innerHTML = `<main class="signin" style="max-width:360px;margin:12vh auto;padding:24px;font:16px/1.4 system-ui"><h1 style="font-size:24px;margin:0 0 16px">Sign in to Home Hub</h1>
      <form novalidate><label style="display:block;margin:0 0 12px">Email<input name="email" type="email" autocomplete="username" required style="display:block;width:100%;font-size:16px;padding:10px;margin-top:4px;box-sizing:border-box"></label>
      <label style="display:block;margin:0 0 12px">Password<input name="password" type="password" autocomplete="current-password" required style="display:block;width:100%;font-size:16px;padding:10px;margin-top:4px;box-sizing:border-box"></label>
      <p role="alert" data-err style="color:#b00020;min-height:1.4em;margin:0 0 12px"></p><button type="submit" style="font-size:16px;padding:12px 20px;min-height:44px">Sign in</button></form></main>`;
    const form = root.querySelector('form'), err = root.querySelector('[data-err]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const f = new doc.defaultView.FormData(form), email = String(f.get('email') || '').trim(), password = String(f.get('password') || '');
      if (!email || !password) { err.textContent = 'Enter your email and password.'; return; }
      try { await identity.signIn({ email, password }); root.innerHTML = ''; resolve(); }
      catch (x) { err.textContent = /network|unavailable/.test(String(x && x.code)) ? 'No connection. Try again when you are online.' : 'That email and password do not match.'; }
    });
  });
}
