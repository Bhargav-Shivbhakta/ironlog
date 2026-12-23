// Mounts every section on the page, in page order: section.js exports mount(root). A section that fails is reported and skipped;
// the others still run. The modules load in parallel and mount in one task, so sections that share a kit see each other at once.
export async function boot(doc = document) {
  const roots = [...doc.querySelectorAll('[data-ls]')];
  const mods = await Promise.all(roots.map((r) => (r.hasAttribute('data-ls-js') ? import(`./sections/${r.dataset.lsBase}/section.js`).catch((e) => { console.error('landing: could not load ' + r.dataset.lsBase, e); r.dataset.lsFailed = ''; return null; }) : null)));
  const done = [];
  roots.forEach((r, i) => {
    const m = mods[i]; if (!m || typeof m.mount !== 'function') return;
    try { m.mount(r); done.push(r.dataset.ls); } catch (e) { console.error('landing: ' + r.dataset.ls + ' failed to start', e); r.dataset.lsFailed = ''; }
  });
  doc.documentElement.dataset.lpMounted = done.join(' ');
  return done;
}
// a static design page (site/landing/<variant>/) runs boot alone; site/index.html runs it through landing.js after the config
if (document.documentElement.hasAttribute('data-lp-static')) boot();
