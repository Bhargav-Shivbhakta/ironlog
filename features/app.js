// The app shell for one door: draws the chrome and the current route, routes every [data-act] click, owns toast and the
// quick-add / paywall sheets. Today's own behaviour is in features/today/today.js; other screens are in views.js.
import { shellHTML, APPS } from './chrome.js';
import { paintSkies } from './today/sky.js';
import { appsView, searchView, settingsView, landingView } from './views.js';
import { widgetHTML } from './today/frames.js';
import { quickDest, DESTS } from './today/quick.js';
import { toast } from '../core/ui/toast.js';
import { openSheet, sheetCount } from '../core/ui/sheet.js';
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { placeToast } from './toast-place.js';
import { yieldToMain } from '../core/ui/yield.js';

export function createApp({ root, door, router, registry, owned, store, time, identity, doorUrl }) {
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
      const main = name === 'apps' ? appsView({ owned }) : name === 'search' ? searchView({ q: search }) : name === 'settings' ? settingsView({ name: nameOf(), partnerName: partner })
        : landingView({ app: name, title: base.title, inToday: door.id === 'today', widget: widgetHTML({ id: 'landing-' + name, type: kindOf(name), size: pageSize(kindOf(name)) }, { registry, owned, edit: false, size: pageSize(kindOf(name)) }) });
      const band = (document.documentElement.dataset.look === 'daylight') ? '<div class="sky sky--band" aria-hidden="true"><canvas data-sky="app:today"></canvas><div class="noise"></div></div>' : '';
      html = shellHTML({ ...base, main: band + main });
    }
    root.removeAttribute('data-ready');           // set again once the widgets in view have their bodies (tests and tools wait for it)
    const kept = root.dataset.snapshot ? new Map([...root.querySelectorAll('.widget[data-id][data-state="ready"]')].map((w) => [w.dataset.id + '|' + w.dataset.size, w.outerHTML])) : null;      // the snapshot's filled widgets
    root.innerHTML = html;
    if (kept) for (const w of root.querySelectorAll('.widget[data-id][data-state="loading"]')) { const old = kept.get(w.dataset.id + '|' + w.dataset.size); if (old) { const t = document.createElement('template'); t.innerHTML = old; w.replaceWith(t.content.firstElementChild); } }     // shown until the fresh body arrives: no flash back to a skeleton
    document.title = (name === 'today' ? 'Today' : base.title) + ' · Home Hub';
    await yieldToMain();                         // the shell is in the page: let it paint before the board is dealt (no 500 ms first task)
    if (v) await today.after(root, v.ctx);
    else if (registry.get(kindOf(name))) import('./today/frames.js').then(({ fillBodies }) => fillBodies(root, [{ id: 'landing-' + name, type: kindOf(name), size: pageSize(kindOf(name)) }], { registry, owned, edit: false })).then(() => root.setAttribute('data-ready', '1')).catch(() => root.setAttribute('data-ready', '1'));
    paintSkies(root);
    const c2 = root.querySelector('.content'); if (c2 && !(v && v.paged) && scroll) c2.scrollTop = scroll;
    if (keep) { try { root.querySelector(`[data-act="${CSS.escape(keep)}"]`)?.focus({ preventScroll: true }); } catch {} }
    placeToast();
  }

  // ----- sheets that belong to the shell -----
  function quickSheet() {
    let q = '', dest = 'To-Do', manual = false;
    const body = () => `<form class="quick" data-quick-form><label class="sr-only" for="qa">What to add</label><div class="input-wrap">${ic('plus', 'icon--s lead')}<input class="input" id="qa" name="q" autocomplete="off" placeholder="Buy a birthday card" value="${esc(q)}"></div><div class="chips" role="radiogroup" aria-label="Add to">${DESTS.map((d) => `<button type="button" class="chip" role="radio" aria-checked="${dest === d}" data-act="quick.dest|${d}">${d}</button>`).join('')}</div><p class="wsub">Rules: “buy milk” goes to Grocery, “note …” to Notes, “call Sam 6pm” to Schedule, the rest to To-Do. Saving comes with those apps.</p></form>`;
    const foot = `<button type="button" class="btn btn--neutral" data-act="sheet.close">Cancel</button><button type="button" class="btn btn--primary" data-act="quick.add">${ic('plus')}Add</button>`;
    const s = openSheet({ title: 'Add', body: body(), footer: foot, initialFocus: '#qa', dirty: () => !!q.trim() });
    s.el.addEventListener('input', (e) => { if (!e.target.matches('#qa')) return; q = e.target.value; if (!manual) { dest = quickDest(q); s.el.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-checked', String(c.textContent === dest))); } });
    s.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return; const [k, v] = b.dataset.act.split('|');
      if (k === 'quick.dest') { dest = v; manual = true; s.el.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-checked', String(c.textContent === dest))); }
      if (k === 'quick.add') { if (!q.trim()) return; s.close(true); notify(`Not saved yet: ${dest} arrives in a later build`); }
    });
    return s;
  }
  function paywall(appId) {
    const n = APPS[appId] ? APPS[appId][0] : appId;
    const s = openSheet({ title: `Get ${n}`, body: `<div data-app="${appId}"><p class="t-body">${esc(n)} is not in your apps yet. Buying apps arrives with accounts and purchases (a later stage).</p></div>`, footer: '<button type="button" class="btn btn--neutral" data-act="sheet.close">Close</button>' });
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
    else if (k === 'settings.todo') notify('Comes with Settings in a later build');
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
  return { render, get today() { return today; }, ensureToday, notify, destroy() { mo.disconnect(); today && today.destroy(); } };
}
