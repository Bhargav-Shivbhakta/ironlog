// real clicks: set up vault, lock, wrong key, right key, new key (cancel, then confirm), copy; laptop + phone screenshots, light and dark
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(process.env.ROOT || path.join(__dirname, '../..')), out = process.env.CI_SHOTS || require('os').tmpdir();
const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.json':'application/json', '.svg':'image/svg+xml' };
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const s = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
  const base = 'http://localhost:' + s.address().port + '/features/skin/dev.html', b = await chromium.launch(), errs = [];
  const open = async (w, q) => { const cx = await b.newContext({ viewport: { width: w, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await cx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); await p.goto(base + q); await p.waitForSelector(q.includes('app=') ? '.scr' : '.widget-body [data-act]'); await p.waitForTimeout(600); return p; };
  const click = async (p, sel) => { await p.click(sel, { timeout: 5000 }); await p.waitForTimeout(900); };
  const sheetKey = (p) => p.locator('.sheet #sk-keytext').innerText();
  for (const w of [390, 1440]) {
    const p = await open(w, '?app=photos'), tag = w + ': ';
    await click(p, '[data-act="k.vcreate"]'); const k1 = await sheetKey(p); ok(k1.length === 24, tag + 'first key shown');
    await click(p, '[data-act="k.ksaved"]');
    const vaultSheet = () => click(p, '[data-act="k.sheet|vault"]');
    await vaultSheet(); await click(p, '[data-act="k.vlock"]');
    ok(await p.locator('.sheet').count() === 0, tag + 'Lock now closes the sheet'); 
    await p.fill('#sk-key', '0000-0000-0000-0000-0000'); await click(p, '[data-act="k.vunlock"]');
    ok(await p.locator('#sk-key').count() === 1 && (await p.locator('body').innerText()).includes('does not open'), tag + 'wrong key stays locked and says so');
    await p.fill('#sk-key', k1); await click(p, '[data-act="k.vunlock"]'); ok(await p.locator('[data-act="k.sheet|vault"]').count() === 1, tag + 'right key after wrong unlocks');
    // new key, closed without saving
    await vaultSheet(); await click(p, '[data-act="k.sheet|newkey"]'); ok(await p.getAttribute('#sk-oldkey', 'type') === 'password', tag + 'unlocked: asks for the sign-in password, not the old key');
    await p.fill('#sk-oldkey', 'wrong'); await click(p, '[data-act="k.nkmake"]');
    ok(await p.locator('#sk-keytext').count() === 0 && await p.inputValue('#sk-oldkey') === 'wrong', tag + 'failed sign-in makes no key');
    await p.fill('#sk-oldkey', 'demo-password'); await click(p, '[data-act="k.nkmake"]'); const k2 = await sheetKey(p); ok(k2.length === 24 && k2 !== k1, tag + 'new key shown, different');
    await p.screenshot({ path: out + '/newkey-' + w + '.png' });
    await click(p, '[data-act="k.kcopy"]'); ok(await p.evaluate(() => navigator.clipboard.readText()) === k2, tag + 'Copy copies the new key');
    await p.keyboard.press('Escape'); await p.waitForTimeout(900); ok(await p.locator('.sheet').count() === 0, tag + 'sheet closed');
    await vaultSheet(); await click(p, '[data-act="k.vlock"]'); await p.fill('#sk-key', k2); await click(p, '[data-act="k.vunlock"]'); ok(await p.locator('#sk-key').count() === 1, tag + 'unsaved new key does not open');
    await p.fill('#sk-key', k1); await click(p, '[data-act="k.vunlock"]'); ok(await p.locator('#sk-key').count() === 0, tag + 'old key still opens');
    // new key, confirmed
    await vaultSheet(); await click(p, '[data-act="k.sheet|newkey"]'); await p.fill('#sk-oldkey', 'demo-password'); await click(p, '[data-act="k.nkmake"]'); const k3 = await sheetKey(p); await click(p, '[data-act="k.ksaved"]');
    await vaultSheet(); await click(p, '[data-act="k.vlock"]'); await p.fill('#sk-key', k1); await click(p, '[data-act="k.vunlock"]'); ok(await p.locator('#sk-key').count() === 1, tag + 'after confirm the old key does not open');
    await p.fill('#sk-key', k3); await click(p, '[data-act="k.vunlock"]'); ok(await p.locator('#sk-key').count() === 0, tag + 'the new key opens');
    await vaultSheet(); await click(p, '[data-act="k.vlock"]'); ok((await p.locator('.scr').innerText()).includes('cannot be recovered'), tag + 'locked screen says a lost key cannot be recovered');
    await p.context().close();
  }
  // the real key store (IndexedDB): the key survives a reload; the spare does not (memory only), so a new key then needs the current one
  {
    const cx = await b.newContext(), p = await cx.newPage(); await p.goto(base + '?app=today'); await p.waitForSelector('.scr');
    const run = (first) => p.evaluate(async (first) => {
      const [{ createSkin }, { createStore }, mem, { createBus }, { memoryKv }, { memoryStorage }] = await Promise.all(['/engines/skin/engine.js', '/data/store/store.js', '/data/store/memory-backend.js', '/core/bus/bus.js', '/data/sync/kv.js', '/engines/skin/storage.js'].map((u) => import(u)));
      const store = createStore({ backend: mem.createMemoryBackend({ server: mem.createMemoryServer({ clock: Date.now }), clock: Date.now }), bus: createBus({ strict: false }), ids: () => 'x' + Math.random() }); store.plug({ session: () => ({ uid: 'ann', hid: 'h' }) });
      const e = createSkin({ store, bus: createBus({ strict: false }), today: () => '2026-12-21', kv: memoryKv(), uid: () => 'ann', storage: memoryStorage(), io: { reauth: async () => {} } });
      if (first) { await e.vaultCreate(); localStorage.setItem('doc', (await store.get({ kind: 'skinVault', id: 'vault' })).json); return e.vaultState(); }
      await store.create('skinVault', { json: localStorage.getItem('doc') }, { id: 'vault' });
      const state = await e.vaultState(), a = await e.photos.add({ bytes: new Uint8Array([7, 8, 9]) }), back = Array.from(await e.photos.image(a.id)).join(), made = await e.vaultNewKeyHere('x'), sure = await e.vaultNewKeyConfirm(), names = await new Promise((ok) => { const r = indexedDB.open('home-hub-keys'); r.onsuccess = () => { const q = r.result.transaction('k').objectStore('k').getAllKeys(); q.onsuccess = () => ok(q.result.join()); }; });
      await e.vaultLock(); return [state, back, made.ok, sure.ok, names, await e.vaultState()].join(' ');
    }, first);
    ok(await run(true) === 'open', 'real key store: vault set up'); await p.reload(); await p.waitForSelector('.scr');
    const got = await run(false); ok(got === 'open 7,8,9 false false skin.vault.key.ann locked', 'real key store after a reload: ' + got); await cx.close();
  }
  for (const theme of ['light', 'dark']) for (const w of [1440, 900, 390]) for (const tab of ['today', 'shelf', 'photos', 'insights']) {
    const p = await open(w, '?app=' + tab + '&theme=' + theme + (tab === 'photos' ? '&vault=1' : '')), o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, lap: !!document.querySelector('.scr--lap'), cols: document.querySelectorAll('.sk-lcol').length }));
    ok(o.sw <= o.cw && o.lap === (w > 700), theme + ' ' + w + ' ' + tab + ' laptop=' + o.lap + ' panes=' + o.cols + ' no side scroll');
    await p.screenshot({ path: out + '/b-' + tab + '-' + w + '-' + theme + '.png', fullPage: true });
    if (tab === 'today' && theme === 'light' && w === 1440) { await click(p, '[data-act^="k.play|"]'); await p.screenshot({ path: out + '/b-player-1440.png' }); ok(await p.locator('.sk-lcols--player .sk-lcol').count() === 2, '1440 player in two panes'); await click(p, '[data-act="k.stop"]'); ok(await p.locator('.sk-lcols--today').count() === 1, 'Stop returns to Today'); await click(p, '[data-act="k.tab|shelf"]'); ok(await p.locator('.sk-lcols--shelf').count() === 1, 'header tabs switch'); }
    await p.context().close();
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | ')); await b.close(); s.close();
})();
