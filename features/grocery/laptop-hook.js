// Grocery on a laptop (701 px and wider, design/grocery-10.html l2-l12): the app's views are one desktop page (laptop.js), not phone sheets.
// This file is the only part on the first load: it claims the page views (pages.js setTaker) and the #grocery-<name> routes; laptop.js loads when one is opened.
import { setTaker, PAGE_VIEWS } from './pages.js';

export const LAP_PAGES = ['list', 'shop', 'meals', 'staples', 'pantry', 'cook', 'family', 'automations', 'add', 'send', 'finish', 'prices', 'history', 'insights', 'settings', 'gsettings', 'products', 'stores', 'more'];
// a phone sheet that is part of a desktop page: [page, the part of it to open]
const PART = { smart: ['meals'], lunch: ['meals'], cycle: ['staples', 'cycle'], useup: ['pantry'], cappaste: ['add', 'cappaste'], capcheck: ['add', 'capcheck'], onway: ['family'] };
const nameOf = (route) => { const x = /^grocery-([a-z]+)$/.exec(String((route && route.name) || '').replace(/^#?\/?/, '').split('?')[0]); return x && LAP_PAGES.includes(x[1]) ? x[1] : null; };

export function hookLaptop(widget, deps) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return widget;
  let loading = null, live = null;
  const wide = () => window.innerWidth >= 701;
  const lap = () => loading || (loading = import('./laptop.js').then((x) => (live = x.createLaptop(widget, deps))));
  setTaker(async (n, arg) => { const [page, part] = PART[n] || [n]; if (!wide() || !LAP_PAGES.includes(page)) return false; await (await lap()).show(page, { part, arg }); return true; });
  const route = widget.route;
  widget.route = async (r) => { const n = nameOf(r);
    if (n && wide()) return (await lap()).show(n, { routed: true });
    if (live) live.close({ routed: true });
    // a phone deep link to a view that has no routed page of its own opens its sheet (A4)
    if (n && !PAGE_VIEWS.includes(n)) { await widget.ready(); return widget.show(n === 'meals' ? 'smart' : n); }
    return route(r); };
  window.addEventListener('resize', () => { if (live && !wide()) live.close({ routed: false }); });
  return widget;
}
