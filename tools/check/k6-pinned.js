// K-6: outside scripts are pinned to exact versions from known CDNs and carry an integrity hash, and pages have a
// content security policy. Looks at <script src>, <link rel=stylesheet> in every page and at script URLs written
// in JS (dynamic loading). Google Fonts CSS cannot use SRI (it changes per browser) (config integrityExempt).
// Left out (config checks["K-6"]): test code, and vendor/ (copies of pinned SDKs; the Google URLs written inside them
// are only fetched if a page's content security policy allows them). "unpinnable" names a provider script that has no
// versioned URL: one entry = that exact URL from that one file, with the reason.
const L = require('./lib');

const exactVersion = u => /@\d+\.\d+\.\d+(?:[-+][\w.]+)?(?=\/|$|\?)/.test(u) || /\/v?\d+\.\d+\.\d+(?:[-+][\w.]+)?\//.test(u);
const hasVersionPart = u => /@\d|\/v?\d+(\.\d+)*\//.test(u);

module.exports = {
  rule: 'K-6', title: 'Outside scripts pinned', browser: false,
  async run({ cfg }) {
    const c = cfg.checks['K-6'];
    const seen = new Map(); // url -> {pages:Set, problems:Set, integrity}
    const allPages = L.listFiles(['**/*.html'], ['node_modules/**', 'tools/**', 'docs/**', ...c.exclude]);
    // a page is a whole document; an HTML fragment (no <html>/<!doctype>, e.g. a landing section fetched into site/index.html) cannot
    // carry a CSP <meta> (it only works in a document's <head>): its policy is the host page's, so it is listed in the notes, not counted
    const isDoc = (f) => /<!doctype\s+html|<html[\s>]/i.test(L.read(f).slice(0, 2000));
    const scoped = allPages.filter(L.inScope), pages = scoped.filter(isDoc), fragments = scoped.filter((f) => !isDoc(f));
    let csp = 0;
    const note = (url, where, integrity, tag) => {
      if (tag === 'font-css' || /fonts\.googleapis\.com\/css/.test(url)) tag = 'style';
      const host = (url.match(/^https?:\/\/([^/]+)/) || [])[1] || '?';
      if (!seen.has(url)) seen.set(url, { where: new Set(), problems: new Set(), integrity: true, tag });
      const s = seen.get(url);
      s.where.add(where);
      if (!integrity) s.integrity = false;
      if (!c.knownCdns.includes(host)) s.problems.add('unknown host');
      const isFont = /fonts\.(googleapis|gstatic)\.com/.test(url);
      if (!isFont && !exactVersion(url)) s.problems.add(hasVersionPart(url) ? 'not an exact version' : 'no version');
      if (/@latest|\/latest\//.test(url)) s.problems.add('latest');
    };
    for (const p of pages) {
      const a = L.pageAssets(p);
      if (/<meta[^>]+http-equiv\s*=\s*["']Content-Security-Policy/i.test(a.html)) csp++;
      for (const r of a.remote) note(r.url, p, r.integrity, r.tag);
    }
    for (const f of L.newAppCode().filter(f => (f.endsWith('.js') || f.endsWith('.html')) && !L.matches(f, c.exclude))) {
      const t = L.read(f);
      for (const m of t.matchAll(/["'`](https:\/\/[^"'`\s]+\.(?:m?js)(?:\?[^"'`\s]*)?)["'`]/g)) if (!c.unpinnable.some(x => x.url === m[1] && x.file === f)) note(m[1], f + ' (JS)', false, 'script');
    }
    const rows = [];
    let bad = 0;
    for (const [url, s] of seen) {
      const exempt = c.integrityExempt.some(x => url.includes(x));
      if (!s.integrity && !exempt) s.problems.add('no integrity');
      if (s.problems.size) bad++;
      const u = url.replace(/^https:\/\//, '');
      rows.push([u.length > 72 ? u.slice(0, 69) + '...' : u, s.problems.size ? [...s.problems].join(', ') : 'ok', s.where.size, [...s.where].slice(0, 3).join(', ') + (s.where.size > 3 ? ', …' : '')]);
    }
    rows.sort((a, b) => (b[1] !== 'ok') - (a[1] !== 'ok') || b[2] - a[2]);
    const noCsp = pages.length - csp;
    return L.result(module.exports, { scoped: allPages,
      pass: bad === 0 && noCsp === 0, total: bad + noCsp,
      summary: `${bad} of ${seen.size} outside URLs have problems; ${noCsp} of ${pages.length} pages have no content security policy`,
      head: ['url', 'problems', 'files', 'used in'], rows,
      notes: ['SRI exempt (cannot carry a fixed hash): ' + c.integrityExempt.join(', '), ...(fragments.length ? [`${fragments.length} HTML fragments not counted as pages (their CSP is the host page's): ${[...new Set(fragments.map((f) => f.split('/').slice(0, 3).join('/')))].join(', ')}`] : [])],
    });
  },
};
L.cli(module);
