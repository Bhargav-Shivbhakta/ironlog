// TEMPORARY verifier probe (not committed): runs ui-check.js with data-theme="dark" forced on the page (kit dark.css).
const srvPath = require.resolve('./srv'); const orig = require(srvPath);
require.cache[srvPath].exports = (o) => orig({ ...o, init: () => {
  const f = () => { const h = document.documentElement; if (h.getAttribute('data-theme') !== 'dark') h.setAttribute('data-theme', 'dark');
    document.querySelectorAll('[data-theme="light"]').forEach(e => e.setAttribute('data-theme', 'dark'));
    const m = document.querySelector('meta[name=color-scheme]'); if (m && m.content !== 'dark') m.content = 'dark'; };
  new MutationObserver(f).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('DOMContentLoaded', f); } });
require('./ui-check.js');
