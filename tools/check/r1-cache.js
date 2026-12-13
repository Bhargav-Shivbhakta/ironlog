// R-1: cache bump. Compares the working tree with the base commit (checks["R-1"].base, default HEAD~1, so it covers
// the last commit plus anything not yet committed):
//  - if any file in sw.js ASSETS changed, CACHE_NAME must differ from the base;
//  - a changed .js/.css linked with ?v= from an HTML page must have a different ?v= than in the base.
// It also lists ASSETS entries whose file does not exist (the service worker would skip them).
// Override the base: node tools/check/r1-cache.js --base=origin/main
const L = require('./lib');
const cp = require('child_process');

const git = args => cp.execFileSync('git', args, { cwd: L.ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const show = (rev, f) => { try { return git(['show', `${rev}:${f}`]); } catch (e) { return null; } };
const cacheName = t => ((t || '').match(/CACHE_NAME\s*=\s*['"`]([^'"`]+)/) || [])[1];
function assets(t) {
  const m = (t || '').match(/ASSETS\s*=\s*\[([\s\S]*?)\]/);
  if (!m) return [];
  return [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1].replace(/^\.\//, '') || 'index.html').map(x => x === '' ? 'index.html' : x);
}
// ?v= value for file f as linked from html (path relative to the page)
function versionIn(html, page, f) {
  const path = require('path');
  for (const m of (html || '').matchAll(/(?:src|href)\s*=\s*["']([^"']+\?v=([^"'&]+))["']/g)) {
    const ref = m[1].split('?')[0];
    if (path.posix.normalize(path.posix.join(path.posix.dirname(page), ref)) === f) return m[2];
  }
  return undefined;
}

module.exports = {
  rule: 'R-1', title: 'Cache bump', browser: false,
  async run({ cfg }) {
    const c = cfg.checks['R-1'];
    const base = (process.argv.find(a => a.startsWith('--base=')) || '').slice(7) || c.base;
    let changed;
    try { git(['rev-parse', '--verify', base]); changed = git(['diff', '--name-only', base]).split('\n').filter(Boolean); }
    catch (e) { return L.result(module.exports, { pass: false, total: 1, summary: `cannot compare with ${base} (no git history?)` }); }
    const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
    changed = [...new Set([...changed, ...untracked])];
    const swNow = L.exists(c.serviceWorker) ? L.read(c.serviceWorker) : '', swOld = show(base, c.serviceWorker);
    const list = assets(swNow);
    const rows = [], notes = [];
    let problems = 0;
    const touched = changed.filter(f => list.includes(f));
    const bumped = cacheName(swNow) !== cacheName(swOld);
    if (touched.length && !bumped) { problems++; rows.push(['CACHE_NAME', `not bumped (${cacheName(swNow)})`, touched.slice(0, 6).join(', ') + (touched.length > 6 ? ', …' : '')]); }
    else rows.push(['CACHE_NAME', bumped ? `bumped ${cacheName(swOld)} → ${cacheName(swNow)}` : `unchanged (${cacheName(swNow)}), no cached file changed`, touched.length + ' cached files changed']);
    // ?v= bumps
    const pages = L.listFiles(['**/*.html'], ['node_modules/**', 'tools/**', 'docs/**']);
    for (const f of changed.filter(f => /\.(js|css)$/.test(f) && L.exists(f))) {
      for (const page of pages) {
        const vNow = versionIn(L.read(page), page, f);
        if (vNow === undefined) continue;
        const vOld = versionIn(show(base, page), page, f);
        if (vOld !== undefined && vOld === vNow) { problems++; rows.push([page, `?v=${vNow} not bumped`, f]); }
      }
    }
    const missing = list.filter(f => !L.exists(f));
    if (missing.length) notes.push(`${missing.length} ASSETS entries in ${c.serviceWorker} have no file: ${missing.join(', ')}`);
    return L.result(module.exports, {
      pass: problems === 0, total: problems,
      summary: `${changed.length} files changed since ${base}; ${problems} missing bumps`,
      head: ['what', 'state', 'files'], rows, notes,
    });
  },
};
L.cli(module);
