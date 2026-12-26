// Sign out with changes not yet sent (doors/unsent.js, doors/session.js; docs/ACCOUNTS.md §5), the real dialog at 390 and 1440: the question
// and its two buttons, Escape waits (the sign-out goes on only once the changes are sent), "Sign out and lose them" goes on at once; no unsent
// changes, no question. NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/test/signout-unsent.js
const srv = require('./srv'); const A = require('assert/strict');
(async () => {
  for (const width of [390, 1440]) {
    const r = await srv({ page: 'app/index.html?seed=0', viewport: { width, height: 860 }, wait: 1500 }), p = r.p;
    await p.evaluate(async () => {
      const { signOut } = await import('/doors/session.js');
      const mk = (unsent) => { const s = { log: [], unsent }; let release; s.sentP = new Promise((res) => { release = res; }); s.release = () => { s.unsent = false; release(); };
        s.identity = { unsentChanges: async () => s.unsent, waitUntilSent: () => s.sentP, signOut: async () => { s.log.push('signed out'); } }; return s; };
      const run = (s) => signOut({ win: { document: { getElementById: () => ({ removeAttribute() {} }) }, location: { reload() {} } }, writer: null, identity: s.identity, kv: { keys: async () => [], del: async () => {} }, ls: null, setOwner: () => {} }).catch((e) => s.log.push('err ' + e.message));
      window.__u = { mk, run };
    });
    // 1. unsent: the question; Escape waits; nothing is signed out until the changes are sent
    await p.evaluate(() => { window.__a = window.__u.mk(true); window.__u.run(window.__a); });
    await p.waitForSelector('dialog[open]');
    const q = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return [d.querySelector('h3').textContent, d.querySelector('p').textContent, ...[...d.querySelectorAll('button')].map((b) => b.textContent)]; });
    A.deepEqual(q, ['Changes not sent yet', 'You have changes that haven’t synced. Stay signed in until they’re sent?', 'Yes, wait', 'Sign out and lose them']);
    await p.screenshot({ path: `/tmp/unsent-${width}.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const waiting = await p.evaluate(() => [window.__a.log.slice(), !!document.querySelector('dialog[open]'), document.querySelector('.toast-layer')?.textContent || '']);
    A.deepEqual(waiting.slice(0, 2), [[], false], 'not signed out while changes wait'); A.match(waiting[2], /Sending your changes/);
    await p.evaluate(() => window.__a.release()); await p.waitForTimeout(200);
    A.deepEqual((await p.evaluate(() => window.__a.log))[0], 'signed out', 'signed out once sent');
    // 2. lose them: signed out at once, though nothing was sent
    await p.evaluate(() => { window.__b = window.__u.mk(true); window.__u.run(window.__b); });
    await p.waitForSelector('dialog[open]'); await p.click('dialog[open] button.btn--danger'); await p.waitForTimeout(200);
    A.equal((await p.evaluate(() => window.__b.log))[0], 'signed out');
    // 3. nothing unsent: no question
    await p.evaluate(() => { window.__c = window.__u.mk(false); window.__u.run(window.__c); }); await p.waitForTimeout(200);
    A.deepEqual(await p.evaluate(() => [window.__c.log[0], !!document.querySelector('dialog[open]')]), ['signed out', false]);
    A.deepEqual(r.errs, [], 'no page errors');
    console.log(`PASS sign out with unsent changes at ${width}`); await r.b.close();
  }
})().catch((e) => { console.log('FAIL', e.message.split('\n').slice(0, 6).join(' | ')); process.exit(1); });
