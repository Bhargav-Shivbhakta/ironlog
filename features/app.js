// The app shell for one door: draws the chrome and the current route, routes every [data-act] click, owns toast and the
// quick-add / paywall sheets. Today's own behaviour is in features/today/today.js; other screens are in views.js.
import { shellHTML, APPS } from './chrome.js';
import { paintSkies } from './today/sky.js';
import { appsView, searchView, landingView } from './views.js';
import { settingsView, openSetting } from './today/settings.js';
import * as prefs from './today/settings-prefs.js';
import { readColours, keepColours } from './today/settings-colours.js';
import { readDay, fillBanner } from './today/banner-data.js';
import { bannerSheet, skyFor } from './today/banner-art.js';
import { openQuickAdd } from './today/quick-add.js';
import { widgetHTML } from './today/frames.js';
import { toast } from '../core/ui/toast.js';
import { openSheet, sheetCount } from '../core/ui/sheet.js';
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { placeToast } from './toast-place.js';
import { yieldToMain } from '../core/ui/yield.js';

export function createApp({ root, door, router, registry, owned, store, time, identity, doorUrl, hub = null, signOut = null, account = identity, people = null }) {
  const doc = root.ownerDocument, win = doc.defaultView;
  prefs.apply(doc);
  // a stylesheet the screens here need (the release build ships it under a hashed name)
  const style = (rel) => { const href = new URL((win.__assets && win.__assets[rel]) || rel, new URL('../', import.meta.url)).href; const built = !!(win.__assets && win.__assets[rel]); const url = built ? href : new URL('../' + rel, import.meta.url).href; if (!doc.querySelector(`link[href="${url}"]`)) { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = url; doc.head.append(l); } };
  style('features/today/today-settings.css');
  // the biggest size an app's page can use: the wide one on a laptop where the app has it, else Large
  // a routed page of an app ('diet-library') is drawn over that app's own widget
  const kindOf = (name) => (registry.get(name) ? name : name.split('-')[0]);
  const pageSize = (name) => (typeof window !== 'undefined' && window.innerWidth >= 701 && registry.supports(name, 'W') ? 'W' : 'L');
  let busy = false, dirty = false, search = '', today = null, todayP = null;
  // Today's own behaviour (board, edit, swipe, sheets: ~45 KB) loads when Today is drawn or when one of its actions is needed; another door's landing screen does not carry it
  const ensureToday = () => todayP || (todayP = import('./today/today.js').then(({ createToday }) => (today = createToday({ store, registry, owned, time, identity, notify, render: () => render() }))));
  // a toast waits until a sheet that is closing has left the screen, so it never sits on top of the sheet's buttons
  const notify = (message, { undo = false } = {}) => {
    const show = () => { toast({ message, action: undo ? { label: 'Undo', run: () => today && today.acts['lay.undo']() } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show());
    wait();
  };
  const nameOf = () => identity.me()?.displayName || 'there';

  // ----- the banner, Now and the day rings read what the widgets read -----
  let day = null, dayTimer = 0, dayRun = 0, watching = false;
  const todayKey = () => time.toZone(time.now()).date;
  const fillDay = () => { fillBanner(root, day); if (day) root.dataset.day = '1'; };
  async function readBanner() {
    if (!hub || (router.current() || { name: door.landing }).name !== 'today') return;
    const mine = ++dayRun, h = await hub();
    watch(h);
    const d = await readDay(h, { owned });
    if (mine !== dayRun) return;
    day = d; fillDay(); follow();
  }
  const soon = (ms = 300) => { clearTimeout(dayTimer); dayTimer = setTimeout(() => readBanner().catch(() => {}), ms); };
  const DAY_EVENTS = ['tasks.changed', 'task.added', 'task.done', 'task.reopened', 'block.ticked', 'blockDone.changed', 'routines.changed', 'events.changed', 'meal.logged', 'diary.changed', 'goals.changed', 'water.logged', 'water.changed', 'workout.saved', 'workouts.changed', 'automation.ran', 'automation.undone'];
  function watch(h) { if (watching || !h.bus) return; watching = true; for (const t of DAY_EVENTS) { try { h.bus.on(t, () => soon()); } catch { /* an event this bus does not know */ } } }
  // Settings > Today > Scroll Schedule to now
  function follow() {
    if (prefs.get('autoscroll') !== '1') return;
    for (const w of root.querySelectorAll('.widget[data-type="schedule"]')) {
      const row = w.querySelector('.wl.now'); let box = row && row.parentElement;
      while (box && box !== w && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(win.getComputedStyle(box).overflowY))) box = box.parentElement;
      if (box && box !== w) box.scrollTop += row.getBoundingClientRect().top - box.getBoundingClientRect().top;
    }
  }
  const syncColours = async () => { const h = await hub(); if (h && h.store) keepColours(await readColours(h.store, account), !!people?.viewing); };       // the household's person colours, onto this device
  setTimeout(() => syncColours().catch(() => {}), 1200);
  const minute = setInterval(() => { if (!doc.hidden) soon(0); }, 60000);

  // ----- what the Settings sheets and the Add sheet need -----
  const refresh = () => { registry.refreshAll?.(); soon(150); };
  const ctx = {
    root, identity: account, people, owned, style, refresh, today: todayKey,
    hub: async () => { if (!hub) throw new Error('Still starting. Try again.'); return hub(); },
    render: () => render(),
    open: (app) => (['today', 'apps', 'search', 'settings'].includes(app) ? router.go(app) : act('open', app)),
    setProfile: async (f) => { await account.setProfile(f); await render(); },
    signOut: async () => { if (signOut) return signOut(); await account.signOut(); win.location.reload(); },
  };
  const voice = () => { if (prefs.get('voice') === '1') import('./today/settings-voice.js').then((v) => v.syncVoice(ctx)); };
  const setting = (name) => openSetting(name, ctx).catch((e) => notify(e?.message || 'That did not open. Try again.'));
  function quickSheet() {
    openQuickAdd({
      hub: ctx.hub, today: todayKey, owned,
      whose: people?.viewing ? nameOf() : '',
      done: (r) => { refresh(); toast({ message: r.msg, action: r.undo ? { label: 'Undo', run: async () => { await r.undo(); refresh(); } } : null }); placeToast(); },
      fail: (m) => { toast({ message: m, kind: 'error' }); placeToast(); },
    });
  }

  async function render() {
    if (busy) { dirty = true; return; }
    busy = true;
    try { do { dirty = false; await draw(); } while (dirty); } finally { busy = false; }
  }
  async function draw() {
    const route = router.current() || { name: door.landing }, name = route.name;
    const keep = document.activeElement?.dataset?.act, content = root.querySelector('.content'), scroll = content && !root.dataset.snapshot ? content.scrollTop : 0;      // reading scrollTop forces a layout: the kept first screen (data-snapshot) has no scroll to keep, and the layout would sit inside this task
    const base = { route: name, app: name === 'today' || ['apps', 'search', 'settings'].includes(name) ? 'today' : name, title: router.current()?.title || 'Today', owned, name: nameOf(), big: false, panelOn: true };
    let v = null, html;
    if (name === 'today') {
      v = await (await ensureToday()).view();
      html = shellHTML({ ...base, ...v.tools, main: v.main, sky: v.sky, panel: v.panel, paged: v.paged, phoneEditBar: v.phoneEditBar, edit: v.tools.edit });
    } else {
      const partner = identity.partner()?.displayName || '';
      const main = name === 'apps' ? appsView({ owned }) : name === 'search' ? searchView({ q: search }) : name === 'settings' ? settingsView({ name: account.me()?.displayName || nameOf(), partnerName: account.partner()?.displayName || '', switchOn: !!people?.on, showing: nameOf() })
        : landingView({ app: name, title: base.title, inToday: door.id === 'today', widget: widgetHTML({ id: 'landing-' + name, type: kindOf(name), size: pageSize(kindOf(name)) }, { registry, owned, edit: false, size: pageSize(kindOf(name)) }) });
      const band = (document.documentElement.dataset.look === 'daylight') ? '<div class="sky sky--band" aria-hidden="true"><canvas data-sky="app:today"></canvas><div class="noise"></div></div>' : '';
      html = shellHTML({ ...base, main: band + main });
    }
    root.removeAttribute('data-ready');           // set again once the widgets in view have their bodies (tests and tools wait for it)
    const kept = root.dataset.snapshot ? new Map([...root.querySelectorAll('.widget[data-id][data-state="ready"]')].map((w) => [w.dataset.id + '|' + w.dataset.size, w.outerHTML])) : null;      // the snapshot's filled widgets
    root.innerHTML = html;
    if (kept) for (const w of root.querySelectorAll('.widget[data-id][data-state="loading"]')) { const old = kept.get(w.dataset.id + '|' + w.dataset.size); if (old) { const t = document.createElement('template'); t.innerHTML = old; w.replaceWith(t.content.firstElementChild); } }     // shown until the fresh body arrives: no flash back to a skeleton
    document.title = (name === 'today' ? 'Today' : base.title) + ' · Home Hub';
    prefs.paintIcons(root);
    document.documentElement.toggleAttribute('data-inapp', !['today', 'apps', 'search', 'settings'].includes(name));      // an app's own screen keeps its own background
    if (!people?.on) root.querySelectorAll('[data-act="person.menu"]').forEach((b) => { b.removeAttribute('aria-haspopup'); if (b.hasAttribute('aria-label')) b.setAttribute('aria-label', 'Account'); });
    root.classList.toggle('has-view', !!people?.viewing);
    if (people?.viewing) root.insertAdjacentHTML('afterbegin', `<div class="view-bar" role="status"><span>Showing ${esc(nameOf())}’s day</span><button type="button" class="btn btn--primary btn--s" data-act="view.back">Back to me</button></div>`);
    if (name === 'today') { fillDay(); const light = skyFor({ date: todayKey() }); if (light) root.querySelectorAll('.shell > .sky canvas[data-sky]').forEach((c) => { c.dataset.sky = light; }); }
    await yieldToMain();                         // the shell is in the page: let it paint before the board is dealt (no 500 ms first task)
    if (v) await today.after(root, v.ctx);
    else if (registry.get(kindOf(name))) import('./today/frames.js').then(({ fillBodies }) => fillBodies(root, [{ id: 'landing-' + name, type: kindOf(name), size: pageSize(kindOf(name)) }], { registry, owned, edit: false })).then(() => root.setAttribute('data-ready', '1')).catch(() => root.setAttribute('data-ready', '1'));
    paintSkies(root);
    if (name === 'today') soon(day ? 300 : 0);
    const c2 = root.querySelector('.content'); if (c2 && !(v && v.paged) && scroll) c2.scrollTop = scroll;
    if (keep) { try { root.querySelector(`[data-act="${CSS.escape(keep)}"]`)?.focus({ preventScroll: true }); } catch {} }
    placeToast();
  }

  // ----- sheets that belong to the shell -----
  function paywall(appId) {
    const n = APPS[appId] ? APPS[appId][0] : appId;
    const s = openSheet({ title: `Get ${n}`, body: `<div data-app="${appId}"><p class="t-body">${esc(n)} is not in your apps yet. Buying apps is not open yet.</p></div>`, footer: '<button type="button" class="btn btn--neutral" data-act="sheet.close">Close</button>' });
    return s;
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
    else if (k === 'paywall') paywall(v);
    else if (k === 'quick.open') quickSheet();
    else if (k === 'search.try') { search = v; render().then(() => { const i = root.querySelector('#search-q'); i?.focus(); i?.setSelectionRange(v.length, v.length); }); }
    else if (k === 'retry' || k === 'get') { if (k === 'get') paywall(v); }
    else if (k.startsWith('set.')) { if (k === 'set.autoscroll') { prefs.set('autoscroll', a.checked ? '1' : '0'); follow(); } else if (k === 'set.switch') { const on = a.checked; Promise.resolve(people?.setOn(on)).then(() => render()).then(() => notify(on ? 'Switch person is on' : 'Switch person is off')); } else setting(k.slice(4)); }
    else if (k === 'person.menu') setting(people?.on ? 'person' : 'account');     // Switch person off: the avatar opens the account
    else if (k === 'view.back') people?.show(false);
    else if (k === 'banner.menu') ensureToday().then(async (t) => { if (!t.state.loaded) await t.load(); bannerSheet({ pages: () => t.api.pagesPref(), setPages: (on) => t.api.setPages(on), redraw: () => render(), root, today: todayKey }); });
    else if (k === 'weather.open') { if (today && today.acts[k]) today.acts[k](v, a); else ensureToday().then((t) => (t.acts[k] ? t.acts[k](v, a) : notify('Weather could not be opened'))); }
    else if (today) { if (today.acts[k]) today.acts[k](v, a); }
    else if (!link) ensureToday().then((t) => t.acts[k] && t.acts[k](v, a));       // an action of Today's (sheets, edit, gallery) clicked before Today's code was needed: load it, then run it
  }
  root.addEventListener('input', (e) => { if (e.target.id === 'search-q') { search = e.target.value; const pos = e.target.selectionStart; render().then(() => { const i = root.querySelector('#search-q'); i?.focus(); i?.setSelectionRange(pos, pos); }); } });

  // the top bar takes the title and the tools once the page has scrolled (long scroll, laptop board, Apps, Settings); the bottom tabs lose their labels while scrolling down
  root.addEventListener('scroll', (e) => {
    const c = e.target; if (!c.classList || !c.classList.contains('content') || c.classList.contains('content--paged')) return;
    const sh = c.closest('.shell'), tb = sh.querySelector('.topbar'), y = c.scrollTop, lastY = +(c.dataset.last || 0);
    tb.classList.toggle('is-scrolled', y > 60 || sh.classList.contains('edit'));
    sh.classList.toggle('c-scrolled', y > (sh.classList.contains('on-sky') ? 160 : 60) || sh.classList.contains('edit'));
    if (y > lastY + 4 && y > 120) sh.classList.add('tabs-min'); else if (y < lastY - 4) sh.classList.remove('tabs-min');
    c.dataset.last = y;
  }, true);
  document.addEventListener('keydown', (e) => {                                         // Ctrl / Cmd + Z undoes a layout change in edit mode
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && today && today.state.edit && !sheetCount() && !e.target.closest?.('input,textarea')) { e.preventDefault(); today.acts[e.shiftKey ? 'lay.redo' : 'lay.undo'](); }
  });
  const rerender = () => render();
  router.on(() => { if (today) today.state.page = 0; rerender(); });
  const mo = new MutationObserver(() => rerender()); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-look', 'data-size'] });
  let w = window.innerWidth; window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - w) > 0) { w = window.innerWidth; rerender(); } });
  voice();
  const sysDark = win.matchMedia('(prefers-color-scheme: dark)'), onSys = () => prefs.apply(doc); sysDark.addEventListener?.('change', onSys);
  return { render, get today() { return today; }, ensureToday, notify, destroy() { mo.disconnect(); clearInterval(minute); clearTimeout(dayTimer); sysDark.removeEventListener?.('change', onSys); today && today.destroy(); } };
}
