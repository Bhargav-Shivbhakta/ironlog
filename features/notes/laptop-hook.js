// Notes on a laptop (701 px and wider): the route #notes is one page beside the Hub sidebar (design/laptop-pages-a.html, Notes).
// This file is the only part on the first load; laptop.js loads when the page is opened.
export function hookLaptop(widget) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return widget;
  let loading = null, page = null, on = false;
  const wide = () => window.innerWidth >= 701;
  const load = () => loading || (loading = Promise.all([import('./laptop.js'), widget.live()]).then(([m, l]) => (page = m.createLaptop(widget.ctx, l))));
  const sync = async () => { if (on && wide()) await (await load()).open(); else if (page) page.close(); };
  widget.route = (r) => { on = String((r && r.name) || '').replace(/^#?\/?/, '').split('?')[0] === 'notes'; return sync(); };
  window.addEventListener('resize', () => { if (on) sync(); });
  return widget;
}
