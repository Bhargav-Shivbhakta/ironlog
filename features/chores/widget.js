// The Chores widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall from the model and routes every control
// (data-act="c.<name>|<arg>"). Only what a tick needs is here (small first load, S rules); the sheets, menus, app pages and every other control are in
// host.js, loaded on the first tap or when the phone is idle (apps are in lazy.js behind that). Controls are the mockup's, one for one.
import { toast } from '../../core/ui/toast.js';
import { confirmDialog } from '../../core/ui/dialog.js';
import { placeToast } from '../toast-place.js';
import { widgetBody, headTools, headMeta, allListHTML } from './widget-views.js';
import { fit } from './fit.js';


// deps: {model, registry, today, look?, kv?, router?}
export function installChores({ model: m, registry, today, look = () => document.documentElement.dataset.look || 'precision', router = null }) {
  let loading = null, host = null, hostP = null;
  const eng = m.engine;
  if (typeof document !== 'undefined' && !document.querySelector('link[data-chores-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./chores.css', import.meta.url).href; l.dataset.choresCss = '1'; document.head.append(l); }
  const ensure = () => (m.b ? Promise.resolve() : (loading = loading || m.load()));
  const metaText = (size) => headMeta(m, size);

  registry.register({ type: 'chores', app: 'chores', title: 'Chores', icon: 'spray-can',
    async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => { decorate(); fit(); })); return { body: widgetBody(m, size), tools: headTools(m, size), meta: size === 'M' ? metaText('M') : '' }; } });

  // the header of the Wide widget names the home; M shows its late and due-today count with the late part in red (the frame escapes meta, so it is set here)
  function decorate() {
    document.querySelectorAll('.widget[data-type="chores"]').forEach((el) => {
      const size = el.dataset.size, cnt = el.querySelector('.cnt');
      if (size === 'M' && cnt && m.b) { const k = m.counts(); cnt.className = 'cnt wmeta'; cnt.innerHTML = (k.late ? `<span class="late">${k.late} late</span> · ` : '') + `${k.today} due today`; }
      if (size === 'W') { const s = el.querySelector('.widget-head > span'); if (s) s.textContent = 'Chores for the home'; }
      if (size === 'S' && cnt) cnt.remove();
    });
  }
  async function refresh() {
    for (const el of document.querySelectorAll('.widget[data-type="chores"]')) {
      const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body || el.dataset.state === 'loading') continue;
      const keep = [...body.querySelectorAll('[data-k]')].map((e) => [e.dataset.k, e.scrollTop]), fa = body.contains(document.activeElement) ? document.activeElement.dataset.act : null;
      body.innerHTML = widgetBody(m, size); keep.forEach(([k, y]) => { const e = body.querySelector(`[data-k="${k}"]`); if (e) e.scrollTop = y; });
      const row = el.querySelector('.whrow'); let tools = row && row.querySelector('.wtools'); const t = headTools(m, size);
      if (t && row) { if (!tools) { tools = document.createElement('span'); tools.className = 'wtools'; row.append(tools); } tools.innerHTML = t; }
      if (fa) { const f = [...body.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (f) try { f.focus({ preventScroll: true }); } catch { /* gone */ } }
    }
    decorate(); fit(); if (host) host.redrawSheet();
  }
  window.addEventListener('resize', () => fit());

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
  const loadHost = () => hostP || (hostP = import('./host.js').then(({ createHost }) => (host = createHost({ m, eng, refresh, say, run, router, loadApp }))));
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => loadHost().catch(() => {}), { timeout: 4000 });
  const onErr = (x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); };

  // a tick, the plan-my-time chips, the tabs and the filter run at once; every other control waits for the host (and shows it is working)
  const core = {
    done: (id) => run(m.tick(id), { close: false }),
    fit: async (v) => { await m.setFit(v); await refresh(); },
    tab: async (t) => { m.ui.tab = t; await refresh(); },
    filt: async (f) => { m.ui.filt = f; await refresh(); },
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="c."]'); if (!t) return;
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
  return { refresh, show: (n, a) => loadHost().then((h) => h.show(n, a)), open: (n, a) => loadHost().then((h) => h.show(n, a)), route: (r) => loadHost().then((h) => h.route(r)), get host() { return host; }, loadHost };
}
