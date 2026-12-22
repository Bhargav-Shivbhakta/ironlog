// The Chores app screens as routed pages: the same views as the sheets, drawn full height. openPage returns the same handle shape as core/ui/sheet's openSheet
// ({el, body, close}), so host.js draws a page and a sheet with the same code. The route names are added to the shell's table by the lead (core/router/routes.js):
//   import { PAGE_ROUTES } from '../features/chores/register.js'  ->  { 'chores-history': {door: 'chores', title: 'History and performance', needs: []}, ... }
import { ic, esc } from './html.js';

export const PAGE_TITLES = { hub: 'Chores tools', daily: 'Today’s plan', allowance: 'Allowance', people: 'People and you', history: 'History and performance', link: 'Link to Schedule', backup: 'Backup and restore', points: 'Points and rewards', season: 'Seasons and projects', weather: 'Weather', helpers: 'Helper links', services: 'Connections' };
export const PAGE_VIEWS = Object.keys(PAGE_TITLES);
export const PAGE_ROUTES = Object.fromEntries(PAGE_VIEWS.map((n) => ['chores-' + n, { door: 'chores', title: PAGE_TITLES[n], needs: [] }]));
export const routeOf = (view) => 'chores-' + view;
export const viewOf = (route) => { const v = String(route || '').replace(/^#?\/?/, '').split('?')[0].replace(/^chores-/, ''); return PAGE_VIEWS.includes(v) && /^chores-/.test(String(route || '').replace(/^#?\/?/, '')) ? v : null; };

// `inside` = a laptop page's slot: the page sits in it, under the sidebar and tabs, and nothing else is hidden
export function openPage({ title = '', onClose = () => {}, host = document.body, inside = null } = {}) {
  const el = document.createElement('section'); el.className = 'c-page'; el.dataset.app = 'chores'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Chores');
  el.innerHTML = `<header class="c-page-head"><button type="button" class="icon-btn" data-act="c.page.close" aria-label="Back">${ic('chevron-left')}</button><h3 tabindex="-1">${esc(title)}</h3></header><div class="sheet-body c-page-body"></div>`;
  // the page covers the screen, so what is behind it is taken out of sight, reading order and focus until it closes (overlays such as the toast stay)
  const hidden = inside ? [] : [...document.body.children].filter((x) => x !== el && x.id !== 'overlay-root' && !/^(SCRIPT|STYLE|LINK)$/.test(x.tagName) && x.style.visibility !== 'hidden');
  hidden.forEach((x) => { x.style.visibility = 'hidden'; });
  (inside || host).append(el); const body = el.querySelector('.sheet-body'); let closed = false;
  return { el, body, close() { if (closed) return; closed = true; el.remove(); hidden.forEach((x) => { x.style.visibility = ''; }); onClose(); },
    // a page opened before the laptop frame was ready (a deep link) moves into it
    adopt(box) { hidden.forEach((x) => { x.style.visibility = ''; }); hidden.length = 0; box.append(el); }, isPage: true };
}
