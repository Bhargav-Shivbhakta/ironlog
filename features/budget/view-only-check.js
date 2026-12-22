// A9 on screen: looking at a partner who only lets me view, no control that changes anything is offered, on the card, in its menus or in any sheet they open (two levels deep).
// The same walk with edit given must find the change controls (so a blank screen cannot pass).   node features/budget/view-only-check.js [widths=390,700; from 701px the app shows its laptop pages, checked by features/budget/laptop-check.js]
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise((ok) => { const s = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }); s.listen(0, '127.0.0.1', () => ok(s)); });

async function check({ app, change, widths }) {
  const server = await serve(), browser = await chromium.launch(), fails = [];
  const base = `http://127.0.0.1:${server.address().port}/app/${app}/index.html`;
  // every change control in what is showing now: an action named as a change, or a field that takes input (search only filters)
  const scan = (p) => p.evaluate(([src]) => {
    const re = new RegExp(src), vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; };
    const roots = [...document.querySelectorAll('#app-root .widget, [role=dialog], .cm-menu, .menu')];
    const out = [];
    for (const root of roots) { for (const e of root.querySelectorAll('[data-act]')) if (vis(e) && !e.disabled && re.test(e.dataset.act)) out.push(e.dataset.act);
      for (const e of root.querySelectorAll('input:not([type=hidden]),textarea,select')) if (vis(e) && !e.disabled && !e.readOnly && e.type !== 'search' && !/srch|search|\.q$/.test((e.dataset.in || '') + (e.dataset.bind || '') + e.id)) out.push('field:' + (e.dataset.bind || e.dataset.in || e.name || e.id || e.type)); }
    return out;
  }, [change.source]);
  const openers = (p, scope) => p.evaluate((s) => { const r = [...document.querySelectorAll(s)].pop(); return r ? [...new Set([...r.querySelectorAll('[data-act]')].filter((e) => e.getBoundingClientRect().width > 1).map((e) => e.dataset.act))] : []; }, scope);
  for (const w of widths) for (const level of ['view', 'edit']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, hasTouch: w <= 700, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); } catch {} });
    // the development store reads ?partneredit=0 from the address each time it is asked, and opening a page drops the query, which turns the walk into an edit walk:
    // for the view level, serve that store with the answer fixed
    if (level === 'view') await ctx.route('**/doors/dev-backends.js', (r) => { const src = fs.readFileSync(path.join(ROOT, 'doors/dev-backends.js'), 'utf8'), out = src.replace(/const looks = \(\) => .*;/, 'const looks = () => true;'); if (out === src) throw new Error('dev-backends.js changed: looks() not found'); return r.fulfill({ contentType: 'application/javascript', body: out }); });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
    const url = base + (level === 'view' ? '?partneredit=0' : '');
    const load = async () => { await p.goto(url); await p.waitForSelector(`.widget[data-type="${app}"][data-state="ready"]`, { timeout: 30000 }); await p.waitForTimeout(3000); };
    const found = new Map(), seen = new Set(), note = (where) => async () => { for (const a of await scan(p)) if (!found.has(a)) found.set(a, where); };
    const click = async (act) => { const l = p.locator(`[data-act="${act.replace(/["\\]/g, '\\$&')}"]`).filter({ visible: true }).last(); if (!(await l.count())) return false; await l.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(700); return true; };
    await load(); await note('card')();
    const top = (await openers(p, `#app-root .widget[data-type="${app}"]`)).filter((a) => !change.test(a));
    for (const a of top) {
      const family = a.split('|')[0]; if (seen.has(family)) continue; seen.add(family);
      await load(); if (!(await click(a))) continue; await note(a)();
      const inner = (await openers(p, '[role=dialog], .cm-menu, .menu')).filter((x) => !change.test(x) && x !== 'sheet.close');
      for (const b of inner) { const fam = a.split('|')[0] + '>' + b.split('|')[0]; if (seen.has(fam)) continue; seen.add(fam); await load(); if (!(await click(a)) || !(await click(b))) continue; await note(a + ' > ' + b)(); }
    }
    const list = [...found].map(([a, where]) => `${a} (${where})`);
    console.log(`${app} ${w} ${level}: ${seen.size} openers walked, ${list.length} change controls`);
    if (level === 'view' && list.length) fails.push(`${w} view-only offers: ${list.join('; ')}`);
    if (level === 'edit' && list.length < 3) fails.push(`${w} edit: only ${list.length} change controls, the walk is not reaching the screens`);
    if (errs.length) fails.push(`${w} ${level} JS errors: ${errs.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(fails.length ? 'FAIL\n  ' + fails.join('\n  ') : `PASS ${app}: nothing that changes data is offered to a view-only partner`);
  return fails.length ? 1 : 0;
}
module.exports = { check };
if (require.main === module) check({ app: 'budget', widths: (process.argv[2] || '390,700').split(',').map(Number), change: /^b\.(su(yes|no|used|cancelled|worked|still|start|del|save|new|add|phone)\b|quick|new|more$|edit|save|del|again|bill|settle|import|imp|export|svc|mode|show|rok|rall|rpick|addbill|catedit|add|row|form|rdrop|pay|tax|goal|hub\.add|sec\.add)/ }).then((c) => process.exit(c));
