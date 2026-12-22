// The Training app pages: Progress, History (with Recently deleted), Backup and restore, and the help sheet.
// Laptop (and any #training-… route): a routed page over the app. Phone: the same views in a large sheet. Each view's code loads on first open.
// Controls use data-act="tp.<name>|<arg>" so the widget's own "t." delegate never sees them.
import { openSheet, closeTopSheet, sheetCount } from '../../core/ui/sheet.js';
import { overlayRoot } from '../../core/ui/root.js';
import { toast } from '../../core/ui/toast.js';
import { confirmDialog } from '../../core/ui/dialog.js';
import { placeToast } from '../toast-place.js';
import { ic, esc } from './html.js';

export const PAGE_TITLES = { progress: 'Progress', history: 'History', trash: 'Recently deleted', backup: 'Backup and restore' };
export const viewOf = (route) => { const v = String(route || '').replace(/^#?\/?/, '').split('?')[0].replace(/^training-/, ''); return String(route || '').includes('training-') && PAGE_TITLES[v] ? v : null; };
const TABS = [['progress', 'Progress'], ['history', 'History'], ['backup', 'Backup']];
const LOAD = { progress: () => import('./pages-progress.js'), history: () => import('./pages-history.js'), trash: () => import('./pages-history.js'), backup: () => import('./pages-backup.js') };

export function installPages(deps, widget) {
  const { model: m, engine } = deps;
  let host = null, view = null, mod = null, data = null, seq = 0;
  const S = {};                                   // what the person picked (segment, filters, open rows); kept while the app is open

  const ctx = {
    m, engine, S, deps, get today() { return m.state.date; },
    get view() { return view; }, get data() { return data; }, get body() { return host && host.body; },
    redraw() { if (!host || !mod) return; const b = host.body, y = b.scrollTop, a = document.activeElement, key = a && host.el.contains(a) && (a.id || a.dataset.act);
      b.innerHTML = mod.render(ctx, data, view); b.scrollTop = y;
      if (key) { const el = [...b.querySelectorAll('button,input,select')].find((x) => (x.id || x.dataset.act) === key); if (el) el.focus({ preventScroll: true }); } },
    async reload() { if (!host || !mod) return; const n = ++seq, d = await mod.load(ctx, view); if (n !== seq || !host) return; data = d; ctx.redraw(); },
    // after a write: the widget, its model and the open page all read again
    async changed() { engine.flush && engine.flush(); await m.load(); await widget.refresh(); await ctx.reload(); },
    say(message, undo, kind) { toast({ message, kind: kind || 'ok', action: undo ? { label: 'Undo', run: () => Promise.resolve(undo()).then((r) => { if (r === false) ctx.say('Too late to undo. Look in Recently deleted.', null, 'error'); return ctx.changed(); }) } : null }); placeToast(); },
    confirm: (title, body, confirm, danger = true) => confirmDialog({ title, body, confirm, danger }),
    go: (v) => open(v),
  };

  function headHTML() {
    const tab = view === 'trash' ? 'history' : view;
    return `<div class="tr-nav"><div class="seg seg--block" role="radiogroup" aria-label="Training pages">${TABS.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === tab}" data-act="tp.page|${k}">${t}</button>`).join('')}</div>` +
      `<button type="button" class="icon-btn" data-act="tp.help" aria-label="How this works">${ic('info')}</button></div>`;
  }
  function makePage() {
    const el = document.createElement('section'); el.className = 'tr-page'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Training'); el.dataset.app = 'training';
    el.innerHTML = `<header class="tr-page-head"><button type="button" class="icon-btn" data-act="tp.back" aria-label="Back">${ic('chevron-left')}</button><h3 tabindex="-1">Training</h3></header><div class="tr-nav-slot"></div><div class="sheet-body tr-body"></div>`;
    const ov = overlayRoot(); ov.parentNode.insertBefore(el, ov);       // under the overlay layer, so sheets, dialogs and toasts sit on top of the page
    return { el, nav: el.querySelector('.tr-nav-slot'), body: el.querySelector('.tr-body'), page: true, close() { el.remove(); } };
  }
  function makeSheet() {
    const h = openSheet({ title: 'Training', detent: 'large', onClose: () => { if (host && host.sheet === h) { host = null; view = null; } } });
    h.el.dataset.app = 'training'; h.el.classList.add('tr-sheet');
    const nav = document.createElement('div'); nav.className = 'tr-nav-slot'; h.el.insertBefore(nav, h.body);
    h.body.classList.add('tr-body');
    return { el: h.el, nav, body: h.body, page: false, sheet: h, close() { h.close(true); } };
  }
  function close() { const h = host; host = null; view = null; data = null; seq++; if (h) h.close(); }

  async function open(v, { route = false } = {}) {
    const asPage = route || (host && host.page) || window.innerWidth > 700;
    if (asPage && !route && location.hash !== '#training-' + v) { location.hash = 'training-' + v; return; }   // the router comes back through route()
    if (!m.state) await m.load();
    const n = ++seq, next = await LOAD[v]();
    if (n !== seq) return;
    if (host && host.page !== asPage) close();
    const fresh = !host;
    if (!host) host = asPage ? makePage() : makeSheet();
    const same = view === v; view = v; mod = next; host.el.dataset.view = v; host.nav.innerHTML = headHTML(); wire(host.el);
    if (!same) { data = null; host.body.innerHTML = '<div class="wstate wsk" aria-hidden="true"><i></i><i></i><i></i></div>'; host.body.scrollTop = 0; }
    await ctx.reload();
    if (fresh && host && host.page) host.el.querySelector('h3').focus({ preventScroll: true });
    if (!localStorage.getItem('training.helpSeen')) help();     // once, the first time the app pages open
  }
  async function help() {
    localStorage.setItem('training.helpSeen', '1');
    const { helpSheet } = await import('./pages-help.js'); helpSheet();
  }
  // the shell router calls this for every route
  let owns = () => false;          // the laptop page (laptop.js) owns some routes (#training-progress, -history): it draws them, so no page opens over it
  async function route(r) {
    const v = viewOf(r && r.name);
    if (v && owns(v)) { if (host && host.page) close(); return; }
    if (v) { if (host && host.page && view === v) return; if (host && !host.page) close(); await open(v, { route: true }); }
    else if (host && host.page) close();
  }

  const acts = {
    page: async (v) => { while (sheetCount() > (host && !host.page ? 1 : 0)) await closeTopSheet(); await open(v); },
    back: () => { if (host && host.page) { location.hash = view === 'trash' ? 'training-history' : 'training'; if (view !== 'trash') close(); } else close(); },
    help, 'help.ok': () => closeTopSheet(),
    diet: async () => {
      const d = document.documentElement.dataset.door, go = () => { if (!d || d === 'today') location.hash = 'diet'; else location.href = new URL('../diet/', location.href).href; };
      if (!sheetCount()) return go();
      while (sheetCount()) closeTopSheet();
      // closing the last sheet takes its history entry out a task later (core/ui/sheet.js unguard: history.back()); a page change made before that
      // back lands is cancelled by it, so the door stayed on Training. Go once the back has landed (or after 600 ms when there was no entry).
      await new Promise((ok) => { const t = setTimeout(ok, 600); addEventListener('popstate', () => { clearTimeout(t); setTimeout(ok, 0); }, { once: true }); });
      go();
    },
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-act^="tp."]'); if (!t || t.disabled) return;
    const a = t.dataset.act.slice(3), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    const f = acts[k] || (mod && mod.acts[k] && ((x, el) => mod.acts[k](ctx, x, el))); if (!f) return;
    e.preventDefault(); e.stopPropagation(); t.classList.add('is-press');
    setTimeout(() => { t.classList.remove('is-press'); Promise.resolve().then(() => f(v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); }); }, 0);
  }, true);
  const wired = new WeakSet();
  function wire(el) {
    if (wired.has(el)) return; wired.add(el);
    el.addEventListener('input', (e) => { const k = e.target.dataset.tpi; if (k && mod && mod.input) mod.input(ctx, k, e.target); });
    el.addEventListener('change', (e) => { const k = e.target.dataset.tpc; if (k && mod && mod.change) mod.change(ctx, k, e.target); });
    el.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; const k = e.target.dataset.tpe; if (k && mod && mod.acts[k]) { e.preventDefault(); mod.acts[k](ctx, '', e.target); } });
  }
  return { route, open, close, setOwner: (f) => { owns = f || (() => false); } };
}
