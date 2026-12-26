// Our own page for the account emails' links (doors/auth-action.js; docs/ACCOUNTS.md) with a fake auth: confirm email, an expired link, reset
// password (the rule, then success), undo a change of email, the code leaves the address bar, Continue stays on this site (K-7); and the sign-up
// form's password rule and autocomplete (doors/signin.js). 390 and 1440. NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/auth-action.js
const srv = require('./srv'); const A = require('assert/strict');
(async () => {
  for (const width of [390, 1440]) {
    const r = await srv({ page: 'app/index.html?seed=0', viewport: { width, height: 860 }, wait: 1500 }), p = r.p;
    const out = await p.evaluate(async () => {
      const { actionScreen, actionOf, safeNext } = await import('/doors/auth-action.js'); const log = [];
      const wait = (ms = 40) => new Promise((res) => setTimeout(res, ms));
      const at = (q) => history.replaceState(null, '', '/app/index.html' + q);
      const calls = []; const auth = { applyCode: async (c) => { calls.push(['apply', c]); if (c === 'old') throw Object.assign(new Error('x'), { code: 'auth/expired-action-code' }); },
        checkCode: async () => ({ operation: 'RECOVER_EMAIL', email: 'old@example.test' }), resetEmailOf: async (c) => { if (c === 'used') throw Object.assign(new Error('x'), { code: 'auth/invalid-action-code' }); return 'sam@example.test'; },
        confirmReset: async (c, pw) => calls.push(['reset', c, pw]), resetPassword: async (e) => calls.push(['send', e]), checkPassword: async () => ({ ok: true }), signOut: async () => calls.push(['signout']) };
      let verified = 0; const identity = { checkVerified: async () => { verified++; return true; } };
      const open = async (q) => { at(q); const root = document.createElement('div'); document.body.append(root); const done = actionScreen({ win: window, root, auth, identity }); await wait(); return { root, done }; };
      const vis = (root, sel) => { const e = root.querySelector(sel); return !!e && !e.hidden && !e.closest('[hidden]'); };
      const view = (root) => [root.querySelector('h1').textContent, root.querySelector('[data-say]').textContent, vis(root, '[data-go]') ? root.querySelector('[data-go]').textContent : '-', location.search];
      log.push(JSON.stringify([actionOf('?mode=verifyEmail&oobCode=abc&continueUrl=x'), actionOf('?mode=x'), safeNext('https://evil.example/', location.href), safeNext('/app/training/', location.href), safeNext('/site/#signup', location.href), safeNext('/vendor/firebase/x.js', location.href), safeNext('//evil.example/app/', location.href)]));
      // confirm the email: the code leaves the address bar at once, a signed-in tab takes a new token, Continue resolves (the door goes on)
      let s = await open('?mode=verifyEmail&oobCode=good&apiKey=k&continueUrl=https%3A%2F%2Fevil.example%2F'); log.push(view(s.root), verified);
      s.root.querySelector('[data-go]').click(); log.push(JSON.stringify(await s.done)); s.root.remove();
      s = await open('?mode=verifyEmail&oobCode=old'); log.push(view(s.root)); s.root.remove();
      s = await open('?mode=verifyAndChangeEmail&oobCode=good2'); log.push(view(s.root)); s.root.remove();
      // reset: the email is named, the password field is a new-password with the rule; too short is refused; then saved
      s = await open('?mode=resetPassword&oobCode=r1'); const f = s.root.querySelector('form'); const pw = f.password;
      log.push([s.root.querySelector('h1').textContent, s.root.querySelector('[data-say]').textContent, pw.autocomplete, pw.minLength, f.username.value, f.username.autocomplete]);
      pw.value = 'short'; f.requestSubmit(); await wait(); log.push(s.root.querySelector('[data-err]').textContent);
      pw.value = 'a-new-pass-1'; f.requestSubmit(); await wait(); log.push(view(s.root)); s.root.remove();
      s = await open('?mode=resetPassword&oobCode=used'); log.push(view(s.root)); s.root.remove();
      // undo a change of email, then send a reset to the restored address
      s = await open('?mode=recoverEmail&oobCode=rec'); log.push(view(s.root)); s.root.querySelector('[data-go]').click(); await wait(); log.push(view(s.root)); s.root.remove();
      s = await open('?mode=signIn&oobCode=z'); log.push(view(s.root)); s.root.remove();
      // nothing clipped or tiny on the reset form
      s = await open('?mode=resetPassword&oobCode=r2'); const sz = [...s.root.querySelectorAll('h1,p,button,input,label span')].filter((e) => e.offsetParent).map((e) => [parseFloat(getComputedStyle(e).fontSize), e.scrollWidth <= e.clientWidth + 1 || e.tagName === 'INPUT']);
      log.push(sz.every(([px, fits]) => px >= 13 && fits), document.documentElement.scrollWidth <= innerWidth); s.root.remove();
      return { log, calls };
    });
    const L = out.log, C = 'Continue to Wrenna', S = 'Go to sign in';
    const H = 'http://hub.test/app/index.html'; A.equal(L[0], JSON.stringify([{ mode: 'verifyEmail', code: 'abc', next: 'x' }, null, H, 'http://hub.test/app/training/', H, H, H]), 'only this site, only the app\'s own pages');
    A.deepEqual(L[1], ['Email confirmed', 'Thank you. Everything in Wrenna is ready for you.', C, '']); A.equal(L[2], 1);
    A.equal(L[3], JSON.stringify({ done: true }), 'a continueUrl on another site is ignored');
    A.deepEqual(L[4], ['This link did not work', 'This link has expired. Ask for a new one.', S, '']);
    A.deepEqual(L[5], ['Email changed', 'Sign in again with your new email.', S, '']);
    A.deepEqual(L[6], ['Choose a new password', 'For sam@example.test', 'new-password', 10, 'sam@example.test', 'username']);
    A.equal(L[7], 'Use at least 10 characters for the password.');
    A.deepEqual(L[8], ['Password changed', 'Sign in with your new password. Other devices will ask you to sign in again.', S, '']);
    A.deepEqual(L[9], ['This link did not work', 'This link has already been used or is not complete. Ask for a new one.', S, '']);
    A.deepEqual(L[10], ['Your email is back', 'Your account uses old@example.test again. If you did not ask for the change, reset your password now.', 'Reset my password', '']);
    A.deepEqual(L[11], ['Check your inbox', 'We sent a link to reset your password.', C, '']);
    A.deepEqual(L[12], ['This link is not for this page', 'Open Wrenna and try again from there.', C, '']);
    A.equal(L[13], true, 'text 13 px or more, nothing clipped'); A.equal(L[14], true, 'no sideways scroll');
    A.deepEqual(out.calls, [['apply', 'good'], ['apply', 'old'], ['apply', 'good2'], ['signout'], ['reset', 'r1', 'a-new-pass-1'], ['apply', 'rec'], ['signout'], ['send', 'old@example.test']], 'a change or undo of email signs this browser out');
    // the sign-up form: the password rule before anything is sent, and what password managers need
    const su = await p.evaluate(async () => {
      const { signInScreen } = await import('/doors/signin.js'); const root = document.createElement('div'); document.body.append(root); let ups = 0;
      signInScreen({ root, identity: { signIn: async () => ({}), signUp: async () => { ups++; } }, screen: 'create', signupOpen: () => true });
      const f = root.querySelector('form'); const out = [f.email.autocomplete, f.email.getAttribute('inputmode'), f.password.autocomplete, f.password.minLength, f.password.placeholder, f.birthDate.autocomplete, f.birthDate.getAttribute('aria-label')];
      f.email.value = 'a@example.test'; f.password.value = 'nine-char'; f.birthDate.value = '1990-01-01'; for (const n of ['terms', 'notMedical', 'healthData']) f[n].checked = true;
      f.requestSubmit(); await new Promise((res) => setTimeout(res, 30)); out.push(root.querySelector('[data-err]').textContent, ups);
      root.querySelector('[data-mode]').click(); out.push(f.password.autocomplete, f.password.hasAttribute('minlength'), f.password.placeholder); root.remove(); return out;
    });
    A.deepEqual(su, ['username', 'email', 'new-password', 10, 'At least 10 characters', 'bday', 'Born, date of birth', 'Use at least 10 characters for the password.', 0, 'current-password', false, 'Required']);
    // after "Email changed", "Go to sign in" opens the page fresh (no code in the address; this browser is signed out)
    await p.evaluate(async () => { window.__mark = 1; const { actionScreen } = await import('/doors/auth-action.js'); history.replaceState(null, '', '/app/index.html?mode=verifyAndChangeEmail&oobCode=g3');
      const root = document.createElement('div'); document.body.append(root); actionScreen({ win: window, root, auth: { applyCode: async () => {}, signOut: async () => {} } }); await new Promise((res) => setTimeout(res, 60)); root.querySelector('[data-go]').click(); });
    await p.waitForLoadState('load'); await p.waitForTimeout(500);
    A.deepEqual(await p.evaluate(() => [location.pathname + location.search, typeof window.__mark]), ['/app/index.html', 'undefined'], 'a fresh page, no code in the address');
    A.deepEqual(r.errs, [], 'no page errors');
    console.log(`PASS auth action page + sign-up password rule at ${width}`, JSON.stringify(L.slice(1, 3)));
    await r.b.close();
  }
})().catch((e) => { console.log('FAIL', e.message.split('\n').slice(0, 6).join(' | ')); process.exit(1); });
