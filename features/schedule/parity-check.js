// A1 click-through: every action named in README "A1 parity" is found on the running Schedule app at 390 (phone column) and 1440 (laptop column), clicked,
// and seen to respond (the page changes, a sheet opens or closes, or the store is written). Starts fresh for every click.
//   node features/schedule/parity-check.js          exit 1 when a named action was not reached or did nothing
const fs = require('node:fs'), path = require('node:path');
const srv = require('../../tools/test/srv');
const md = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8').split('## A1 parity')[1];
const rows = md.split('\n').filter((l) => /^\| SCH-/.test(l)).map((l) => l.split('|').map((s) => s.trim())).map((c) => ({ id: c[1], phone: c[3], laptop: c[4] }));
const names = (cell) => [...cell.matchAll(/`((?:s|person)\.[a-zA-Z.]+)`/g)].map((m) => m[1]);
const sig = (p) => p.evaluate(() => location.hash + '|' + document.body.innerHTML.replace(/<canvas[^>]*>|style="[^"]*"/g, '') + '|' + [...document.querySelectorAll('input,select')].map((i) => i.value + i.checked).join() + '|' + (document.activeElement && document.activeElement.outerHTML.slice(0, 80)) + '|' + Object.entries(localStorage).join());
const shown = (p) => p.evaluate(() => { const top = [...document.querySelectorAll('.sheet,.pop,.menu')].filter((e) => e.getBoundingClientRect().height > 0).pop(); const out = {}; (top || document).querySelectorAll('[data-act]').forEach((x) => { const r = x.getBoundingClientRect(); if (r.width > 0 && r.height > 0) out[x.dataset.act.split('|')[0]] = 1; }); return Object.keys(out); });

async function run(width) {
  const phone = width < 700, col = phone ? 'phone' : 'laptop';
  const wanted = new Set(rows.flatMap((r) => names(r[col])));
  const { b, p, errs } = await srv({ page: 'app/schedule/index.html', viewport: { width, height: 900 }, touch: phone, wait: 2500 });
  const home = p.url();
  const fresh = async () => { await p.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('hub.switchPerson', '1'); } catch {} }); await p.goto('about:blank'); await p.goto(home.split('#')[0]); await p.waitForSelector(phone ? '.widget[data-state="ready"]' : '.pa', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(900); };
  const act = async (name) => {
    const all = p.locator(`[data-act="${name}"],[data-act^="${name}|"]`).filter({ visible: true });
    const n = await all.count(); if (!n) return false;
    let target = all.last();
    for (let i = 0; i < n; i++) { const a = all.nth(i); if ((await a.getAttribute('aria-checked')) !== 'true' && (await a.getAttribute('aria-pressed')) !== 'true' && (await a.getAttribute('aria-selected')) !== 'true') { target = a; break; } }
    if (/\.(save|go|cpgo|fit)$/.test(name)) for (const f of await p.locator('.sheet input[type="text"],.sheet input:not([type])').all()) if (await f.isVisible() && !(await f.inputValue())) await f.fill('Parity test');
    await target.click({ timeout: 4000 }); await p.waitForTimeout(700); return true;
  };
  const result = {}, seen = new Set(), queue = [];
  const starts = phone ? [''] : ['#schedule-today', '#schedule-week', '#schedule-routine', '#schedule-insights'];
  const replay = async (start, way) => { await fresh(); if (start) { await p.evaluate((h) => { location.hash = h; }, start); await p.waitForTimeout(700); } for (const n of way) if (!(await act(n))) return false; return true; };
  for (const s of starts) { await replay(s, []); for (const n of await shown(p)) if (!seen.has(n)) { seen.add(n); queue.push({ start: s, way: [], name: n }); } }
  while (queue.length) {
    const q = queue.shift();
    try {
      if (!(await replay(q.start, q.way))) { result[q.name] = 'way there lost'; continue; }
      const before = await sig(p);
      if (!(await act(q.name))) { result[q.name] = 'not on screen'; continue; }
      let changed = (await sig(p)) !== before;
      result[q.name] = changed ? 'ok' : 'no visible change';
      if (q.way.length < 3) for (const n of await shown(p)) if (!seen.has(n) && /^(s\.|person\.|sheet\.)/.test(n)) { seen.add(n); queue.push({ start: q.start, way: [...q.way, q.name], name: n }); }
    } catch (e) { result[q.name] = 'click failed: ' + e.message.split('\n')[0].slice(0, 90); }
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
