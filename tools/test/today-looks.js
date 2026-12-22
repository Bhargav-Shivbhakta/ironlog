#!/usr/bin/env node
// Today Settings, by real clicks: themes, glass, wallpaper, colours (with and without edit), free-form voice (AI off and on),
// household leave/create/invite/remove/join, the Automations controls, and the saved look before first paint on every door.
//   node tools/test/today-looks.js [--widths 390,1440] [--shots dir]
const fs = require('fs'), zlib = require('zlib'); const { open } = require('./lib/open'); const contrast = require('./lib/contrast'); const srv = require('./srv');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const widths = val('widths', '390,1440').split(',').map(Number), shots = val('shots', process.env.CI_SHOTS || '');
const DOORS = ['', 'budget/', 'chores/', 'diet/', 'grocery/', 'pledge/', 'schedule/', 'skin/', 'todo/', 'training/'];
(async () => {
  let fails = 0;
  const say = (ok, m) => { if (!ok) fails++; console.log((ok ? ' ok  ' : ' FAIL ') + m); };
  for (const W of widths) {
    const r = await open({ page: 'app/index.html', W, larger: false }), p = r.p, tag = String(W);
    await p.waitForTimeout(2500); await r.apply();
    const wait = (n = 700) => p.waitForTimeout(n);
    const shot = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: `${shots}/looks-${n}-${W}.png` }); } };
    const check = async (name) => { await p.mouse.move(0, 0); await wait(500); const c = await contrast(p); say(!c.fails.length, `${tag} ${name}: contrast (${c.total} texts)${c.fails.length ? ' ' + c.fails.slice(0, 4).join('; ') : ''}`); await shot(name.replace(/\W/g, '-')); };
    const go = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await wait(1200); };
    const close = async () => { await p.keyboard.press('Escape'); await wait(); };
    const click = async (sel) => { await p.locator(sel + ':visible').first().click({ timeout: 8000 }); await wait(); };
    const inSheet = (act) => `[role=dialog] [data-act="${act}"]`;
    const sheet = async (act) => { await go('#settings'); await click(`#app-root [data-act="${act}"]`); await wait(600); };
    const toast = () => p.evaluate(() => [...document.querySelectorAll('.toast')].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' / '));
    const look = () => p.evaluate(() => (document.getElementById('hub-look') || {}).textContent || '');
    const step = async (name, f) => { try { await f(); } catch (e) { say(false, `${tag} ${name}: ${e.message.split('\n')[0]}`); await close().catch(() => {}); await close().catch(() => {}); } };

    await step('themes', async () => {
      for (const t of ['midnight', 'sepia', 'p-Teal-light', 'p-Rose-dark', 'glass']) {
        await sheet('set.display'); if (t.startsWith('p-')) await click(inSheet('d.gallery'));
        await click(inSheet('d.tint|' + t)); say((await look()).length > 100, `${tag} theme ${t}: applied`); await check('sheet ' + t); await close();
        await check('settings ' + t); await go('#today'); await check('today ' + t);
      }
      await sheet('set.display');
      await p.locator(inSheet('g.set|c1')).fill('#336699'); await wait(); await p.locator(inSheet('g.set|op')).fill('12'); await wait(); await p.locator(inSheet('g.set|blur')).fill('10'); await wait();
      const g = await p.evaluate(() => JSON.parse(localStorage.getItem('hub.glass'))); say(g.c1 === '#336699' && g.op === 12 && g.blur === 10, `${tag} glass colour, opacity and blur are saved ${JSON.stringify(g)}`);
      await click(inSheet('g.reset')); say(!(await p.evaluate(() => localStorage.getItem('hub.glass'))), `${tag} glass reset`);
      await click(inSheet('d.reset')); say((await look()).indexOf('--color-bg') < 0, `${tag} reset to defaults removes the theme`); await close();
    });
    await step('account keeps the look', async () => {
      await sheet('set.display'); await click(inSheet('d.theme|dark')); await close(); await wait(1500);
      const saved = await p.evaluate(async () => (await window.__hub.store.get({ kind: 'settings', id: 'look' }))?.theme); say(saved === 'dark', `${tag} the theme is saved on the account (${saved})`);
      await sheet('set.display'); await click(inSheet('d.reset')); await close();
    });
    await step('color-scheme follows the theme at once', async () => {
      const cs = () => p.evaluate(() => document.querySelector('meta[name="color-scheme"]').content);
      await sheet('set.display'); await click(inSheet('d.theme|dark')); const dark = await cs(); await click(inSheet('d.theme|light')); const light = await cs(); await close();
      say(dark === 'dark' && light === 'only light', `${tag} color-scheme switches live (${dark}, ${light})`);
    });
    await step('Add reopened under a toast', async () => {
      // the Add sheet has no button in the navigation (DECISIONS 2026-12-22): Ctrl Shift N opens it (Search's "More ways to add" too)
      const add = async () => { await p.keyboard.press('Control+Shift+N'); await p.waitForSelector('.sheet #qa', { timeout: 5000 }); };
      await go('#today'); await add(); await p.locator('#qa').fill('Call the plumber'); await click(inSheet('quick.add')); await wait(800);
      await add(); await p.locator('#qa').fill('Water the ferns'); await wait(300);
      for (const who of ['shared', 'me']) await p.locator(inSheet('quick.who|' + who)).click({ timeout: 3000 });
      say(true, `${tag} Only me and Shared take a tap with a toast just shown`); await p.locator('#qa').fill(''); await close();
    });
    await step('wallpaper', async () => {
      for (const theme of ['light', 'dark']) {
        await sheet('set.display'); await click(inSheet('d.theme|' + theme)); await close();
        await sheet('set.wallpaper'); await click(inSheet('w.pick|tide')); say((await look()).includes('linear-gradient'), `${tag} ${theme} wallpaper preset applied`); await close();
        await check(`settings wallpaper ${theme}`); await go('#today'); await check(`today wallpaper ${theme}`);
      }
      // a made-up photo: hard black and white stripes
      const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 700; const x = c.getContext('2d'); for (let i = 0; i < 900; i += 60) { x.fillStyle = (i / 60) % 2 ? '#000' : '#fff'; x.fillRect(i, 0, 60, 700); } return c.toDataURL('image/png').split(',')[1]; });
      await sheet('set.wallpaper'); await p.locator(inSheet('w.upload')).setInputFiles({ name: 'stripes.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await wait(1500);
      say((await look()).includes('data:image/jpeg'), `${tag} uploaded photo is the wallpaper`); await close(); await check('settings photo');
      await p.reload(); await wait(3000); await r.apply(); say((await look()).includes('data:image/jpeg'), `${tag} photo stays after reload`);
      await sheet('set.wallpaper'); await click(inSheet('w.remove')); say(!(await look()).includes('data:image'), `${tag} photo removed`); await close();
      await sheet('set.display'); await click(inSheet('d.reset')); await close();
    });
    await step('colours', async () => {
      await sheet('set.colours'); await click(inSheet('c.pair|Ocean & Coral'));
      let css = await look(); say(/--color-person-1:#/.test(css) && /--color-person-2:#/.test(css), `${tag} matched pair sets both colours`); await check('colours sheet');
      await p.locator(inSheet('c.hex|theirs')).fill('#7a2c49'); await p.locator(inSheet('c.hex|theirs')).press('Tab'); await wait();
      say((await look()).includes('--color-person-2:#7a2c49'), `${tag} their colour by hex (they gave edit)`);
      await click(inSheet('c.set|mine|#7b52c9')); say((await look()).includes('--color-person-1:#7b52c9'), `${tag} my colour`);
      const may = () => p.evaluate(async () => { const g = (kind, id, owner) => window.__hub.store.get({ kind, id, ...owner }); return [(await g('settings', 'colour-dev-me', { owner: null }))?.partnerMay === true, (await g('shares', 'dailyScores'))?.level || 'none']; });
      await click(inSheet('c.let')); const one = await may(); await click(inSheet('c.let')); const two = await may(); say(one[0] && !two[0] && one[1] === two[1] && one[1] !== 'edit', `${tag} "let them change my colour" sets only my colour switch (${one}; ${two})`); await close();
      await p.goto('http://hub.test/app/index.html?partneredit=0'); await wait(3000); await r.apply(); await sheet('set.colours');
      say(await p.locator(inSheet('c.hex|theirs')).isDisabled() && await p.locator(inSheet('c.hex|mine')).isEnabled(), `${tag} without edit their colour is locked`);
      await check('colours locked'); await close(); await p.goto('http://hub.test/app/index.html'); await wait(3000); await r.apply();
    });
    await step('voice', async () => {
      await sheet('set.voice'); say(await p.locator('[role=dialog]').getByText('AI is off: there is no AI key yet', { exact: false }).count() === 1, `${tag} voice: AI off state with no key`); await check('voice AI off'); await close();
      await p.evaluate(() => { window.__aiCalls = []; window.__hub.call = async (n, d) => { window.__aiCalls.push([n, d]); return { source: 'ai', result: { command: 'add_grocery', args: { title: 'eggs' } } }; }; });
      await sheet('set.voice'); await click(inSheet('v.free')); await p.locator('[data-cmd]').fill('we ran out of eggs'); await click(inSheet('v.typed')); await wait(900);
      say(/eggs added to Grocery/i.test(await toast()), `${tag} voice: free-form sentence added through aiRun (${await toast()})`);
      say(await p.evaluate(() => window.__aiCalls.length === 1 && window.__aiCalls[0][0] === 'aiRun' && !/sk-|apiKey/i.test(JSON.stringify(window.__aiCalls))), `${tag} voice: one aiRun call, no key sent`);
      await p.evaluate(() => { window.__hub.call = async () => ({ source: 'rules', reason: 'feature.off' }); });
      await sheet('set.voice'); await p.locator('[data-cmd]').fill('sing me a song'); await click(inSheet('v.typed')); await wait(900); say(/AI is off/.test(await toast()), `${tag} voice: server says off -> said plainly`);
    });
    await step('automations', async () => {
      await sheet('set.automations'); await wait(1500);
      const state = () => p.evaluate(() => ({ master: window.__hub.automations.master(), paused: window.__hub.automations.paused(), modes: window.__hub.automations.rules().map((x) => x.mode) }));
      const before = await state();
      await click(inSheet('au.master')); say((await state()).master !== before.master, `${tag} automations: master switch`); await click(inSheet('au.master'));
      await click(inSheet('au.pause')); say((await state()).paused !== before.paused, `${tag} automations: pause for today`); await click(inSheet('au.pause'));
      const off = p.locator('[role=dialog] [data-act^="au.mode|"][data-act$="|off"][aria-checked="false"]').first(); await off.click(); await wait(); say(JSON.stringify((await state()).modes) !== JSON.stringify(before.modes), `${tag} automations: rule mode`);
      await click(inSheet('au.check')); say(/up to date|Updated/.test(await toast()), `${tag} automations: Check now (${await toast()})`);
      const undo = p.locator('[role=dialog] [data-act^="au.undo|"]'), n = await undo.count();
      if (n) { await undo.first().click(); await wait(900); say(/Undone|not undone|no longer/.test(await toast()), `${tag} automations: Undo (${await toast()})`); } else say(false, `${tag} automations: no activity to undo`);
      await close();
    });
    await step('household', async () => {
      await p.reload(); await wait(3000); await r.apply();
      const rows = () => p.locator('[role=dialog]').innerText();
      await sheet('set.sharing'); say(!(await p.locator(inSheet('s.invite')).count()) && /household is full/i.test(await rows()), `${tag} household: a full one offers no Invite and says so`);
      await click(inSheet('s.askremove')); await click(inSheet('s.remove')); await wait(9200);      // 8 s Undo grace before it happens
      say(!/Sam/.test(await rows()), `${tag} household: remove the partner`);
      await click(inSheet('s.invite')); say(/DEMO1234/.test(await rows()), `${tag} household: invite code shown`); await check('sharing invite');
      await click(inSheet('s.askleave')); await click(inSheet('s.leave')); await wait(9200); say(/Start a household/.test(await rows()), `${tag} household: leave`);
      await p.locator('[role=dialog] [data-code]').fill('nope'); await click(inSheet('s.join')); say(/not found/i.test(await toast()), `${tag} household: a wrong code is refused`);
      await p.locator('[role=dialog] [data-code]').fill('demo1234'); await click(inSheet('s.join')); await wait(900); say(/Sam/.test(await rows()), `${tag} household: join with the code`);
      await click(inSheet('s.askleave')); await click(inSheet('s.leave')); await wait(9200); await click(inSheet('s.create')); await wait(900); say(/Alex \(you\)/.test(await rows()), `${tag} household: start a new one`); await close();
    });
    say(!r.errs.length, `${tag}: no JS errors ${r.errs.slice(0, 3).join(' | ')}`);
    await r.b.close();
  }
  // the saved look is on every door before its app code runs: module scripts are held back
  const saved = () => { localStorage.setItem('hub.theme', 'dark'); localStorage.setItem('hub.css', 'html:root:root{--color-bg:#123456}'); };
  const r = await srv({ page: 'app/index.html', viewport: { width: 390, height: 844 }, wait: 200, init: saved });
  await r.p.route('**/*.js', (route) => (/look-boot|config\.js|snap\.js/.test(route.request().url()) ? route.fallback() : route.abort()));
  for (const d of DOORS) {
    await r.p.goto('http://hub.test/app/' + d + 'index.html', { waitUntil: 'domcontentloaded' });
    const got = await r.p.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor]);
    say(got[0] === 'dark' && got[1] === 'rgb(18, 52, 86)', `door ${d || 'today'}: saved theme and look before any app code (${got.join(' ')})`);
  }
  await r.b.close();
  console.log(fails ? `RESULT: FAIL (${fails})` : 'RESULT: PASS'); process.exit(fails ? 1 : 0);
})();
