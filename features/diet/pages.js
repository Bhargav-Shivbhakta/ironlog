// The app pages as routed pages: the same views as the sheets, drawn full height (laptop, or when the shell routes to #diet-<name>).
// openPage returns the same handle shape as core/ui/sheet's openSheet ({el, body, close}), so widget.js draws a page and a sheet with the same code.
import { ic, esc } from './html.js';

// route names the shell adds to its table (core/router/routes.js): door 'diet', no needs
export const PAGE_VIEWS = ['library', 'recipes', 'recipe', 'foods', 'food', 'slots', 'history', 'progress', 'goals', 'cook', 'programme', 'backup'];
export const PAGE_ROUTES = Object.fromEntries(['library', 'recipes', 'foods', 'slots', 'history', 'progress', 'goals', 'cook', 'programme', 'backup'].map((n) => ['diet-' + n, { door: 'diet', title: { library: 'Recipes and more', recipes: 'Recipes', foods: 'Ingredients', slots: 'Meals of the day', history: 'History', progress: 'Progress', goals: 'Daily goals', cook: 'Cook together', programme: 'Programme menu', backup: 'Save or restore' }[n], needs: [] }]));
export const routeOf = (view) => (view === 'recipe' ? 'diet-recipes' : view === 'food' ? 'diet-foods' : 'diet-' + view);
export const viewOf = (route) => { const v = String(route || '').replace(/^#?\/?/, '').split('?')[0].replace(/^diet-/, ''); return PAGE_VIEWS.includes(v) && v !== 'recipe' && v !== 'food' ? v : null; };

export function openPage({ title = '', onClose = () => {}, host = document.body } = {}) {
  const el = document.createElement('section'); el.className = 'd-page'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Diet');
  el.innerHTML = `<header class="d-page-head"><button type="button" class="icon-btn" data-act="d.close" aria-label="Back">${ic('chevron-left')}</button><h3 tabindex="-1">${esc(title)}</h3></header><div class="sheet-body d-page-body"></div>`;
  host.append(el); const body = el.querySelector('.sheet-body');
  let closed = false;
  return { el, body, close() { if (closed) return; closed = true; el.remove(); onClose(); }, isPage: true };
}
