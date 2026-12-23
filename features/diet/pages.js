// The app pages as routed pages: the same views as the sheets, drawn full height (laptop, or when the shell routes to #diet-<name>).
// openPage returns the same handle shape as core/ui/sheet's openSheet ({el, body, close}), so widget.js draws a page and a sheet with the same code.
import { ic, esc } from './html.js';

// route names the shell adds to its table (core/router/routes.js): door 'diet', no needs
export const PAGE_VIEWS = ['library', 'recipes', 'recipe', 'foods', 'food', 'slots', 'history', 'progress', 'goals', 'cook', 'programme', 'backup', 'nutrients', 'fasting', 'meds', 'importer', 'report', 'dayp', 'mealsp', 'rview'];
const UNROUTED = ['nutrients', 'fasting', 'meds', 'importer', 'report', 'dayp', 'mealsp', 'rview'];          // pages of the laptop layout with no address of their own yet
export const PAGE_ROUTES = Object.fromEntries(['library', 'recipes', 'foods', 'slots', 'history', 'progress', 'goals', 'cook', 'programme', 'backup'].map((n) => ['diet-' + n, { door: 'diet', title: { library: 'Recipes and more', recipes: 'Recipes', foods: 'Ingredients', slots: 'Meals of the day', history: 'History', progress: 'Progress', goals: 'Daily goals', cook: 'Cook together', programme: 'Programme menu', backup: 'Save or restore' }[n], needs: [] }]));
export const routeOf = (view) => (UNROUTED.includes(view) ? null : view === 'recipe' ? 'diet-recipes' : view === 'food' ? 'diet-foods' : 'diet-' + view);
export const viewOf = (route) => { const v = String(route || '').replace(/^#?\/?/, '').split('?')[0].replace(/^diet-/, ''); return PAGE_VIEWS.includes(v) && v !== 'recipe' && v !== 'food' ? v : null; };

// the desktop page's own styles load with the first page (they are not part of the first screen)
export function pageStyles(doc = document) {
  const href = new URL('./diet-desktop.css', import.meta.url).href;          // the same in the source tree and beside the built chunks
  if (doc.querySelector('link[data-diet-desk]')) return;
  const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.dataset.dietDesk = ''; doc.head.append(l);
}
// A page sits beside the sidebar; what it covers is inert, so Tab never walks into hidden controls; Escape closes it and focus goes back.
export function openPage({ title = '', onClose = () => {}, host = document.body } = {}) {
  const doc = host.ownerDocument, win = doc.defaultView; pageStyles(doc);
  const el = doc.createElement('section'); el.className = 'd-page'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Diet');
  if (/\/app\/diet\//.test(win.location.pathname)) el.dataset.door = '';
  el.innerHTML = `<header class="d-page-head"><button type="button" class="icon-btn" data-act="d.close" aria-label="Back">${ic('chevron-left')}</button><h2 class="d-brand">Diet</h2><nav class="d-tabs" aria-label="Diet pages"></nav><span class="d-top"></span></header><div class="sheet-foot d-actions"></div><div class="d-cols"><div class="d-main"><div class="d-title"><h3 tabindex="-1">${esc(title)}</h3></div><div class="sheet-body d-page-body"></div></div><aside class="d-aside" aria-label="About this page"></aside></div>`;
  const app = doc.getElementById('app-root'), marked = new Set();
  const cover = () => {
    const wide = win.innerWidth > 700, side = app && app.querySelector('.hn-side'), r = wide && side ? side.getBoundingClientRect() : null;
    el.style.setProperty('--d-side', r && r.width ? Math.round(r.right) + 'px' : '0px');
    // what the page hides: everything but the sidebar on a laptop, everything on a phone
    const hidden = app ? (r && r.width ? app.querySelectorAll('.shell-main, .shell-grid > .panel, .hn-bar') : [app]) : [];
    for (const x of marked) if (![...hidden].includes(x)) { x.inert = false; x.style.visibility = ''; marked.delete(x); }
    for (const x of hidden) if (!x.inert) { x.inert = true; marked.add(x); }
    // beside a sidebar the covered screen is not painted either: its text and links must not lie under this page's (the phone page is full screen)
    for (const x of marked) x.style.visibility = r && r.width ? 'hidden' : '';
  };
  const key = (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || el.dataset.sheetName === 'dayp' || doc.querySelector('.sheet:not(.is-leaving), .su-overlay, [role="menu"]:not([hidden])')) return;
    e.preventDefault(); el.querySelector('[data-act="d.close"]').click();
  };
  host.append(el); cover(); doc.addEventListener('keydown', key); win.addEventListener('resize', cover);
  const mo = new win.MutationObserver(cover); if (app) mo.observe(app, { childList: true }); mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-side'] });
  const late = win.setTimeout(cover, 320);                 // the sidebar's own fold animation
  let closed = false;
  win.requestAnimationFrame(() => { if (!closed && !el.contains(doc.activeElement)) el.querySelector('h3').focus({ preventScroll: true }); });
  return { el, body: el.querySelector('.sheet-body'), isPage: true, close() {
    if (closed) return; closed = true; const had = el.contains(doc.activeElement), view = el.dataset.sheetName;
    mo.disconnect(); win.clearTimeout(late); doc.removeEventListener('keydown', key); win.removeEventListener('resize', cover); for (const x of marked) { x.inert = false; x.style.visibility = ''; } el.remove(); onClose();
    if (had) win.setTimeout(() => { const back = doc.querySelector(`#app-root a[href="#diet-${view}"]`) || doc.querySelector('#app-root [data-act="d.menu"]') || doc.getElementById('main'); if (back && !doc.querySelector('.d-page')) back.focus({ preventScroll: true }); }, 60);
  } };
}
