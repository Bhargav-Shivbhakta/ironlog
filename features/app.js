// The app shell for one door: draws the chrome and the current route, routes every [data-act] click, owns toast and the
// quick-add / paywall sheets. Today's own behaviour is in features/today/today.js; other screens are in views.js.
import { shellHTML, APPS } from './chrome.js';
import { paintSkies } from './today/sky.js';
import { appsView, searchView, settingsView, landingView } from './views.js';
import { widgetHTML } from './today/frames.js';
import { createToday } from './today/today.js';
import { quickDest, DESTS } from './today/quick.js';
import { toast } from '../core/ui/toast.js';
import { openSheet, sheetCount } from '../core/ui/sheet.js';
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { placeToast } from './toast-place.js';

export function createApp({ root, door, router, registry, owned, store, time, identity, doorUrl }) {
  let busy = false, dirty = false, search = '', today = null;
  // a toast waits until a sheet that is closing has left the screen, so it never sits on top of the sheet's buttons
  const notify = (message, { undo = false } = {}) => {
    const show = () => { toast({ message, action: undo ? { label: 'Undo', run: () => today.acts['lay.undo']() } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show());
    wait();
  };
  today = createToday({ store, registry, owned, time, identity, notify, render: () => render() });
  const nameOf = () => identity.me()?.displayName || 'there';

  async function render() {
    if (busy) { dirty = true; return; }
    busy = true;
    try { do { dirty = false; await draw(); } while (dirty); } finally { busy = false; }
  }
  async function draw() {
    const route = router.current() || { name: door.landing }, name = route.name;
    const keep = document.activeElement?.dataset?.act, content = root.querySelector('.content'), scroll = content ? content.scrollTop : 0;
    const base = { route: name, app: name === 'today' || ['apps', 'search', 'settings'].includes(name) ? 'today' : name, title: router.current()?.title || 'Today', owned, name: nameOf(), big: false, panelOn: true };
    let v = null, html;
    if (name === 'today') {
      v = await today.view();
      html = shellHTML({ ...base, ...v.tools, main: v.main, sky: v.sky, panel: v.panel, paged: v.paged, phoneEditBar: v.phoneEditBar, edit: v.tools.edit });
    } else {
      const partner = identity.partner()?.displayName || '';
      const main = name === 'apps' ? appsView({ owned }) : name === 'search' ? searchView({ q: search }) : name === 'settings' ? settingsView({ name: nameOf(), partnerName: partner })
        : landingView({ app: name, title: base.title, inToday: door.id === 'today', widget: widgetHTML({ id: 'landing-' + name, type: name, size: 'L' }, { registry, owned, edit: false, size: 'L' }) });
      const band = (document.documentElement.dataset.look === 'daylight') ? '<div class="sky sky--band" aria-hidden="true"><canvas data-sky="app:today"></canvas><div class="noise"></div></div>' : '';
      html = shellHTML({ ...base, main: band + main });
    }
    root.innerHTML = html;
    document.title = (name === 'today' ? 'Today' : base.title) + ' · Home Hub';
    if (v) await today.after(root, v.ctx);
    else if (registry.get(name)) await import('./today/frames.js').then(({ fillBodies }) => fillBodies(root, [{ id: 'landing-' + name, type: name, size: 'L' }], { registry, owned, edit: false }));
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
  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const [k, v] = a.dataset.act.split('|'); const link = a.tagName === 'A';
    if (k === 'nav') { if (link) e.preventDefault(); router.go(v); }
    else if (k === 'open') { if (link) e.preventDefault(); const d = doorUrl(v); if (door.id === 'today' || !d) router.go(v); else location.href = d; }
    else if (k === 'you.edit') { router.go('today'); setTimeout(() => today.acts['lay.edit'](), 0); }
    else if (k === 'paywall') paywall(v);
    else if (k === 'quick.open') quickSheet();
    else if (k === 'search.try') { search = v; render().then(() => { const i = root.querySelector('#search-q'); i?.focus(); i?.setSelectionRange(v.length, v.length); }); }
    else if (k === 'retry' || k === 'get') { if (k === 'get') paywall(v); }
    else if (k === 'settings.todo') notify('Comes with Settings in a later build');
    else if (today.acts[k]) { if (link) e.preventDefault(); today.acts[k](v, a); }
  });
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
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && today.state.edit && !sheetCount() && !e.target.closest?.('input,textarea')) { e.preventDefault(); today.acts[e.shiftKey ? 'lay.redo' : 'lay.undo'](); }
  });
  const rerender = () => render();
  router.on(() => { today.state.page = 0; rerender(); });
  const mo = new MutationObserver(() => rerender()); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-look', 'data-size'] });
  let w = window.innerWidth; window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - w) > 0) { w = window.innerWidth; rerender(); } });
  return { render, today, notify, destroy() { mo.disconnect(); today.destroy(); } };
}
