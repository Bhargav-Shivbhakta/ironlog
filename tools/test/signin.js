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
  A.deepEqual(out.log, ['Enter your email and password.', 'That email and password do not match.', 'No connection. Try again when you are online.', 'No connection. Try again when you are online.', 'closed'].map((x, i) => (i === 3 ? 'No connection. Try again when you are online.' : x)).slice(0, 3).concat(['No connection. Try again when you are online.', 'closed']).slice(0, 5), JSON.stringify(out.log));
  console.log('PASS sign-in screen', JSON.stringify(out.log)); await r.b.close();
})().catch((e) => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
