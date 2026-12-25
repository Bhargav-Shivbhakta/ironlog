// The app's create screen while sign-up is closed (coming soon, CEO 2026-12-25): doors/signin.js with ?screen=create at 390 and 1440, light
// and dark. Checks: "<name> opens soon", one line, the waitlist link (to the landing's form), "I already have an account" back to Sign in,
// no create form, text at least 15 px and 4.5:1, targets at least 44 px, inside the screen, no page error. Screenshots with --shots DIR.
//   NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/signin-soon.js [--shots DIR]
const srv = require('./srv'); const fs = require('fs');
const i = process.argv.indexOf('--shots'), SHOTS = i < 0 ? '' : process.argv[i + 1]; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
(async () => {
  let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  for (const theme of ['light', 'dark']) for (const width of [390, 1440]) {
    const r = await srv({ page: 'app/index.html?seed=0', viewport: { width, height: width < 700 ? 844 : 900 }, wait: 1500 }), p = r.p, tag = `@${width} ${theme}`;
    const out = await p.evaluate(async (theme) => {
      document.documentElement.dataset.theme = theme;
      const { signInScreen } = await import('/doors/signin.js'); document.body.innerHTML = '<div id="si"></div>'; const root = document.getElementById('si');
      let ups = 0; signInScreen({ root, identity: { signIn: async () => ({}), signUp: async () => { ups++; } }, screen: 'create', signupOpen: () => Promise.resolve(false) });
      await new Promise((res) => setTimeout(res, 300));
      const vis = (e) => !!e && !e.closest('[hidden]') && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
      const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
      const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; if (!/rgba\(.*, 0\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
      const ratio = (e) => { const a = lum(getComputedStyle(e).color), b = lum(bgOf(e)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
      const soon = root.querySelector('[data-soon]'), link = soon.querySelector('a'), back = root.querySelector('[data-mode]');
      const texts = [soon.querySelector('h2'), soon.querySelector('p'), link, back].map((e) => ({ t: e.textContent.trim(), px: parseFloat(getComputedStyle(e).fontSize), cr: +ratio(e).toFixed(2), h: e.getBoundingClientRect().height, inside: e.getBoundingClientRect().right <= innerWidth && e.getBoundingClientRect().left >= 0 }));
      const res = { texts, soonShown: vis(soon), formShown: vis(root.querySelector('form')), dob: vis(root.querySelector('[name=birthDate]')), href: link.getAttribute('href'), h1: root.querySelector('h1').textContent, ups };
      return res;
    }, theme);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/app-create-${width}-${theme}.png` });
    const t = out.texts;
    ok(out.soonShown && !out.formShown && !out.dob && out.ups === 0, `${tag}: opens soon shown, no create form, nothing sent`);
    ok(t[0].t === 'Wrenna opens soon' && /^Join the waitlist and we’ll tell you the day it opens\.$/.test(t[1].t) && t[2].t === 'Join the waitlist' && t[3].t === 'I already have an account', `${tag}: ${t.map((x) => x.t).join(' / ')}`);
    ok(/\/site\/#signup$/.test(out.href), `${tag}: the waitlist link goes to the landing's form (${out.href})`);
    ok(t.every((x) => x.px >= 15 && x.cr >= 4.5 && x.inside), `${tag}: text size and contrast ${JSON.stringify(t.map((x) => [x.px, x.cr]))}`);
    ok(t[2].h >= 44 && t[3].h >= 44, `${tag}: targets ${t[2].h} and ${t[3].h} px high`);
    // back to Sign in
    const back = await p.evaluate(() => { document.querySelector('[data-mode]').click(); return [document.querySelector('h1').textContent, !document.querySelector('form').hidden, document.querySelector('[data-soon]').hidden]; });
    ok(back[0] === 'Sign in' && back[1] && back[2], `${tag}: "I already have an account" goes back to Sign in`);
    ok(!r.errs.length, `${tag}: no page errors ${r.errs.join(' | ')}`);
    await r.b.close();
  }
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
