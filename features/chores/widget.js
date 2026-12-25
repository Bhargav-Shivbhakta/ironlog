// The Chores widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall from the model and routes every control
// (data-act="c.<name>|<arg>"). Only what a tick needs is here (small first load, S rules); the sheets, menus, app pages and every other control are in
// host.js, loaded on the first tap or when the phone is idle (apps are in lazy.js behind that). Controls are the mockup's, one for one.
import { toast } from '../../core/ui/toast.js';
import { confirmDialog } from '../../core/ui/dialog.js';
import { placeToast } from '../toast-place.js';
import { widgetBody, headTools, headMeta, allListHTML } from './widget-views.js';
import { mmss } from './widget-views-core.js';
import { fit } from './fit.js';
import { decorate as decorateFor } from './decorate.js';
import { installKeepFocus } from '../keep-focus-apps.js';


// Marking a chore done answers the tap: the circle fills, a ring goes out from it and the row settles, then the list redraws (design/motion.md: motion answers an action).
// Only a tick from not done to done plays it; with Reduce motion on, nothing moves and the list redraws at once. Resolves when the list may redraw.
export const DONE_MS = 360;
export function celebrate(t, reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
  if (!t || !t.closest || t.getAttribute('aria-pressed') === 'true' || (!t.classList.contains('tick') && !t.closest('.lp-rw'))) return Promise.resolve(false);
  const row = t.closest('.wl, .lp-rw'); if (t.classList.contains('tick')) t.setAttribute('aria-pressed', 'true');
  if (reduce) return Promise.resolve(false);
  t.classList.add('c-pop'); if (row) row.classList.add('c-settle');
  return new Promise((ok) => setTimeout(() => ok(true), DONE_MS));
}
// nothing late and nothing left due today for me: the toast says so
export const allClear = (m) => { try { const k = m.counts(); return !k.left && !k.late && k.done > 0; } catch { return false; } };

// deps: {model, registry, today, look?, kv?, router?}
export function installChores({ model: m, registry, today, look = () => document.documentElement.dataset.look || 'precision', router = null }) {
  let loading = null, host = null, hostP = null, page = null, waited = false;
  const eng = m.engine; installKeepFocus();
  if (typeof document !== 'undefined' && !document.querySelector('link[data-chores-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./chores.css', import.meta.url).href; l.dataset.choresCss = '1'; document.head.append(l); }
  const ensure = () => (m.b ? Promise.resolve() : (loading = loading || m.load()));
  const metaText = (size) => headMeta(m, size), decorate = () => decorateFor(m);

  registry.register({ type: 'chores', app: 'chores', title: 'Chores', icon: 'spray-can',
    async load(size) { await ensure(); if (!waited) { waited = true; idle(readWaiting); } requestAnimationFrame(() => requestAnimationFrame(() => { decorate(); fit(); })); return { body: widgetBody(m, size), tools: headTools(m, size), meta: size === 'M' ? metaText('M') : '' }; } });

  async function refresh() {
    for (const el of document.querySelectorAll('.widget[data-type="chores"]')) {
      const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body || el.dataset.state === 'loading') continue;
      const keep = [...body.querySelectorAll('[data-k]')].map((e) => [e.dataset.k, e.scrollTop]), fa = body.contains(document.activeElement) ? document.activeElement.dataset.act : null;
      body.innerHTML = widgetBody(m, size); keep.forEach(([k, y]) => { const e = body.querySelector(`[data-k="${k}"]`); if (e) e.scrollTop = y; });
      const row = el.querySelector('.whrow'); let tools = row && row.querySelector('.wtools'); const t = headTools(m, size);
      if (t && row) { if (!tools) { tools = document.createElement('span'); tools.className = 'wtools'; row.append(tools); } tools.innerHTML = t; }
      if (fa) { const f = [...body.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (f) try { f.focus({ preventScroll: true }); } catch { /* gone */ } }
    }
    decorate(); fit(); if (host) host.redrawSheet(); if (page) page.refresh();
  }
  window.addEventListener('resize', () => fit());
  // a helper's ticks that wait for a yes or no (a server read): after the first screen, and again when the app comes back to the front
  m.waiting = m.waiting || [];
  const readWaiting = () => (eng && eng.helper && eng.helper.waiting ? eng.helper.waiting().then((w) => { const was = JSON.stringify(m.waiting); m.waiting = w || []; if (JSON.stringify(m.waiting) !== was) refresh(); }).catch(() => {}) : null);
  const idle = (f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 3000 }) : setTimeout(f, 1500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) readWaiting(); });

  // ---------- toast with Undo ----------
  const say = (r) => { if (!r || !r.msg) return;
    const show = () => { toast({ message: r.msg, action: r.undo && !r.noUndo ? { label: 'Undo', run: async () => { await r.undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait(); };
  async function run(p, { close = false } = {}) {
    const r = await p;
    if (r && r.confirm === 'duplicate') { const ok = await confirmDialog({ title: 'Log it again?', body: 'This chore is already logged for that day.', confirm: 'Log it again' }); if (ok) return run(m.done(r.id, { ...r.o, confirmDuplicate: true }), { close }); return; }
    if (close && !(r && r.keep) && host) host.closeSheet();
    await refresh(); say(r); return r;
  }

  // ---------- the host: sheets, menus, app pages (lazy) ----------
  const loadApp = () => import('./lazy.js').then((L) => L.createApp({ m, eng }));
  const loadHost = () => hostP || (hostP = import('./host.js').then(({ createHost }) => (host = createHost({ m, eng, refresh, say, run, router, loadApp, laptop: () => page }))));
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => loadHost().catch(() => {}), { timeout: 4000 });
  const onErr = (x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); };

  // a tick, the plan-my-time chips, the tabs and the filter run at once; every other control waits for the host (and shows it is working)
  const inFlight = new Set();
  // the speed-clean timer: the countdown line updates once a second; at the end a toast says how many were done in the time
  let scT = 0;
  const stopSc = () => { clearInterval(scT); scT = 0; m.ui.sc = null; };
  const tickSc = () => { clearInterval(scT); scT = setInterval(() => { const sc = m.ui.sc; if (!sc) return stopSc();
    const left = sc.end - Date.now(); for (const el of document.querySelectorAll('[data-sc-end]')) el.textContent = mmss(left) + ' left';
    if (left <= 0) { const n = Math.max(0, m.counts().done - sc.start); stopSc(); refresh(); say({ msg: 'Time’s up. ' + (n ? n + (n === 1 ? ' chore' : ' chores') + ' done' : 'Nothing marked done'), noUndo: true }); } }, 1000); };
  const core = {
    done: (id, t) => { if (inFlight.has(id)) return null; inFlight.add(id); const show = celebrate(t);       // the write starts at once; the row redraws when the short "done" motion has played; a second tap while it runs does nothing (A8)
      return run(Promise.all([m.tick(id), show]).then(([r]) => (r && r.msg && !r.confirm && allClear(m) ? { ...r, msg: r.msg + '. All done for today' } : r)), { close: false }).finally(() => inFlight.delete(id)); },
    fit: async (v) => { await m.setFit(v); if (!m.ui.fit) stopSc(); await refresh(); },
    sc: async (v) => { if (v === 'stop') { stopSc(); await refresh(); return; } const start = m.counts().done; m.ui.sc = { end: Date.now() + (m.ui.fit || 15) * 60000, start }; tickSc(); await refresh(); say({ msg: 'Timer started: ' + (m.ui.fit || 15) + ' min', noUndo: true }); },
    tab: async (t) => { m.ui.tab = t; await refresh(); },
    filt: async (f) => { m.ui.filt = f; await refresh(); },
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="c."]'); if (!t || t.closest('[data-own="shell"]')) return;
    const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (t.tagName === 'A') e.preventDefault(); e.stopPropagation();
    if (host) host.outside(t, k);
    if (core[k]) return void Promise.resolve(core[k](v, t)).catch(onErr);
    if (t.getAttribute('aria-busy') === 'true') return;
    t.setAttribute('aria-busy', 'true');
    loadHost().then((h) => h.dispatch(k, v, t)).catch(onErr).finally(() => t.removeAttribute('aria-busy'));
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && host) host.outside(document.body, 'x'); }, true);
  // the two search boxes of the widget redraw only their list
  document.addEventListener('input', (e) => { const t = e.target, k = t.dataset && t.dataset.in; if (k !== 'all.q' && k !== 'tall.q') return;
    m.ui.q = t.value; const r = document.getElementById(k === 'all.q' ? 'all-res' : 'tall-res'); if (r) r.innerHTML = allListHTML(m, t.value, m.ui.filt); });
  return { refresh, ensure, setHost: (h) => { page = h; }, show: (n, a) => loadHost().then((h) => h.show(n, a)), open: (n, a) => loadHost().then((h) => h.show(n, a)), route: (r) => loadHost().then((h) => h.route(r)), get host() { return host; }, loadHost };
}
