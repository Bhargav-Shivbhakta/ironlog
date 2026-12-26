#!/usr/bin/env node
// The admin site refuses to run inside a frame (release hardening 2026-12-26: clickjacking where no frame-ancestors header is sent, e.g.
// GitHub Pages). Opened directly it starts as usual; framed by another page it shows one line and no form or button.
//   node tools/test/admin-frame.js      (bash tools/ci/lock.sh node tools/test/admin-frame.js on the shared workspace)
const srv = require('./srv');
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d))); };
(async () => {
  const s = await srv({ page: 'index.html', viewport: { width: 1440, height: 900 }, wait: 100 }), p = s.p;
  try {
    await p.goto('https://hub.test/admin/index.html?demo'); await p.waitForSelector('#adm-root form, #adm-root nav, #adm-root [data-page]', { timeout: 10000 });
    check(!/own tab/.test(await p.locator('#adm-root').innerText()), 'opened directly: the admin site starts');
    await p.goto('https://hub.test/index.html');
    await p.evaluate(() => new Promise((ok) => { const f = document.createElement('iframe'); f.id = 'probe'; f.style.cssText = 'width:900px;height:600px'; f.onload = () => setTimeout(ok, 1500); f.src = '/admin/index.html?demo'; document.body.append(f); }));
    const inner = await p.frameLocator('#probe').locator('#adm-root').innerText({ timeout: 8000 });
    const controls = await p.frameLocator('#probe').locator('#adm-root button, #adm-root input').count();
    check(/Open the admin site in its own tab/.test(inner), 'framed: says to open it in its own tab', inner.slice(0, 80));
    check(controls === 0, 'framed: no form, no button to click through', controls);
  } catch (e) { check(false, 'admin frame probe', e.message.split('\n')[0]); }
  await s.b.close();
  console.log(bad ? bad + ' FAIL' : 'all pass'); process.exit(bad ? 1 : 0);
})();
