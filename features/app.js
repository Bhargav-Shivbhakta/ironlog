// The app shell for one door: draws the chrome and the current route, routes every [data-act] click, owns toast and the
// quick-add / paywall sheets. Today's own behaviour is in features/today/today.js; other screens are in views.js.
import { shellHTML, APPS, GROUPS } from './chrome.js';
import { ROUTES } from '../core/router/routes.js';
import { titled } from '../core/brand.js';
import { landingView } from './views.js';
import * as prefs from './today/prefs-store.js';
import { dateKey } from '../engines/time/civil.js';
import { widgetHTML } from './today/frames.js';
import { toast } from '../core/ui/toast.js';
import { sheetCount } from '../core/ui/sheet.js';
import { icon as ic } from '../core/ui/icon.js';
import { placeToast } from './toast-place.js';
import { yieldToMain, yieldFrame } from '../core/ui/yield.js';
import { whenNotTyping } from '../core/ui/typing.js';
import { isWide } from '../core/ui/viewport.js';

export function createApp({ root, door, router, registry, owned, store, time, identity, doorUrl, hub = null, signOut = null, account = identity, people = null }) {
  const doc = root.ownerDocument, win = doc.defaultView;
  // Settings, the Add sheet and the banner's numbers load when used (the shell budget); doors/look-boot.js has already put the saved look on the page
  for (const [k, v] of Object.entries(prefs.getJSON('icons', {}))) if (APPS[k] && v.icon) APPS[k][1] = v.icon;
  // a stylesheet the screens here need (the release build ships it under a hashed name)
  const style = (rel) => { const href = new URL((win.__assets && win.__assets[rel]) || rel, new URL('../', import.meta.url)).href; const built = !!(win.__assets && win.__assets[rel]); const url = built ? href : new URL('../' + rel, import.meta.url).href; if (!doc.querySelector(`link[href="${url}"]`)) { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = url; doc.head.append(l); } };
  style('features/today/today-settings.css');
  // the release build keeps the Today screen's own rules in a second sheet (tools/release/css.js splitBoard): app/index.html links it; on another door
  // it is added right after Today's sheet, and waited for, before Today is first drawn
  const boardSheet = () => new Promise((done) => {
    const rel = win.__assets && win.__assets['today:board'], main = win.__assets && win.__assets['features/today/today.css'];
    if (!rel) return done();
    const at = (x) => new URL(x, new URL('../', import.meta.url)).href, links = [...doc.querySelectorAll('link[rel="stylesheet"]')];
    if (links.some((l) => l.href === at(rel))) return done();
    const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = at(rel); l.onload = l.onerror = () => done();
    const after = links.find((x) => x.href === at(main)); if (after) after.after(l); else doc.head.append(l);
  });
  // the biggest size an app's page can use: the wide one on a laptop where the app has it, else Large
  // a routed page of an app ('diet-library') is drawn over that app's own widget
  const kindOf = (name) => (registry.get(name) ? name : name.split('-')[0]);
  // Training's phone page is its Tall widget (CEO 2026-12-25: the sets, the actions and Up next with no empty band; app-entry.css lets it grow and scroll)
  const pageSize = (name) => (typeof window === 'undefined' ? 'L' : isWide() ? (registry.supports(name, 'W') ? 'W' : 'L') : name === 'training' && registry.supports(name, 'T') ? 'T' : 'L');      // no forced layout in the draw
  let firstDraw = true, lastHtml = '', liveDrawn = false, stopGuard = null, busy = false, dirty = false, search = '', today = null, todayP = null;
  // Today's own behaviour (board, edit, swipe, sheets: ~45 KB) loads when Today is drawn or when one of its actions is needed; another door's landing screen does not carry it
  const ensureToday = () => todayP || (todayP = Promise.all([import('./today/today.js'), boardSheet()]).then(([{ createToday }]) => (today = createToday({ store, registry, owned, time, identity, notify, render: () => render(), viewing: () => !!people?.viewing, open: (app) => act('open', app) }))));
  // a toast waits until a sheet that is closing has left the screen, so it never sits on top of the sheet's buttons
  const notify = (message, { undo = false } = {}) => {
    const show = () => { toast({ message, action: undo ? { label: 'Undo', run: () => today && today.acts['lay.undo']() } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show());
    wait();
  };
  const nameOf = () => identity.me()?.displayName || 'there';
  // the sidebar's groups are the Apps screen's own categories (HUB-040…043), hidden apps left out; the profile row names the household
  const groups = () => { const c = prefs.getJSON('apps', null) || {}, hid = c.hidden || [], seen = new Set(), keep = (l) => (Array.isArray(l) ? l : []).filter((k) => APPS[k] && !hid.includes(k) && !seen.has(k) && seen.add(k));
    return [...(Array.isArray(c.cats) ? c.cats : GROUPS.map(([name, apps]) => ({ name, apps }))), { name: 'Not sorted', apps: Object.keys(APPS) }].map((g) => ({ name: String((g && g.name) || '').slice(0, 24), apps: keep(g && g.apps) })).filter((g) => g.name && g.apps.length); };
  const meRow = () => { const m = account.me() || {}, p = account.partner()?.displayName; return { name: m.displayName || 'You', sub: p ? 'Home with ' + p : m.email || '' }; };
  // the navigation's own controls (folding, Search, the profile menu): features/shell.js, loaded after the first screen or with the first use
  let shellP = null;
  const nav = () => shellP || (shellP = import('./shell.js').then((m) => { m.connect(navCtx); return m; }));

  // ----- the banner, Now and the day rings read what the widgets read -----
  let day = null, dayTimer = 0;
  const todayKey = () => dateKey(time.now(), time.zone());
  const fillDay = () => { if (!day) return; feed.fill(root, day); root.dataset.day = '1'; };
  let feed = null, feeding = null;          // features/today/day-feed.js: reads the numbers and keeps them current (loads with its first use)
  const readBanner = async () => {
    if (!hub || (router.current() || { name: door.landing }).name !== 'today') return;
    feeding = feeding || import('./today/day-feed.js').then((m) => (feed = m.createDayFeed({ hub, owned, root, win, soon: () => soon() })));
    day = (await (await feeding).read()) || day; fillDay(); feed.follow(); today?.refreshCards?.();
  };
  const soon = (ms = 300) => { clearTimeout(dayTimer); dayTimer = setTimeout(() => readBanner().catch(() => {}), ms); };
  setTimeout(() => {
    if (door.id === 'today') { import('./today/quick-add.js').catch(() => {}); }       // ready before the first tap, so the keyboard opens with the sheet
    withSheets((x) => x.later());
  }, 1200);
  const minute = setInterval(() => { if (!doc.hidden) soon(0); }, 60000);

  // ----- what the Settings sheets and the Add sheet need -----
  const refresh = () => { registry.refreshAll?.(); soon(150); };
  // the Settings sheets, the Add sheet and the paywall (features/app-sheets.js) load with their first use
  let sheets = null;
  const withSheets = (f) => (sheets = sheets || import('./app-sheets.js').then((m) => m.createSheets({ root, account, people, owned, style, refresh, today: todayKey, hub, router, act: (k, v) => act(k, v), render: () => render(), signOut, notify, nameOf, win }))).then(f).catch((e) => { notify(e?.message || 'That did not open. Try again.'); });
  const voice = () => { if (prefs.get('voice') === '1') withSheets((x) => x.voice()); };
  async function render() {
    if (busy) { dirty = true; return; }
    busy = true;
    try { let again = false; do { dirty = false; await draw(again); again = true; } while (dirty); } finally { busy = false; }
  }
  // a redraw nobody asked for (an app finished loading, the profile arrived, a new day): not while someone is typing on the screen
  const redrawWhenIdle = () => whenNotTyping('screen', () => root, () => render());
  async function draw(again = false) {
    const route = router.current() || { name: door.landing }, name = route.name;
    const keep = document.activeElement?.dataset?.act, content = root.querySelector('.content'), scroll = content ? +content.dataset.last || 0 : 0;      // the place kept by the scroll listener below: reading scrollTop would force the whole layout inside this task
    // an app's first-run setup (#settings?p=setup:<app>) belongs to that app: the nav marks the app, in its colour, not Profile (launch check A4)
    const setupOf = name === 'settings' ? (/^setup:([a-z]+)$/.exec((route.params || {}).p || '') || [])[1] || null : null;
    const base = { route: name, setup: setupOf, app: setupOf || (name === 'today' || ['apps', 'search', 'settings', 'insights', 'notfound'].includes(name) ? 'today' : name), title: router.current()?.title || 'Today', owned, name: nameOf(), big: false, panelOn: true, groups: groups(), folded: prefs.getJSON('navFold', []), me: meRow() };
    let v = null, html, args;
    if (name === 'today') {
      const [t, tb] = await Promise.all([ensureToday(), import('./chrome-tools.js')]); v = await t.view();
      args = { ...base, ...v.tools, toolsHTML: tb.toolbarHTML({ ...base, ...v.tools }), main: v.main, sky: v.sky, panel: v.panel, paged: v.paged, phoneEditBar: v.phoneEditBar, edit: v.tools.edit };
    } else {
      const partner = identity.partner()?.displayName || '';
      const main = name === 'notfound' ? (await import('./not-found.js')).notFoundView({ door: door.id, landing: door.landing }) : name === 'apps' ? (await import('./apps-edit.js')).appsView({ owned, saved: prefs.getJSON('apps', null) }) : name === 'search' ? (await import('./search-view.js')).pageHTML(search) : name === 'insights' ? (await import('./today/insights-page.js')).pageHTML() : name === 'settings' ? await (await import('./settings/page.js')).view(route.params || {}, settingsCtx)
        : landingView({ app: name, title: base.title, inToday: door.id === 'today', widget: widgetHTML({ id: 'landing-' + name, type: kindOf(name), size: pageSize(kindOf(name)) }, { registry, owned, edit: false, size: pageSize(kindOf(name)) }) });
      // the sky band is for Today's own pages only: another app's header stays on its own background
      const band = (document.documentElement.dataset.look === 'daylight' && base.app === 'today' && name !== 'settings') ? '<div class="sky sky--band" aria-hidden="true"><canvas data-sky="app:today"></canvas><div class="noise"></div></div>' : '';
      args = { ...base, main: band + main };
    }
    html = shellHTML(args);
    // the same screen asked for again while it was being drawn (the route, the boot and an idle redraw all ask on open): what is on the page is kept,
    // widgets and all. Writing it again laid the whole board out a second time and filled every widget again (LAUNCH A10, laptop Today).
    const cmp = name === 'today' ? html.replace(/<button type="button" class="wxline"[^]*?<\/button>/g, '') : html;          // the weather line is brought up to date in place (today/weather.js paint)
    // An app's own door on a laptop is kept the same way: its landing is the app's own screen (doors/app-entry.js puts it in, data-app-door), not the widget,
    // and writing the page again took that screen out and put it back, a whole second layout of its laptop page (A10, Skin and Clock). Its
    // widget's upgrade (doors/door.js redrawUpgraded) has nothing to show there, so a redraw from outside the loop is kept too.
    const ad = document.documentElement.dataset.appDoor, appScreen = name !== 'today' && isWide() && !!ad && name.split('-')[0] === ad && !!root.querySelector('#main .wgrid-wrap[data-app-page]');
    const same = ((again && name === 'today') || appScreen) && cmp === lastHtml && (liveDrawn || !root.dataset.snapshot) && !!root.querySelector('#shell'); lastHtml = cmp; if (!same) liveDrawn = true;      // liveDrawn: the snapshot is gone after the first live draw, though its mark stays until the boot ends      // Today only: another app's page upgrades its widget with a redraw (doors/door.js redrawUpgraded)
    if (!same) root.removeAttribute('data-ready');           // set again once the widgets in view have their bodies (tests and tools wait for it)
    if (root.dataset.snapshot && typeof win.__snapFinish === 'function') win.__snapFinish();      // the snapshot is painted in steps (doors/snap.js): all of it, before its widgets are kept
    const kept = root.dataset.snapshot ? new Map([...root.querySelectorAll('.widget[data-id][data-state="ready"]')].map((w) => [w.dataset.id + '|' + w.dataset.size, w.outerHTML])) : null;      // the snapshot's filled widgets
    // the very first draw, with no snapshot on screen: the shell's frame in one frame, the main area in the next (A10: their first style and
    // layout together were the one 55-75 ms task on a laptop door). Later draws, and a snapshot already shown, are one step as before.
    // On a laptop the sidebar's app groups get a frame of their own too (the shell frame with the whole sidebar was still 50-65 ms).
    if (same) { /* kept */ }
    else if (firstDraw && !root.dataset.snapshot && args.main) {
      firstDraw = false; root.innerHTML = shellHTML({ ...args, main: '' });
      // the sidebar's own rows (brand, clock, Today, Search, profile) get a frame of their own too, before its app groups (A10 2026-12-25: the shell frame
      // with the sidebar's rows, icons and bars together was still the open's longest task on a laptop)
      const side = isWide() ? root.querySelector('.hn-side') : null, box = side ? side.querySelector('.hn-scroll') : null, grp = box ? [...box.querySelectorAll(':scope>.hn-grp')] : [];
      for (const g of grp) g.remove();
      const rows = side ? [...side.childNodes] : []; for (const r of rows) r.remove();
      if (rows.length) { await yieldFrame(); if (side.isConnected) side.append(...rows); }
      if (grp.length) { await yieldFrame(); if (box.isConnected) box.append(...grp); }
      await yieldFrame(); const m = root.querySelector('#main'); if (m && (!box || box.isConnected)) m.innerHTML = args.main; else root.innerHTML = html;
    }
    else { firstDraw = false; root.innerHTML = html; }
    if (kept) for (const w of root.querySelectorAll('.widget[data-id][data-state="loading"]')) { const old = kept.get(w.dataset.id + '|' + w.dataset.size); if (old) { const t = document.createElement('template'); t.innerHTML = old; w.replaceWith(t.content.firstElementChild); } }     // shown until the fresh body arrives: no flash back to a skeleton
    document.title = titled(name === 'today' ? 'Today' : base.title);
    if (/data:image/.test(prefs.get('icons', ''))) (await import('./today/settings-prefs.js')).paintIcons(root);       // uploaded pictures as app icons
    document.documentElement.toggleAttribute('data-inapp', !['today', 'apps', 'search', 'settings', 'insights', 'notfound'].includes(name));      // an app's own screen keeps its own background
    if (!people?.on && !window.matchMedia('(min-width: 701px)').matches) root.querySelectorAll('[data-act="person.menu"]').forEach((b) => { b.removeAttribute('aria-haspopup'); if (b.hasAttribute('aria-label')) b.setAttribute('aria-label', 'Account'); });
    root.classList.toggle('has-view', !!people?.viewing);
    if (people?.viewing || people?.house?.any()) stopGuard = (await import('./view-only.js')).viewScreen(root, people, nameOf(), stopGuard);
    else { if (stopGuard) { stopGuard(); stopGuard = null; } delete document.documentElement.dataset.readonlyApps; }
    if (name === 'apps') nav().then((m) => m.navCss()).catch(() => {});
    if (name === 'search') nav().then((m) => m.searchPage(root.querySelector('[data-search-page]'))).catch(() => {});
    if (name === 'insights') import('./today/insights-page.js').then((m) => m.mount(root.querySelector('[data-ins]'))).catch(() => notify('That did not open. Try again.'));
    if (name === 'settings') import('./settings/page.js').then((m) => m.mount(root, settingsCtx)).catch(() => {});
    if (name === 'apps' && hub) import('./apps-edit.js').then((m) => m.badges(root, hub, owned)).catch(() => {});
    if (name === 'today') {
      fillDay();
      if (doc.documentElement.dataset.look === 'daylight') { const B = await import('./today/banner-pick.js'), light = B.skyFor({ date: todayKey() }); if (light && hub) B.paintSky(root, light, async () => hub()).catch(() => {}); }
    }
    await yieldToMain();                         // the shell is in the page: let it paint before the board is dealt (no 500 ms first task)
    if (v && !same) await today.after(root, v.ctx); else if (v) today.weather(root);
    else if (registry.get(kindOf(name))) import('./today/frames.js').then(({ fillBodies }) => fillBodies(root, [{ id: 'landing-' + name, type: kindOf(name), size: pageSize(kindOf(name)) }], { registry, owned, edit: false })).then(() => { root.setAttribute('data-ready', '1'); if (route.params && route.params.open) import('./open-act.js').then((m) => m.runOpen(root, router, name)); else if (door.id === name) import('./settings/first-run.js').then((m) => m.maybeSetup(name, settingsCtx)).catch(() => {}); }).catch(() => root.setAttribute('data-ready', '1'));
    // the sky painter is fetched only when this screen has a sky (the Daylight look, Today's banner): app doors do without it
    if (root.querySelector('canvas[data-sky], .sky .noise')) await import('./today/sky.js').then((m) => m.paintSkies(root)).catch(() => {});
    if (name === 'today') soon(day ? 300 : 0);
    const c2 = root.querySelector('.content'); if (c2 && !(v && v.paged) && scroll) c2.scrollTop = scroll;
    if (keep) { try { root.querySelector(`[data-act="${CSS.escape(keep)}"]`)?.focus({ preventScroll: true }); } catch {} }
    placeToast();
  }

  // ----- clicks -----
  // A tap is answered by the kit's pressed state (core/ui/press.js, on pointer down). The work itself runs one frame later, so the press is painted first.
  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const [k, v] = a.dataset.act.split('|'); const link = a.tagName === 'A';
    if (link && (k === 'nav' || k === 'open' || (today && today.acts[k]))) e.preventDefault();
    deferWork(() => act(k, v, a, link));
  });
  const deferWork = (fn) => requestAnimationFrame(() => setTimeout(fn, 0));
  function act(k, v, a, link) {
    if (k === 'nav') router.go(v);
    else if (k === 'open') { const d = doorUrl(v); if (door.id === 'today' || !d) router.go(v); else location.href = d; }
    else if (k === 'you.edit') { router.go('today'); ensureToday().then((t) => setTimeout(() => t.acts['lay.edit'](), 0)); }
    else if (k === 'paywall') withSheets((x) => x.paywall(v));
    else if (k === 'apps.edit') import('./apps-edit.js').then((m) => m.editApps({ owned, redraw: () => render() })).catch(() => notify('That did not open. Try again.'));
    else if (k === 'quick.open') withSheets((x) => x.add());
    else if (k.startsWith('hn.')) nav().then((m) => m.act(k, v, a)).catch((e) => notify(e?.message || 'That did not open. Try again.'));
    else if (k === 'search.try') { search = v; render().then(() => { const i = root.querySelector('#search-q'); i?.focus(); i?.setSelectionRange(v.length, v.length); }); }
    else if (k === 'retry' || k === 'get') { if (k === 'get') withSheets((x) => x.paywall(v)); }
    else if (k.startsWith('set.')) { if (k === 'set.autoscroll') { prefs.set('autoscroll', a.checked ? '1' : '0'); feed?.follow(); } else if (k === 'set.private') import('./today/privacy.js').then((m) => m.toggle(a.checked, { render, notify }));
    else if (k === 'set.switch') { const on = a.checked; Promise.resolve(people?.setOn(on)).then(() => render()).then(() => notify(on ? 'Switch person is on' : 'Switch person is off')); } else withSheets((x) => x.setting(k.slice(4))); }
    else if (k === 'person.menu' && window.innerWidth >= 701) import('./today/menus.js').then((m) => m.whoMenu(a, { hub, account, people, render, notify, setting: (n) => withSheets((x) => x.setting(n)) })).catch(() => notify('That did not open. Try again.'));
    else if (k === 'person.menu') withSheets((x) => x.setting(people?.on ? 'person' : 'account'));     // Switch person off: the avatar opens the account
    else if (k === 'view.back') people?.show(false);
    else if (k === 'person.show') people?.show(v === 'them');          // the Mine / partner switch on an app's laptop page
    else if (k === 'banner.menu') ensureToday().then(async (t) => { if (!t.state.loaded) await t.load(); (await import('./today/banner-art.js')).bannerSheet({ pages: () => t.api.pagesPref(), setPages: (on) => t.api.setPages(on), redraw: () => render(), root, today: todayKey }); });
    else if (k === 'weather.open') { if (today && today.acts[k]) today.acts[k](v, a); else ensureToday().then((t) => (t.acts[k] ? t.acts[k](v, a) : notify('Weather could not be opened'))); }
    else if (today) { if (today.acts[k]) today.acts[k](v, a); }
    else if (!link) ensureToday().then((t) => t.acts[k] && t.acts[k](v, a));       // an action of Today's (sheets, edit, gallery) clicked before Today's code was needed: load it, then run it
  }
  root.addEventListener('input', (e) => { if (e.target.id === 'search-q') search = e.target.value; });        // the Search page redraws only its results (features/search-view.js); the words are kept for the next draw

  // the top bar takes the title and the tools once the page has scrolled (long scroll, laptop board, Apps, Settings)
  root.addEventListener('scroll', (e) => {
    const c = e.target; if (!c.classList || !c.classList.contains('content') || c.classList.contains('content--paged')) return;
    const sh = c.closest('.shell'), tb = sh.querySelector('.topbar'), y = c.scrollTop;
    tb.classList.toggle('is-scrolled', y > 60 || sh.classList.contains('edit'));
    sh.classList.toggle('c-scrolled', y > (sh.classList.contains('on-sky') ? 160 : 60) || sh.classList.contains('edit'));
    c.dataset.last = y;
  }, true);
  document.addEventListener('keydown', (e) => {                                         // Ctrl / Cmd + Z undoes a layout change in edit mode
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && today && today.state.edit && !sheetCount() && !e.target.closest?.('input,textarea')) { e.preventDefault(); today.acts[e.shiftKey ? 'lay.redo' : 'lay.undo'](); }
  });
  const rerender = () => render();
  router.on(() => { if (today) today.state.page = 0; rerender(); });
  import('../core/usage/counts.js').then((c) => c.follow(router)).catch(() => {});      // anonymous screen counts (MK-5): off in Settings › Privacy
  import('./privacy/cookie-notice.js').then((m) => m.maybeShow(document)).catch(() => {});     // the essential-cookies notice (LG-4): its switch is off until the lawyer decides
  const mo = new MutationObserver(() => rerender()); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-look', 'data-size'] });
  let w = null; window.addEventListener('resize', () => { const nw = window.innerWidth; if (nw !== w) { w = nw; rerender(); } });      // read on resize only: a read at start forced a layout in the boot's task
  if (prefs.get('hidePrivate') === '1') import('./today/privacy.js').then((m) => m.setHidden(doc, true)).catch(() => {});
  voice();
  // what Settings v2 reads and calls (features/settings/page.js): the same engines and sheets as everything else
  const settingsCtx = { root, router, style, owned, people, account, identity, render: () => render(), act: (k, v) => act(k, v), sheets: withSheets, hub: () => (hub ? hub() : Promise.reject(new Error('Still starting. Try again.'))), askPermission: () => hub && hub().then((h) => h.requestPermission()).catch(() => {}),
    // a screen of an app (its own data-act), from Settings: in its own door at once, else the app's door opens on it
    goRoute: (r) => { const R = ROUTES[r], d = R && R.door; if (!d || d === door.id || (door.id === 'today' && (registry.get(kindOf(r)) || !doorUrl(d)))) return router.go(r); location.href = doorUrl(d) + '#' + encodeURIComponent(r); },
    // in place whenever this page can draw the app (its own door, or Today, which hosts every app's widget); else the app's door opens on it
    openApp: (app, a) => { if (door.id === app || (door.id === 'today' && (registry.get(app) || !doorUrl(app)))) return router.go(app, { open: a }); const d = doorUrl(app); location.href = d + '#' + encodeURIComponent(app) + '?open=' + encodeURIComponent(a); } };
  // an app's laptop page with a Settings tab: Settings v2 draws the app's settings into it (features/settings/page.js mountTab)
  new MutationObserver(() => { const el = doc.querySelector('[data-sv-tab]:not([data-sv-on])'); if (el) { el.dataset.svOn = '1'; import('./settings/page.js').then((m) => m.mountTab(el, el.dataset.svTab, settingsCtx)).catch(() => {}); } }).observe(doc.body, { childList: true, subtree: true });         // the page, and a sheet that shows it
  const navCtx = { root, router, owned, hub, people, account, identity, notify, act: (k, v, el) => act(k, v, el), sheets: withSheets, signOut, render: () => render(), refresh, nameOf, today: todayKey, search: (q) => { search = q; } };
  nav().catch(() => {});       // the sidebar's tools and shortcuts, after the first screen
  return { render, redrawWhenIdle, get today() { return today; }, ensureToday, notify, destroy() { stopGuard?.(); mo.disconnect(); clearInterval(minute); clearTimeout(dayTimer); today && today.destroy(); } };
}
