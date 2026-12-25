// Launch platform checks in a browser (doors/signin.js, doors/account.js, app/legal/*.html): NODE_PATH=$(npm root -g) node tools/test/launch-platform.js
//   1 sign-up asks for the date of birth and three separate, unticked boxes; under 18 makes no account; every box is needed; the rows hidden in sign-in
//     and reset really are hidden (display none); the legal links resolve
//   2 the "Check your inbox" banner draws with kit parts, is readable and inside the screen at 390 and 1440
//   3 each legal page: draft notice, no sideways scroll, no clipped text, links between pages, no page errors, at 390 and 1440 (and Larger text)
// Fonts: the workspace has fallback fonts only; the real-font run is on GitHub (tools/ci/submit.js).
const srv = require('./srv'); const A = require('assert/strict');
const PAGES = ['terms', 'privacy', 'health-disclaimer', 'refunds', 'cookies', 'accessibility'];
(async () => {
  const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
  for (const width of [390, 1440]) {
    const r = await srv({ page: 'app/index.html?seed=0', viewport: { width, height: 860 }, wait: 1200 }), p = r.p;
    const out = await p.evaluate(async () => {
      const { signInScreen } = await import('/doors/signin.js'); document.body.innerHTML = '<div id="si"></div>'; const root = document.getElementById('si');
      const calls = []; const identity = { signIn: async () => ({}), signUp: async (x) => { calls.push(x); if (x.birthDate === '2011-01-01') throw Object.assign(new Error('x'), { code: 'account/too-young' }); return { uid: 'u' }; } };
      signInScreen({ root, identity, signupOpen: () => true }); const f = root.querySelector('form'), e0 = root.querySelector('[data-err]'), err = () => (root.contains(e0) ? e0.textContent : '');
      const shown = (sel) => [...root.querySelectorAll(sel)].map((e) => getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0);
      const log = { signInHidden: shown('[data-create]'), boxes: f.querySelectorAll('input[type=checkbox]').length, ticked: [...f.querySelectorAll('input[type=checkbox]')].some((b) => b.checked) };
      root.querySelector('[data-forgot]').click(); log.resetPwShown = shown('[name=password]')[0]; root.querySelector('[data-mode]').click();
      root.querySelector('[data-mode]').click(); log.createShown = shown('[data-create]'); log.title = root.querySelector('h1').textContent;
      const links = [...root.querySelectorAll('a[href*="/app/legal/"]')].map((a) => a.getAttribute('href'));
      const go = async (dob, boxes) => { f.email.value = 'a@example.test'; f.password.value = 'longenough1'; f.birthDate.value = dob; for (const b of f.querySelectorAll('input[type=checkbox]')) b.checked = boxes; f.requestSubmit(); await new Promise((s) => setTimeout(s, 40)); return err(); };
      log.noDob = await go('', true); log.noBoxes = await go('1990-01-01', false); log.young = await go('2011-01-01', true); log.youngAgain = await go('1990-01-01', true);
      sessionStorage.removeItem('hub.ageStop'); log.ok = await go('1990-01-01', true); log.calls = calls.map((c) => [c.birthDate, c.accept]);
      log.links = await Promise.all([...new Set(links)].map(async (h) => (await fetch(h)).status));
      // the banner
      const { verifyBanner } = await import('/doors/account.js'); const { setIconBase } = await import('/core/ui/icon.js'); setIconBase('/design/kit/icons.svg');
      document.body.innerHTML = ''; const b = verifyBanner({ win: window, identity: { emailVerified: () => false } }); b.show();
      const box = b.el.getBoundingClientRect(); const t = b.el.querySelector('.notice-title'); const cs = getComputedStyle(t);
      log.banner = { inside: box.left >= 0 && box.right <= innerWidth && box.top >= 0, title: t.textContent, size: parseFloat(cs.fontSize), buttons: [...b.el.querySelectorAll('button')].map((x) => [x.textContent || x.getAttribute('aria-label'), Math.round(x.getBoundingClientRect().height)]) };
      return log;
    });
    const w = `@${width}`;
    ok(out.signInHidden.every((x) => !x), `sign-in mode hides the date of birth and the boxes ${w}`);
    ok(out.resetPwShown === false, `reset mode really hides the password row ${w}`);
    ok(out.createShown.every(Boolean) && out.title === 'Create your account', `create mode shows the date of birth and the boxes ${w}`);
    ok(out.boxes === 3 && !out.ticked, `three separate boxes, none ticked ${w}`);
    ok(out.noDob === 'Enter your date of birth.' && out.noBoxes === 'Tick each box to create your account.', `date of birth and every box needed ${w}`);
    ok(/for adults \(18 and over\), so no account was made/.test(out.young) && out.youngAgain === out.young, `under 18: no account, and this tab does not offer it again ${w}`);
    ok(out.ok === '' && out.calls.length === 2 && out.calls[1][0] === '1990-01-01' && Object.values(out.calls[1][1]).every(Boolean) && Object.keys(out.calls[1][1]).length === 4, `an adult with every box signs up (${JSON.stringify(out.calls)}) ${w}`);
    ok(out.links.length >= 5 && out.links.every((s) => s === 200), `legal links resolve (${out.links}) ${w}`);
    ok(out.banner.inside && out.banner.title === 'Check your inbox to finish setting up' && out.banner.size >= 15 && out.banner.buttons.every(([, h]) => h >= 44), `banner inside the screen, readable, 44 px targets ${JSON.stringify(out.banner)} ${w}`);
    ok(r.errs.length === 0, `no page errors ${r.errs.join(' | ')} ${w}`);
    for (const larger of [false, true]) for (const slug of PAGES) {
      await p.goto(`http://hub.test/app/legal/${slug}.html`); await p.waitForTimeout(150);
      if (larger) await p.evaluate(() => document.documentElement.setAttribute('data-text-size', 'large'));
      const c = await p.evaluate(() => {
        const over = document.documentElement.scrollWidth > innerWidth + 1;
        const clipped = [...document.querySelectorAll('p,li,td,th,h1,h2,a')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'hidden').length;
        const small = [...document.querySelectorAll('p,li,a,td')].filter((e) => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 13).length;
        return { over, clipped, small, draft: /DRAFT — for lawyer review/.test(document.body.textContent), nav: document.querySelectorAll('nav[aria-label="Legal pages"] a').length, h1: document.querySelector('h1').textContent };
      });
      ok(!c.over && !c.clipped && !c.small && c.draft && c.nav === 6, `${slug}${larger ? ' (larger text)' : ''}: draft notice, no sideways scroll or clipping, text 13 px or more, 6 links ${JSON.stringify(c)} ${w}`);
    }
    ok(r.errs.length === 0, `legal pages: no page errors ${w}`);
    await r.b.close();
  }
  if (fails.length) { console.log(`FAIL ${fails.length}`); process.exit(1); } console.log('PASS all');
})().catch((e) => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
