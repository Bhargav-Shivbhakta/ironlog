// To-Do on a laptop (701 px and wider, design/laptop-pages-a.html): #todo is one page beside the Hub sidebar. Its tabs are #todo?tab=upcoming and so on.
// This file is the only part on the first load; laptop.js loads when the page is opened. A phone gets the same page full screen above the tab bar
// (CEO 2026-12-24, gap 5 mockup): one column, quiet rows, the open task over the list.
export function hookLaptop(widget) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return widget;
  let loading = null, page = null, cur = null;
  const nameOf = (r) => String((r && r.name) || '').replace(/^#?\/?/, '').split('?')[0];
  const mine = () => { const n = nameOf(cur); return n === 'todo' || n.startsWith('todo-'); };          // the routed pages (#todo-search) open over this one
  const sync = async () => {
    if (!mine()) { if (page) page.close(); return; }
    if (!loading) loading = import('./laptop.js').then((m) => (page = m.createLaptop(widget.ctx)));
    await loading; if (mine()) await page.open(nameOf(cur) === 'todo' ? (cur.params || {}) : null);
  };
  const route = widget.route;
  widget.route = async (r) => { cur = r; await sync(); return route(r); };
  window.addEventListener('resize', () => { if (cur) sync().catch((e) => console.error(e)); });
  return widget;
}
