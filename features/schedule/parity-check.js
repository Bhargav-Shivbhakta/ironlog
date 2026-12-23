// A1 click-through: every action named in README "A1 parity" is found on the running Schedule app at 390 (phone column) and 1440 (laptop column), clicked,
// and seen to respond (the page changes, a sheet opens or closes, or the store is written). Starts fresh for every click.
//   node features/schedule/parity-check.js          exit 1 when a named action was not reached or did nothing
const fs = require('node:fs'), path = require('node:path');
const srv = require('../../tools/test/srv');
const md = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8').split('## A1 parity')[1];
const rows = md.split('\n').filter((l) => /^\| SCH-/.test(l)).map((l) => l.split('|').map((s) => s.trim())).map((c) => ({ id: c[1], phone: c[3], laptop: c[4] }));
const names = (cell) => [...cell.matchAll(/`((?:s|person)\.[a-zA-Z.]+)`/g)].map((m) => m[1]);
const sig = (p) => p.evaluate(() => location.hash + '|' + document.body.innerHTML.replace(/<canvas[^>]*>|style="[^"]*"/g, '') + '|' + [...document.querySelectorAll('input,select')].map((i) => i.value + i.checked).join() + '|' + (document.activeElement && document.activeElement.outerHTML.slice(0, 80)) + '|' + Object.entries(localStorage).join());
const shown = (p) => p.evaluate(() => { const top = [...document.querySelectorAll('.sheet,.pop,.menu')].filter((e) => e.getBoundingClientRect().height > 0).pop(); const out = {}; (top || document).querySelectorAll('[data-act]').forEach((x) => { const r = x.getBoundingClientRect(); if (r.width > 0 && r.height > 0) out[x.dataset.act] = 1; }); return Object.keys(out); });
const OPENER = /^s\.(b\.open|lpsel|lpday|lpopen|tk\.open|v|add\.open|add\.kind|day\.open|rt\.open)$/;

const MORE = 's.menu|more', DAY = 's.day.open', TK = 's.tk.open';
const FLOWS = {
  phone: [
    ['s.srch.open', 'type:input[data-in="srch"]=Parity', 's.srch.go'],
    [DAY, 's.lk.tick'], [DAY, TK, 's.tk.app'], [DAY, TK, 'type:#tk-n=Parity task 2', 's.tk.save'], [DAY, TK, 's.tk.move'], [DAY, TK, 's.tk.del'],
    [DAY, 's.t.focus', 'esc', 's.f.pause', 's.f.end'],
    ['s.b.open~Parity event', 'type:#ev-n=Parity event 2', 's.ev.save'], ['s.b.open~Parity event', 's.ev.del'],
    ['s.b.open~Parity event', 'type:#ev-s=@soon', 's.ev.save', 'esc', 's.bn.done'],
    ['s.add.open', 's.add.kind|task', 'type:#add-title=Parity free', 's.add.block|', 's.add.est|10', 's.add.go', MORE, 's.ft.open', 's.ft.fit'],
    [MORE, 's.rt.open', 's.rt.edit', 'type:#rt-n=Parity block', 's.rt.cancel', 's.rt.keep', 's.rt.cancel', 's.rt.discard'],
    [MORE, 's.rt.open', 's.rt.copyday', 's.rt.cp', 's.rt.cpgo'],
    [MORE, 's.cat.open', 's.ce.open', 's.ce.edit'],
    [MORE, 's.rt.open', 's.rt.edit', 'type:#rt-n=Parity block', 's.rt.save'], [MORE, 's.rt.open', 's.rt.edit', 's.rt.del'], [MORE, 's.rt.open', 's.rt.edit', 's.rt.cats'],
  ],
  laptop: [
    ['s.lpsel~Parity event', 's.lpclose'], ['s.lpsel', 's.b.focus', 's.f.pause', 's.f.end'], ['s.lpsel', 's.lk.tick'], ['s.lpsel~Tidy up', 's.lk.tick'], [TK], ['s.lpmore', 's.rem.open', 's.rem.phone'],
  ],
};
async function run(width) {
  const phone = width < 700, col = phone ? 'phone' : 'laptop';
  const wanted = new Set(rows.flatMap((r) => names(r[col])));
  const { b, p, errs } = await srv({ page: 'app/schedule/index.html', viewport: { width, height: 900 }, touch: phone, wait: 2500 });
  const home = p.url();
  const fresh = async () => { await p.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('hub.switchPerson', '1'); } catch {} }); await p.goto('about:blank'); await p.goto(home.split('#')[0]); await p.waitForSelector(phone ? '.widget[data-state="ready"]' : '.pa', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(900); };
  const act = async (step) => {
    const name = step.split('|')[0], exact = step.includes('|');
    const all = p.locator(exact ? `[data-act="${step.replace(/["\\]/g, '\\$&')}"]` : `[data-act="${name}"],[data-act^="${name}|"]`).filter({ visible: true });
    await all.first().waitFor({ timeout: 3000 }).catch(() => {});
    const n = await all.count(); if (!n) return false;
    let target = all.last();
    for (let i = 0; i < n; i++) { const a = all.nth(i); if ((await a.getAttribute('aria-checked')) !== 'true' && (await a.getAttribute('aria-pressed')) !== 'true' && (await a.getAttribute('aria-selected')) !== 'true') { target = a; break; } }
    if (/\.(save|go|cpgo|fit)$/.test(name)) for (const f of await p.locator('.sheet input[type="text"],.sheet input:not([type])').all()) if (await f.isVisible() && !(await f.inputValue())) await f.fill('Parity test');
    await target.click({ timeout: 4000 }); await p.waitForTimeout(700);
    if (name === 's.srch.open') { const q = p.locator('input[type="search"]').filter({ visible: true }).last(); if (await q.count()) { await q.fill('a'); await p.waitForTimeout(500); } }
    return true;
  };
  const result = {}, seen = new Set(), queue = [];
  const starts = phone ? [''] : ['#schedule-today', '#schedule-week', '#schedule-routine', '#schedule-insights'];
  // the second walk starts with an event, a task and a chore made through the add sheet: the edit, move, focus and tick controls need something to work on
  const seed = async () => {
    for (const kind of ['event', 'task', 'chore']) {
      await act('s.add.open'); await act('s.add.kind|' + kind);
      await p.locator('#add-title').fill('Parity ' + kind, { timeout: 3000 });
      if (kind === 'task') { const blk = p.locator('.sheet [data-act^="s.add.block|b"]').first(); if (await blk.count()) { await blk.click(); await p.waitForTimeout(400); } }
      await act('s.add.go'); await p.waitForTimeout(500);
      if (await p.locator('.sheet').count()) throw new Error('adding a ' + kind + ' did not close the sheet: ' + (await p.locator('.sheet .note').allInnerTexts()).join(' '));
    }
  };
  const replay = async (start, way) => { await fresh(); if (start) { await p.evaluate((h) => { location.hash = h; }, start); await p.waitForTimeout(700); } for (const n of way) if (!(await act(n))) return false; return true; };
  const ways = new Map();      // opener name -> how many different values were queued
  const offer = (start, way, full) => {
    const name = full.split('|')[0]; if (!/^(s\.|person\.|sheet\.)/.test(name)) return;
    const n = ways.get(name) || 0; if (seen.has(full) || n >= (OPENER.test(name) ? 6 : 1)) return;
    seen.add(full); ways.set(name, n + 1); queue.push({ start, way, name, step: n ? full : name });
  };
  for (const s of starts) { await replay(s, []); for (const full of await shown(p)) offer(s, [], full); }
  const walk = async (minutes) => { const t0 = Date.now();
  while (queue.length && Date.now() - t0 < minutes * 60e3 && [...wanted].some((n) => result[n] !== 'ok')) {
    const q = queue.shift(), set = (v) => { if (result[q.name] !== 'ok') result[q.name] = v; };
    try {
      if (!(await replay(q.start, q.way))) { set('way there lost'); continue; }
      const before = await sig(p);
      if (!(await act(q.step))) { set('not on screen'); continue; }
      set((await sig(p)) !== before ? 'ok' : 'no visible change');
      if (q.way.length < 4) for (const full of await shown(p)) offer(q.start, [...q.way, q.step], full);
    } catch (e) { set('click failed: ' + e.message.split('\n')[0].slice(0, 90)); }
  }
  queue.length = 0; };
  await walk(6);
  // then the longer ways, written out: they start with an event, a task and a chore made through the add sheet
  const soon = () => p.evaluate(() => { const d = new Date(Date.now() + 8 * 60e3); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); });
  for (const flow of FLOWS[phone ? 'phone' : 'laptop']) {
    let at = '';
    try {
      await fresh(); await seed(); await p.waitForTimeout(6000);      // the toast of the last add covers a sheet's foot until it goes
      for (const step of flow) {
        at = step;
        if (step === 'esc') { await p.keyboard.press('Escape'); await p.waitForTimeout(700); continue; }
        if (step.startsWith('type:')) { const k = step.lastIndexOf('='), v = step.slice(k + 1); await p.locator(step.slice(5, k)).filter({ visible: true }).first().fill(v === '@soon' ? await soon() : v, { timeout: 3000 }); await p.waitForTimeout(600); continue; }
        const [name, text] = step.split('~'), before = await sig(p);
        if (text) { const t = p.locator(`[data-act^="${name}|"]`).filter({ visible: true, hasText: text }).first(); await t.click({ timeout: 4000 }); await p.waitForTimeout(900); }
        else if (!(await act(name))) { if (result[name] !== 'ok') result[name] = 'not on screen after ' + flow.join(' > '); console.log('  info: flow broke at ' + name + ' (' + flow.join(' > ') + ')'); break; }
        const n = name.split('|')[0]; if ((await sig(p)) !== before) result[n] = 'ok'; else if (result[n] !== 'ok') result[n] = 'no visible change';
      }
    } catch (e) { console.log('  info: flow stopped at ' + at + ' (' + flow.join(' > ') + '): ' + e.message.split('\n')[0].slice(0, 120)); }
  }
  // the reminder banner needs a delivered notification: the dev page makes one (?banner=1)
  if (wanted.has('s.bn.done')) {
    try { await p.goto(home.replace(/app\/schedule\/.*$/, 'features/schedule/dev.html?widgets=schedule:L&day=2026-12-15&time=12:20&banner=1')); await p.waitForTimeout(2500); const before = await sig(p); await p.locator('[data-act^="s.bn.done"]').first().click({ timeout: 4000 }); await p.waitForTimeout(900); result['s.bn.done'] = (await sig(p)) !== before ? 'ok' : 'no visible change'; }
    catch (e) { console.log('  info: banner: ' + e.message.split('\n')[0]); }
  }
  await b.close();
  console.log(`\n== ${width}: ${Object.values(result).filter((v) => v === 'ok').length} actions clicked with a response; ${wanted.size} named in the table`);
  const bad = [...wanted].filter((n) => result[n] !== 'ok').map((n) => `${n} (${result[n] || 'never shown'}) rows ${rows.filter((r) => names(r[col]).includes(n)).map((r) => r.id).join(' ')}`);
  for (const m of bad) console.log('  FAIL ' + col + ' ' + m);
  if (errs.length) console.log('  FAIL JS errors ' + errs.slice(0, 3).join(' | '));
  console.log('  ok: ' + Object.keys(result).filter((n) => result[n] === 'ok').sort().join(' '));
  return bad.length + errs.length;
}
(async () => { const n = (await run(390)) + (await run(1440)); console.log(n ? `\nFAIL ${n}` : '\nPASS parity'); process.exit(n ? 1 : 0); })();
