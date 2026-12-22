// To-Do's bigger screens as routed pages on a laptop (same idea as Diet's pages.js): the same content as the sheets, drawn full height, with its own address (#todo-search ...).
// openPage returns the same handle shape as core/ui/sheet's openSheet ({el, body, close}), so ui.js draws a page and a sheet with the same code.
import { ic, esc } from './html.js';

export const PAGE_VIEWS = ['search', 'board', 'insights', 'settings', 'filters', 'templates', 'exchange', 'share', 'bin', 'capture'];
const TITLES = { search: 'Search To-Do', board: 'Board and urgency', insights: 'To-Do insights', settings: 'To-Do settings', filters: 'Lists and filters', templates: 'Templates', exchange: 'Import and export', share: 'Share a list', bin: 'Recently deleted', capture: 'Paste or say a list' };
// route names the shell adds to its table (core/router/routes.js): door 'todo', no needs
export const PAGE_ROUTES = Object.fromEntries(PAGE_VIEWS.map((n) => ['todo-' + n, { door: 'todo', title: TITLES[n], needs: [] }]));
export const routeOf = (view) => 'todo-' + view;
// only To-Do's own addresses: a bare 'settings' or 'search' is the shell's screen, not To-Do's
export const viewOf = (route) => { const r = String(route || '').replace(/^#?\/?/, '').split('?')[0], v = r.replace(/^todo-/, ''); return r.startsWith('todo-') && PAGE_VIEWS.includes(v) ? v : null; };

export function openPage({ title = '', onClose = () => {}, host = document.body } = {}) {
  const el = document.createElement('section'); el.className = 't-page'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'To-Do');
  el.innerHTML = `<header class="t-page-head"><button type="button" class="icon-btn" data-act="td.sheet.close" aria-label="Back">${ic('chevron-left')}</button><h3 tabindex="-1">${esc(title)}</h3></header><div class="sheet-body t-page-body"></div>`;
  host.append(el); const body = el.querySelector('.sheet-body'); let closed = false;
  return { el, body, close() { if (closed) return; closed = true; el.remove(); onClose(); }, isPage: true };
}
