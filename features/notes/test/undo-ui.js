// Real browser, made-up data: Undo after making a group and after joining one, and Undo of a lock once the locked notes have closed again.
// locking needs the browser's crypto, which only a secure page has: the test address is told to count as one
const { chromium } = require('playwright'), launch = chromium.launch.bind(chromium);
chromium.launch = (o) => launch({ ...o, channel: 'chromium', args: ['--unsafely-treat-insecure-origin-as-secure=http://hub.test'] });
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
const sheet = '.sheet.wsheet:not(.is-leaving)';
(async () => {
  for (const W of [390, 1440]) {
    const lap = W > 700;
    const { b, p, errs } = await srv({ page: `features/notes/dev.html?widgets=notes:L&keys=1${lap ? '&lap=1' : ''}`, viewport: { width: W, height: 900 }, touch: !lap, wait: 1500 });
    try {
      await p.waitForFunction(() => window.__notes, null, { timeout: 20000 });
      const toasts = () => p.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.innerText.replace(/\s+/g, ' ')).join(' | '));
      const calls = () => p.evaluate(() => (globalThis.__circleCalls || []).join(', '));
      const undo = async (label) => { const t = p.locator(`.toast:not(.is-leaving):has-text("${label}")`).last(); await t.waitFor({ timeout: 8000 }); await t.locator('button:has-text("Undo")').click(); await p.waitForTimeout(900); };
      const id = await p.evaluate(async () => (await window.__notes.engine.newList({ title: 'Secret plan', type: 'note', html: '<div>made up</div>' })).ids.find((x) => window.__notes.engine.headOf(x)));
      await p.evaluate((x) => window.__notes.widget.show('share', { id: x }), id);
      await p.fill(`${sheet} [aria-label="Name a new group"]`, 'Book club'); await p.click(`${sheet} [aria-label="Make the group"]`);
      await undo('Group made'); ok(`${W}: Undo after making a group closes that group`, /create, close c2/.test(await calls()), await calls());
      await p.evaluate((x) => window.__notes.widget.show('share', { id: x }), id);
      await p.fill(`${sheet} [aria-label="Invite code"]`, 'ABCDE12345'); await p.click(`${sheet} [aria-label="Join"]`);
      await p.click(`${sheet} [data-act="nt.joingo"]`);
      await undo('Joined'); ok(`${W}: Undo after joining leaves that group`, /accept, leave c3/.test(await calls()), await calls());
      // lock, let the locked notes close (as the timer does), then press Undo
      await p.evaluate(async () => { const e = window.__notes.engine, r = await e.lockSetup('made up passcode'); if (!r.ok) throw new Error('lock setup: ' + r.message); await e.confirmRecovery(r.recoveryKey); if (!e.lockStatus().recoveryConfirmed) throw new Error('recovery key not confirmed'); });
      await p.evaluate((x) => window.__notes.widget.show('lock', { id: x }), id);
      await p.click(`${sheet} [data-act="nt.locknote|${id}"]`);
      await p.locator('.toast:has-text("Undo")').last().waitFor({ timeout: 8000 });
      await p.evaluate(() => window.__notes.engine.lockNow());
      await p.locator('.toast button:has-text("Undo")').last().click(); await p.waitForTimeout(900);
      ok(`${W}: Undo after the locked notes closed says to unlock first`, /Unlock your locked notes first\./.test(await toasts()), await toasts());
      ok(`${W}: the note is still locked`, await p.evaluate((x) => window.__notes.engine.headOf(x).locked === true || !!window.__notes.engine.headOf(x).locked, id));
      ok(`${W}: no page errors`, !errs.length, errs.slice(0, 3).join('; '));
    } catch (e) { ok(`${W}: run`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log('undo-ui TOTAL FAIL ' + fails); process.exit(fails ? 1 : 0);
})();
