// The Grocery app pages as routed pages: the same views as the sheets, drawn full height (laptop, or when the shell routes to #grocery-<name>).
// openPage returns the same handle shape as core/ui/sheet's openSheet ({el, body, close}), so widget.js draws a page and a sheet with the same code.
// The route names go into the shell's table (core/router/routes.js): `PAGE_ROUTES` is exported from register.js (see README, Questions).
import { ic, esc } from './html.js';

export const PAGE_TITLES = { list: 'Shopping list', pantry: 'Pantry', prices: 'Price book', products: 'Products', history: 'Trips and budget', insights: 'Insights', settings: 'Scan, receipts and helpers', cook: 'Cook together' };
export const PAGE_VIEWS = Object.keys(PAGE_TITLES);
export const PAGE_ROUTES = Object.fromEntries(PAGE_VIEWS.map((n) => ['grocery-' + n, { door: 'grocery', title: PAGE_TITLES[n], needs: [] }]));
export const routeOf = (view) => 'grocery-' + view;
// laptop.js (701 px and wider) draws the page views itself: it claims them here, and the controller then does not open its own page
let taker = null; export const setTaker = (f) => { taker = f; };
export const takeOver = async (n, arg) => (taker ? taker(n, arg) : false);
export const viewOf = (route) => { const r = String(route || '').replace(/^#?\/?/, '').split('?')[0]; const v = r.replace(/^grocery-/, ''); return /^grocery-/.test(r) && PAGE_VIEWS.includes(v) ? v : null; };

export function openPage({ title = '', onClose = () => {}, host = document.body } = {}) {
  const el = document.createElement('section'); el.className = 'g-page'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Grocery');
  el.innerHTML = `<header class="g-page-head"><button type="button" class="icon-btn" data-act="g.close" aria-label="Back">${ic('chevron-left')}</button><h3 tabindex="-1">${esc(title)}</h3></header><div class="sheet-body g-page-body"></div>`;
  // the page covers the screen, so what is behind it is taken out of sight, reading order and focus until it closes (overlays such as the toast stay)
  const hidden = [...document.body.children].filter((x) => x !== el && x.id !== 'overlay-root' && !/^(SCRIPT|STYLE|LINK)$/.test(x.tagName) && x.style.visibility !== 'hidden');
  hidden.forEach((x) => { x.style.visibility = 'hidden'; });
  host.append(el); const body = el.querySelector('.sheet-body'); let closed = false;
  return { el, body, close() { if (closed) return; closed = true; el.remove(); hidden.forEach((x) => { x.style.visibility = ''; }); onClose(); }, isPage: true };
}
