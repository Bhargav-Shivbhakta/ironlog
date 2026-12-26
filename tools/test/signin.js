// The sign-in screen of the Firebase build (doors/signin.js) with a fake identity: validation, a refused password, a network error, then success. NODE_PATH=$(npm root -g) node tools/test/signin.js
const srv = require('./srv'); const A = require('assert/strict');
(async () => {
  const r = await srv({ page: 'app/index.html?seed=0', viewport: { width: 390, height: 800 }, wait: 1500 }), p = r.p;
  const out = await p.evaluate(async () => {
    const { signInScreen } = await import('/doors/signin.js'); const root = document.createElement('div'); document.body.append(root);
    let n = 0; const identity = { signIn: async ({ email, password }) => { n++; if (n === 1) throw Object.assign(new Error('x'), { code: 'auth/wrong-password' }); if (n === 2) throw Object.assign(new Error('x'), { code: 'unavailable' }); return { uid: 'u' }; } };
    const done = signInScreen({ root, identity }); const f = root.querySelector('form'), err = root.querySelector('[data-err]'), log = [];
    const submit = async (e, pw) => { f.email.value = e; f.password.value = pw; f.requestSubmit(); await new Promise((r) => setTimeout(r, 30)); log.push(err.textContent); };
    await submit('', ''); await submit('a@x.test', 'bad'); await submit('a@x.test', 'bad'); await submit('a@x.test', 'good'); await done; log.push(root.innerHTML === '' ? 'closed' : 'open');
    return { log, size: [...root.querySelectorAll('input,button')].length };
  });
  A.deepEqual(out.log, ['Enter your email and password.', 'That email and password don’t match. Check them, or reset your password.', 'No connection. Try again when you are online.', 'No connection. Try again when you are online.', 'closed'].map((x, i) => (i === 3 ? 'No connection. Try again when you are online.' : x)).slice(0, 3).concat(['No connection. Try again when you are online.', 'closed']).slice(0, 5), JSON.stringify(out.log));
  console.log('PASS sign-in screen', JSON.stringify(out.log));
  // Forgot password: the email only; the same neutral answer for a known and an unknown address; a malformed one and no connection are told
  const rs = await p.evaluate(async () => {
    const { signInScreen } = await import('/doors/signin.js'); const root = document.createElement('div'); document.body.append(root);
    const sent = []; const identity = { signIn: async () => ({}), resetPassword: async (email) => { if (email === 'offline@x.test') throw Object.assign(new Error('x'), { code: 'auth/network-request-failed' }); if (!email.includes('.')) throw Object.assign(new Error('x'), { code: 'auth/invalid-email' }); sent.push(email); return { sent: true }; } };
    signInScreen({ root, identity }); root.querySelector('[data-forgot]').click();
    const f = root.querySelector('form'), err = root.querySelector('[data-err]'), log = [root.querySelector('h1').textContent, f.querySelector('[type=submit]').textContent, f.password.closest('label').hidden];
    const send = async (e) => { f.email.value = e; f.requestSubmit(); await new Promise((r) => setTimeout(r, 30)); log.push(err.textContent); };
    await send(''); await send('alex@example.test'); await send('nobody@example.test'); await send('alex@example'); await send('offline@x.test');
    root.querySelector('[data-mode]').click(); log.push(root.querySelector('h1').textContent, f.password.closest('label').hidden);
    return { log, sent };
  });
  const NEUTRAL = 'If an account uses this email, a link to reset the password is on its way. Check your inbox.';
  A.deepEqual(rs.log, ['Reset your password', 'Send reset link', true, 'Enter your email.', NEUTRAL, NEUTRAL, 'That email address is not complete.', 'No connection. Try again when you are online.', 'Sign in', false], JSON.stringify(rs.log));
  console.log('PASS forgot password', JSON.stringify(rs.log));
  // the landing's links: ?screen=create opens on Create your account, ?screen=signin (or nothing) on Sign in; the switch still goes both ways
  const sc = await p.evaluate(async () => {
    const { signInScreen, screenOf } = await import('/doors/signin.js'); const out = [screenOf('?screen=create'), screenOf('?screen=signin'), screenOf(''), screenOf('?screen=x')];
    for (const screen of ['create', 'signin']) { const root = document.createElement('div'); document.body.append(root); signInScreen({ root, identity: { signIn: async () => ({}) }, screen, signupOpen: () => true });
      out.push(root.querySelector('h1').textContent, root.querySelector('[type=submit]').textContent, root.querySelector('[name=birthDate]').closest('label').hidden);
      root.querySelector('[data-mode]').click(); out.push(root.querySelector('h1').textContent); root.remove(); }
    return out;
  });
  A.deepEqual(sc, ['create', 'signin', 'signin', 'signin', 'Create your account', 'Create account', false, 'Sign in', 'Sign in', 'Sign in', true, 'Create your account'], JSON.stringify(sc));
  console.log('PASS ?screen=create / ?screen=signin', JSON.stringify(sc));
  // coming soon (CEO 2026-12-25): sign-up closed (the default: no answer, a promise, false). ?screen=create and "Create an account" show
  // "<name> opens soon" and the waitlist link, never the form; "I already have an account" goes back; signUp is never called
  const soon = await p.evaluate(async () => {
    const { signInScreen } = await import('/doors/signin.js'); const out = [];
    const vis = (root, sel) => { const e = root.querySelector(sel); return !!e && !e.closest('[hidden]') && getComputedStyle(e).display !== 'none'; };
    for (const [screen, answer] of [['create', () => false], ['create', () => Promise.resolve(false)], ['signin', () => false], ['create', undefined]]) {
      const root = document.createElement('div'); document.body.append(root); let ups = 0;
      signInScreen({ root, identity: { signIn: async () => ({}), signUp: async () => { ups++; } }, screen, ...(answer ? { signupOpen: answer } : {}) });
      await new Promise((r) => setTimeout(r, 50));
      if (screen === 'signin') { root.querySelector('[data-mode]').click(); await new Promise((r) => setTimeout(r, 30)); }
      const a = root.querySelector('[data-soon] a');
      out.push([root.querySelector('[data-soon] h2').textContent, vis(root, '[data-soon]'), vis(root, 'form'), vis(root, '[name=birthDate]'), new URL(a.href).pathname + new URL(a.href).hash, root.querySelector('[data-mode]').textContent]);
      root.querySelector('[data-mode]').click(); out.push([root.querySelector('h1').textContent, vis(root, 'form'), vis(root, '[data-soon]'), ups]); root.remove();
    }
    // open later: the promise says true, the create form takes over
    const root = document.createElement('div'); document.body.append(root);
    signInScreen({ root, identity: { signIn: async () => ({}) }, screen: 'create', signupOpen: () => new Promise((r) => setTimeout(() => r(true), 40)) });
    await new Promise((r) => setTimeout(r, 120)); out.push([root.querySelector('h1').textContent, root.querySelector('[data-soon]').hidden, root.querySelector('form').hidden]);
    return out;
  });
  const SOON = ['Wrenna opens soon', true, false, false, '/site/#signup', 'I already have an account'], BACK = ['Sign in', true, false, 0];
  A.deepEqual(soon, [SOON, BACK, SOON, BACK, SOON, BACK, SOON, BACK, ['Create your account', true, false]], JSON.stringify(soon));
  console.log('PASS sign-up closed: opens soon + waitlist link', JSON.stringify(soon[0])); await r.b.close();
})().catch((e) => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
