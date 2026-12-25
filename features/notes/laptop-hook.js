// Notes as its own page: on a laptop (701 px and wider) beside the Hub sidebar (design/laptop-pages-a.html, Notes); on a phone (CEO 2026-12-24,
// gap 1 mockup) the same page full screen above the tab bar: the list, and a note or list opened over it with a way back.
// This file is the only part on the first load; laptop.js loads when the page is opened.
export function hookLaptop(widget) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return widget;
  let loading = null, page = null, on = false;
  const load = () => loading || (loading = Promise.all([import('./laptop.js'), widget.live()]).then(([m, l]) => (page = m.createLaptop(widget.ctx, l))));
  const sync = async () => { if (on) await (await load()).open(); else if (page) page.close(); };
  widget.route = (r) => { on = String((r && r.name) || '').replace(/^#?\/?/, '').split('?')[0] === 'notes'; return sync(); };
  window.addEventListener('resize', () => { if (on) sync(); });
  return widget;
}
