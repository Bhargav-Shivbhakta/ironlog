// An app door opens the whole app, not only its widget. door.js loads this only when an app is opened and calls enterApp() (the first call counts). Today stays the widget board.
//   Water, Schedule   laptop: their own laptop pages (#water-plan, #schedule-week and the other tabs); phone: the widget
//   Budget         its own page on the laptop and the phone (CEO 2026-12-23: full page, 6 tabs on top; features/budget/laptop.js)
//   Calendar       laptop: its own page (#calendar-week and the other tabs, features/calendar/laptop.js); phone: the widget
//   Skin, Pledge   their own app screens (registerSkin's mountApp, features/pledge/app.js), phone and laptop. Their tabs are routes: #skin-shelf, #pledge-recap.
//   Grocery        laptop: its own laptop pages (#grocery-list and the other tabs); phone: the widget with its sheets.
//   the others     the app's widget using the whole page; on a laptop, links to the app's routed pages (Training, Diet, To-Do, Chores).
// Nothing of an app is rebuilt here. The layout is features/integration/app-entry.css.

export const APPS = ['training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'calendar', 'clock', 'notes', 'water'];
// budget 'settings': Settings v2's laptop tab (features/settings/page.js mountTab)
const TABS = { budget: ['today', 'overview', 'tx', 'bills', 'cash', 'subs', 'accounts', 'invest', 'income', 'debt', 'shared', 'forecast', 'tax', 'settings'], schedule: ['today', 'week', 'routine', 'insights', 'settings'], calendar: ['month', 'week', 'day', 'list', 'settings'], water: ['day', 'plan', 'insights', 'settings'], skin: ['today', 'routine', 'shelf', 'photos', 'insights', 'settings'], pledge: ['today', 'pledges', 'recap', 'partner', 'settings'], training: ['today', 'progress', 'history', 'programme', 'settings'] };
// the pages of an app that a laptop lists beside its title (each is a route already; "Recently deleted" of Training is reached from History)
export const PAGE_LINKS = {
  training: ['progress', 'history', 'backup'],
  diet: ['library', 'recipes', 'foods', 'slots', 'history', 'progress', 'goals', 'cook', 'programme', 'backup'],
  todo: ['search', 'board', 'insights', 'filters', 'templates', 'capture', 'share', 'exchange', 'bin', 'settings'],
  chores: ['hub', 'history', 'people', 'points', 'season', 'weather', 'link', 'helpers', 'services', 'backup'],
};
const LAPTOP = { clock: () => import('../features/clock/laptop.js'), chores: () => import('../features/chores/laptop.js'), pledge: () => import('../features/pledge/laptop.js'), training: () => import('../features/training/laptop.js') };
const PHONE_WIDGET = ['water', 'calendar', 'schedule'], OWN_PAGE = ['budget'];       // their own page is the laptop's only
const title = (n) => n[0].toUpperCase() + n.slice(1);
export const appOf = (route) => { const a = String(route || '').split('-')[0]; return APPS.includes(a) ? a : null; };

let entered = false, ROUTES = {};
export function enterApp({ win, router, registry, owned, ROUTES: table }) {
  if (entered) return; entered = true;
  // the shell's route table is passed in (so this file shares no module with the shell) and gets the routes it does not have yet: the tabs of Skin and
  // Pledge, and Notes (a screen of the Today door)
  ROUTES = table;
  for (const [app, tabs] of Object.entries(TABS)) for (const t of tabs) ROUTES[`${app}-${t}`] = ROUTES[`${app}-${t}`] || { door: app, title: title(app), needs: [] };
  for (const app of ['notes']) ROUTES[app] = ROUTES[app] || { door: 'today', title: title(app), needs: [] };
  const doc = win.document, root = doc.getElementById('app-root'), html = doc.documentElement;
  const rel = 'features/integration/app-entry.css', link = doc.createElement('link'); link.rel = 'stylesheet';
  link.href = new URL((win.__assets && win.__assets[rel]) || rel, new URL('../', import.meta.url)).href; doc.head.append(link);
  // a media query, not innerWidth: innerWidth makes the browser finish style and layout first, and this runs right after the shell draws
  // (30-38 ms of forced layout inside the first draw on every app door, A10 2026-12-23); it is the CSS breakpoint's own test
  const mqWide = win.matchMedia ? win.matchMedia('(min-width: 701px)') : null, wide = () => (mqWide ? mqWide.matches : win.innerWidth >= 701);
  const screens = {}, shown = {};   // shown: the screen in use per app (laptop and phone screens differ)
                 // app -> {el, open(tab)}: the app's own screen, kept while the door is open
  const here = () => { const r = router.current(); const app = r && appOf(r.name); return app && owned(app) ? { app, name: r.name, sub: r.name.slice(app.length + 1) } : null; };
  const failed = (e) => console.error(e);

  async function makeScreen(app) {
    const handle = await registry.ensure(app), el = doc.createElement('div');
    el.className = 'door-screen'; el.dataset.app = app; el.setAttribute('data-private', '');          // never kept in the first-paint snapshot
    if (app === 'skin') return { el, open: (tab) => { if (tab) handle.app.A.tab = tab; return handle.widget.mountApp(el); } };
    // Clock, Chores and Pledge have their own laptop pages (design/laptop-pages-a.html, -b.html); a phone keeps the widget, or Pledge its app screen
    if (LAPTOP[app] && wide()) { const { mountLaptop } = await LAPTOP[app](); let page = null; el.classList.add('lpage');
      return { el, open: async (tab) => { if (!page) page = await mountLaptop(el, { handle, tab }); else await page.go(tab); } }; }
    if (PHONE_WIDGET.includes(app) || OWN_PAGE.includes(app)) return { el, open: (tab) => handle.widget.mountApp(el, tab) };   // the laptop pages; a phone keeps the widget
    const { mountApp } = await import('../features/pledge/app.js');
    let page = null; el.classList.add('papp');
    return { el, open: async (tab) => { if (!page) { page = await mountApp(el, { model: handle.model, widget: handle.widget, tab: tab || 'today' }); return; } if (tab) page.S.tab = tab; await page.draw(); } };
  }
  // put the screen or the page links into the landing the shell has just drawn (it redraws the whole page on every route)
  function place() {
    const at = here(); if (!at) return;
    const wrap = root.querySelector('.wgrid-wrap[data-app-page]'); if (!wrap || appOf(wrap.dataset.appPage) !== at.app) return;
    const s = shown[at.app];
    if (s && s.el && !(PHONE_WIDGET.includes(at.app) && !wide()) && !(LAPTOP[at.app] && at.app !== 'pledge' && !wide()) && !wrap.contains(s.el)) wrap.replaceChildren(s.el);
    const head = wrap.previousElementSibling, pages = PAGE_LINKS[at.app];
    if (pages && !(LAPTOP[at.app] && wide()) && head && head.classList.contains('lt') && !head.querySelector('.door-pages'))
      head.insertAdjacentHTML('beforeend', `<nav class="door-pages" aria-label="${title(at.app)} pages">${pages.map((p) => `<a class="btn btn--neutral btn--s" href="#${at.app}-${p}">${(ROUTES[`${at.app}-${p}`] || {}).title || title(p)}</a>`).join('')}</nav>`);
  }
  // Grocery's laptop pages are drawn by its own code (features/grocery/laptop.js): the landing shows the list
  async function grocery() {
    const h = await registry.ensure('grocery'); const at = here();
    if (at && at.name === 'grocery' && wide()) await h.widget.route({ name: 'grocery-list' });
    const now = router.current(); if (now && appOf(now.name) !== 'grocery') await h.widget.route(now);          // left while it was opening
  }
  async function open(changed) {
    const at = here();
    if (at) html.dataset.appDoor = at.app; else delete html.dataset.appDoor;
    if (at && LAPTOP[at.app] && wide()) html.dataset.laptopPage = at.app; else delete html.dataset.laptopPage;
    if (!at) return;
    if (at.app === 'grocery') { if (at.name === 'grocery' && wide()) await grocery(); place(); return; }
    const own = LAPTOP[at.app] && wide(), key = own ? at.app + ':laptop' : at.app;
    if (own || (TABS[at.app] && !(PHONE_WIDGET.includes(at.app) && !wide()))) {
      const fresh = !screens[key];
      if (fresh) screens[key] = makeScreen(at.app).catch((e) => { delete screens[key]; throw e; });
      const s = await screens[key]; screens[key] = s; shown[at.app] = s; const now = here(); if (!now || now.app !== at.app) return;
      place();               // on the page first: the app draws only into a connected element
      const tabs = TABS[at.app] || [];
      if (fresh || changed) await s.open(tabs.includes(now.sub) ? now.sub : (changed && !own ? tabs[0] : null));
      return;
    }
    place();
    await registry.ensure(at.app);          // its routed pages answer only once the app is in (registry.routed)
  }
  // a tap on an app's own tab is a step Back can undo
  win.addEventListener('click', (e) => {
    const at = here(); if (!at || !TABS[at.app] || !e.target.closest || !e.target.closest('.door-screen')) return;
    const t = e.target.closest('[data-act^="k.tab|"],[data-act^="wt.tab|"],[data-app-tab]'); if (!t) return;
    const tab = t.dataset.appTab || t.dataset.act.split('|')[1];
    if (TABS[at.app].includes(tab) && tab !== (at.sub || TABS[at.app][0])) win.setTimeout(() => router.go(`${at.app}-${tab}`), 0);
  }, true);
  router.on(() => open(true).catch(failed));
  // the shell's draw replaces the page, or (its very first draw, features/app.js) fills #main a frame after the shell: either way place the screen
  new win.MutationObserver((ms) => { if (ms.some((m) => m.target === root || m.target.id === 'main')) place(); }).observe(root, { childList: true, subtree: true });
  let was = wide(); win.addEventListener('resize', () => { if (wide() !== was) { was = wide(); open(false).catch(failed); } });
  return open(true).catch(failed);
}
