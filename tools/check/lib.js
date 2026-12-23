// Shared helpers for tools/check/*: config, file listing, globs, page asset parsing, browser, output.
// Every check exports {rule, title, browser, run(ctx)} and returns a result made by result().
const fs = require('fs'), path = require('path'), cp = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const argv = process.argv.slice(2);
const flags = {
  quick: argv.includes('--quick'),
  verbose: argv.includes('--verbose') || argv.includes('-v'),
  json: argv.includes('--json'),
};

// ---------- globs and files ----------
const reCache = new Map();
function globRe(g) {
  if (reCache.has(g)) return reCache.get(g);
  let s = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*' && g[i + 1] === '*') { s += g[i + 2] === '/' ? '(?:.*/)?' : '.*'; i += g[i + 2] === '/' ? 2 : 1; }
    else if (c === '*') s += '[^/]*';
    else if (c === '?') s += '[^/]';
    else s += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  const re = new RegExp('^' + s + '$');
  reCache.set(g, re);
  return re;
}
const matches = (p, globs) => (globs || []).some(g => globRe(g).test(p));

let allFilesCache = null;
// Tracked + untracked (not ignored) files; falls back to a folder walk without git.
function allFiles() {
  if (allFilesCache) return allFilesCache;
  try {
    const out = cp.execSync('git ls-files -co --exclude-standard', { cwd: ROOT, encoding: 'utf8', maxBuffer: 64e6 });
    allFilesCache = out.split('\n').filter(Boolean).filter(f => fs.existsSync(path.join(ROOT, f)));
  } catch (e) {
    const res = [];
    (function walk(d) {
      for (const n of fs.readdirSync(path.join(ROOT, d))) {
        if (n === '.git' || n === 'node_modules') continue;
        const r = d ? d + '/' + n : n;
        if (fs.statSync(path.join(ROOT, r)).isDirectory()) walk(r); else res.push(r);
      }
    })('');
    allFilesCache = res;
  }
  return allFilesCache;
}
function listFiles(include, exclude) {
  return allFiles().filter(f => matches(f, include) && !matches(f, exclude)).sort();
}
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = f => fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).isFile();
const bytes = f => fs.statSync(path.join(ROOT, f)).size;
const inFolder = (f, key) => matches(f, (cfg.folders || {})[key]);
const appCode = () => listFiles(cfg.appCode.include, cfg.appCode.exclude);
// New-app scope (config "scope"): leaves out the live old Hub, tests and test tools, design mockups and generated files.
// scopeOf(f) names the group a file is left out by ('' = in scope); --scope=all turns the scope off (everything, as before 2026-12-22).
const SC = cfg.scope || null, scopeAll = argv.includes('--scope=all');
let genRe = null;
function scopeOf(f) {
  if (!SC || scopeAll) return '';
  if (matches(f, SC.live) && !matches(f, SC.liveKeep || [])) return 'live old Hub';
  if (matches(f, SC.tests)) return 'tests and test tools';
  if (matches(f, SC.mockups)) return 'design mockups';
  if (matches(f, SC.generated)) return 'generated or vendored';
  if (SC.paused && matches(f, SC.paused)) return 'paused (landing site)';
  if (SC.generatedHeader && /\.(js|css|html|mjs)$/.test(f)) { genRe = genRe || new RegExp(SC.generatedHeader, 'i'); try { const fd = fs.openSync(path.join(ROOT, f), 'r'), b = Buffer.alloc(400), n = fs.readSync(fd, b, 0, 400, 0); fs.closeSync(fd); if (genRe.test(b.slice(0, n).toString('utf8'))) return 'generated or vendored'; } catch (e) { } }
  return '';
}
const inScope = f => !scopeOf(f);
// what a list left out, by group: for each check's notes, so nothing disappears silently
function outOfScope(files) { const g = {}; for (const f of files) { const k = scopeOf(f); if (k) g[k] = (g[k] || 0) + 1; } return Object.entries(g).map(([k, n]) => `${n} ${k} files not counted (config scope)`); }
const newAppCode = () => appCode().filter(inScope);
// the checks that measure the new-app scope, and an id of that scope: a saved baseline counts only when it has the same id
const SCOPED = ['A-2', 'C-1', 'U-2', 'D-2', 'K-5', 'K-6'];
const scopeId = () => (scopeAll || !SC ? 'whole repo' : 'new-app ' + require('crypto').createHash('sha1').update(JSON.stringify(SC)).digest('hex').slice(0, 8));
const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

// Expand page globs like apps/*.html into real pages.
function expandPages(list) {
  const out = [];
  for (const g of list) for (const f of (/[*?]/.test(g) ? listFiles([g], []) : [g])) if (exists(f) && !out.includes(f)) out.push(f);
  return out;
}

// ---------- what a page loads (static parse) ----------
// Returns {local:[repo paths], remote:[{url, tag, integrity}], inlineBytes, html}.
function pageAssets(page) {
  const html = read(page), dir = path.posix.dirname(page);
  const local = [], remote = [];
  const add = (ref, tag, integrity) => {
    if (!ref || /^(data:|#|mailto:|javascript:)/.test(ref)) return;
    if (/^(https?:)?\/\//.test(ref)) { remote.push({ url: ref.replace(/^\/\//, 'https://'), tag, integrity: !!integrity }); return; }
    const clean = ref.split(/[?#]/)[0];
    const p = path.posix.normalize(path.posix.join(dir, clean));
    if (exists(p) && !local.includes(p)) local.push(p);
  };
  for (const m of html.matchAll(/<script\b([^>]*)>/gi)) {
    const src = (m[1].match(/\bsrc\s*=\s*["']([^"']+)["']/i) || [])[1];
    if (src) add(src, 'script', /\bintegrity\s*=/i.test(m[1]));
  }
  for (const m of html.matchAll(/<link\b([^>]*)>/gi)) {
    const a = m[1];
    if (!/rel\s*=\s*["']?(stylesheet|modulepreload|preload)/i.test(a)) continue;
    const href = (a.match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1];
    if (href) add(href, 'link', /\bintegrity\s*=/i.test(a));
  }
  // Follow CSS @import and JS that loads a local sibling script (document.write / createElement script).
  for (let i = 0; i < local.length; i++) {
    const f = local[i], txt = read(f), d = path.posix.dirname(f);
    const refs = [];
    if (f.endsWith('.css')) for (const m of txt.matchAll(/@import\s+(?:url\()?["']?([^"')\s;]+)/g)) refs.push(m[1]);
    // JS: only lines that load a script/style straight away (document.write, .src=, createElement('script'/'link')).
    if (f.endsWith('.js')) for (const ln of txt.split('\n')) {
      if (!/document\.write|\.src\s*=|\.href\s*=|createElement\(\s*['"](script|link)/.test(ln)) continue;
      for (const m of ln.matchAll(/["'`]([\w./-]+\.(?:js|css))(?:\?[^"'`]*)?["'`]/g)) refs.push(m[1]);
    }
    for (const r of refs) {
      if (/^(https?:)?\/\//.test(r)) continue;
      // Try next to the referring file, then next to the page (dynamic src resolves against the page).
      const p = [path.posix.join(d, r), path.posix.join(dir, r)].map(x => path.posix.normalize(x)).find(exists);
      if (p && !local.includes(p)) local.push(p);
    }
  }
  let inlineBytes = 0;
  for (const m of html.matchAll(/<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/gi)) inlineBytes += Buffer.byteLength(m[2]);
  return { local, remote, inlineBytes, html };
}

// ---------- browser ----------
async function open(page, viewport, touch) {
  const srv = require('../test/srv');
  return srv({ page, viewport, touch, wait: cfg.waitMs || 2500 });
}
// Clicks the profile button (e.g. "B Bhargav") if a picker is shown; true when something was clicked.
async function pickProfile(p, name) {
  name = name || cfg.profile;
  let clicked = false;
  for (const f of p.frames()) {
    try {
      clicked = (await f.evaluate(n => {
        const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        const x = [...document.querySelectorAll('button,[role=button],div,a')]
          .find(e => e.textContent.trim().endsWith(n) && e.children.length < 4 && vis(e));
        if (x) { x.click(); return true; } return false;
      }, name)) || clicked;
    } catch (e) { /* detached frame */ }
  }
  if (clicked) await p.waitForTimeout(1200);
  return clicked;
}
// Runs fn(page) in every frame (the Hub embeds apps in iframes); returns the merged array results.
async function inFrames(p, fn, arg) {
  const out = [];
  for (const f of p.frames()) { try { out.push(...(await f.evaluate(fn, arg))); } catch (e) { } }
  return out;
}

// ---------- results ----------
// pass: boolean. total: the headline number (used by --baseline ratchet). rows: per-file/page lines.
function result(mod, o) {
  return { rule: mod.rule, title: mod.title, pass: !!o.pass, total: o.total ?? 0, summary: o.summary || '',
    head: o.head || [], rows: o.rows || [], notes: [...(o.notes || []), ...(o.scoped ? outOfScope(o.scoped) : [])] };
}
function table(head, rows) {
  if (!rows.length) return '';
  const w = head.map((h, i) => Math.max(String(h).length, ...rows.map(r => String(r[i] ?? '').length)));
  const line = r => r.map((c, i) => String(c ?? '').padEnd(w[i])).join('  ');
  return [line(head), w.map(n => '-'.repeat(n)).join('  '), ...rows.map(line)].join('\n');
}
function print(r, max) {
  console.log(`\n[${r.pass ? 'PASS' : 'FAIL'}] ${r.rule} ${r.title}: ${r.summary}`);
  const rows = flags.verbose ? r.rows : r.rows.slice(0, max || 25);
  if (rows.length) console.log(table(r.head, rows).replace(/^/gm, '  '));
  if (rows.length < r.rows.length) console.log(`  ... ${r.rows.length - rows.length} more (use --verbose)`);
  for (const n of r.notes) console.log('  note: ' + n);
}
// Lets each check run on its own: node tools/check/a2-line-cap.js [--quick] [--verbose] [--json]
function cli(mod) {
  if (require.main !== mod) return;
  (async () => {
    const r = await mod.exports.run({ cfg, flags, quick: flags.quick });
    if (flags.json) console.log(JSON.stringify(r, null, 1)); else print(r);
    process.exit(r.pass ? 0 : 1);
  })().catch(e => { console.error(e); process.exit(2); });
}

module.exports = { ROOT, cfg, flags, globRe, matches, allFiles, listFiles, read, exists, bytes, inFolder, appCode, scopeOf, inScope, outOfScope, newAppCode, SCOPED, scopeId,
  lineOf, expandPages, pageAssets, open, pickProfile, inFrames, result, table, print, cli };
