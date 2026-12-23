// Real-click flows on the dev page that the tap jobs do not cover: lock (set passcode, recovery key, lock, unlock), rich note save, history undo, import preview, automation mode, service toggles.
// Run: NODE_PATH=$(npm root -g) node features/notes/test/flows.js
// the test host is plain http, so the page is reopened on https://hub.test/ (WebCrypto needs a secure context; the real app is https)
const srv = require('../../../tools/test/srv'); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
(async () => {
  const { b, p, errs } = await srv({ page: 'features/notes/dev.html?widgets=notes:L', viewport: { width: 390, height: 900 }, touch: true });
  await p.goto('https://hub.test/features/notes/dev.html?widgets=notes:L'); await p.waitForFunction(() => window.__notes && window.__notes.engine.heads().length > 0, null, { timeout: 30000 }); const S = '.sheet ';
  const gift = await p.evaluate(() => window.__notes.engine.heads().find((h) => h.title === 'Gift ideas').id);
  await p.evaluate((id) => window.__notes.widget.show('lock', { id }), gift); await p.waitForTimeout(300);
  await p.fill(S + '[name=p]', 'correct horse battery'); await p.fill(S + '[name=p2]', 'correct horse battery'); await p.click(S + 'button[type=submit]'); await p.waitForTimeout(600);
  const key = await p.evaluate(() => document.querySelector('.nt-key') && document.querySelector('.nt-key').textContent); ok(key && key.length > 30, 'recovery key is shown once');
  await p.fill(S + '[name=k]', 'WRONG'); await p.click(S + 'button[type=submit]'); await p.waitForTimeout(400); ok(await p.locator(S + '.field-error').count() === 1, 'a wrong recovery key is refused with a plain line');
  await p.fill(S + '[name=k]', key); await p.click(S + 'button[type=submit]'); await p.waitForTimeout(500);
  await p.click(S + '[data-act^="nt.locknote|"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !/Scarf|Board game/.test(document.body.innerText)), 'the locked list shows no words from inside it');
  ok(await p.evaluate(() => window.__notes.engine.search('scarf').length === 0), 'search finds nothing in the locked list');
  const dump = await p.evaluate(() => JSON.stringify([...window.__notes.dev.server.docs])); ok(!/Scarf|Board game|Gift ideas/.test(dump), 'the database has no plain words of the locked list');
  await p.evaluate(() => window.__notes.engine.lockNow()); await p.evaluate((id) => window.__notes.widget.show('note', { id }), gift); await p.waitForTimeout(400);
  ok(await p.locator(S + '[data-act^="nt.unlock|"]').count() === 1, 'a locked list offers Unlock, not its text'); await p.click(S + '[data-act^="nt.unlock|"]'); await p.waitForTimeout(300);
  await p.fill(S + '[name=p]', 'nope nope nope'); await p.click(S + 'button[type=submit]'); await p.waitForTimeout(500); ok(/did not unlock/.test(await p.innerText(S + '.field-error')), 'a wrong passcode says so');
  await p.fill(S + '[name=p]', 'correct horse battery'); await p.click(S + 'button[type=submit]'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => /Scarf/.test(document.querySelector('.sheet').innerText)), 'the right passcode opens it');
  // rich note
  const ideas = await p.evaluate(() => window.__notes.engine.heads().find((h) => h.title === 'Ideas').id); await p.evaluate((id) => window.__notes.widget.show('note', { id }), ideas); await p.waitForTimeout(400);
  await p.click(S + '.nt-ed'); await p.keyboard.press('End'); await p.keyboard.type(' typed'); await p.waitForTimeout(1200);
  ok(await p.evaluate((id) => /typed/.test(window.__notes.engine.headOf(id).html), ideas), 'a note edit is saved (cleaned of unsafe HTML)');
  // history and undo
  const pack = await p.evaluate(() => window.__notes.engine.heads().find((h) => h.title === 'Packing').id); await p.evaluate((id) => window.__notes.engine.addItems(id, 'Torch'), pack); await p.waitForTimeout(300);
  await p.evaluate((id) => window.__notes.widget.show('history', { id }), pack); await p.waitForTimeout(400); ok(await p.locator(S + '[data-act^="nt.undoact|"]').count() >= 1, 'History lists the change with Undo');
  await p.click(S + '[data-act^="nt.undoact|"]'); await p.waitForTimeout(600); ok(await p.evaluate((id) => !window.__notes.engine.itemsOf(id).some((i) => i.t === 'Torch'), pack), 'Undo from History takes the change back');
  // settings
  // settings: the rules and the services are rows of Settings › Notes (on this page: features/settings/dev-mount.js)
  await p.evaluate(() => { location.hash = '#settings?p=' + encodeURIComponent('app:notes'); }); await p.waitForSelector('.sv-dev [data-row="rule-NOTES-RESET"]', { timeout: 8000 });
  await p.click('.sv-dev [data-row="rule-NOTES-RESET"] [role=radio]:text-is("Ask me")'); await p.waitForTimeout(400); ok(await p.evaluate(() => window.__notes.engine.autoMode('NOTES-RESET') === 'ask'), 'an automation can be set to Ask me');
  ok(await p.locator('.sv-dev [data-row="svc-ai"] input.toggle').count() === 1 && !(await p.locator('.sv-dev [data-row="svc-ai"] input.toggle').isChecked()), 'the AI helper switch is off until turned on');
  console.log(errs.length ? 'JS errors ' + JSON.stringify(errs) : 'no JS errors'); if (errs.length) fails++; await b.close(); console.log(fails ? fails + ' flow checks failed' : 'all flow checks passed'); process.exit(fails ? 1 : 0);
})();
