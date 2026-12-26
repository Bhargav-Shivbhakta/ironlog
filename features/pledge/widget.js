// The Pledge widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall from the model, opens the sheets
// (core/ui/sheet, loaded the first time they are needed) and routes every control (data-act="p.<name>|<arg>"). One tap for the daily jobs, two for the weekly ones.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { body, bodyOne, headTools, headMeta } from './widget-views.js';
import { fit } from './fit.js';
import { esc } from './html.js';
import { PEEK_KEY } from './peek.js';
import { installKeepFocus } from '../keep-focus-apps.js';
import { openSettings } from '../settings/go.js';

const LAZY = { ticket: 'sheets', all: 'sheets', new: 'edit', edit: 'edit', progress: 'plus', sources: 'plus' }, DETENT = { ticket: 'large', all: 'large', new: 'large', edit: 'large', more: 'medium', set: 'large', partner: 'medium', invite: 'medium', miss: 'medium', why: 'large', recap: 'large', auto: 'large', rest: 'medium', squad: 'medium', bin: 'medium', backup: 'medium', app: 'large', progress: 'large', sources: 'large' };
const load = { sheets: () => import('./sheets.js'), edit: () => import('./sheets-edit.js'), more: () => import('./sheets-more.js'), acts: () => import('./actions-more.js'), prep: () => import('./prep.js'), plus: () => import('./sheets-plus.js') };

// deps: {model, registry, today, look?, dev?, automations?}
export function installPledge({ model: m, registry, today, look = () => document.documentElement.dataset.look || 'precision', automations = null, store = null, ready = {}, dev = null, kv = null }) {
  let handle = null, name = null, D = {}, loading = null, extra = null, host = null;
  const eng = m.engine, mods = {}; installKeepFocus();
  if (typeof document !== 'undefined' && !document.querySelector('link[data-pledge-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./pledge.css', import.meta.url).href; l.dataset.pledgeCss = '1'; document.head.append(l); }
  const ensure = () => (m.b ? Promise.resolve() : (loading = loading || m.load()));
  const bodyFor = (el) => (el.dataset.type === 'pledge-one' ? bodyOne(m) : body(m, el.dataset.size));

  // the last real render is kept so the next first paint can draw from it without the engine (peek.js)
  // Pledge is a private widget (CEO 2026-12-18): no body is kept for the next first paint; an older kept copy is removed once.
  let cleared = false; const remember = async () => { if (cleared || !kv || !kv.del) return; cleared = true; try { await kv.del(PEEK_KEY); } catch { /* nothing kept */ } };
  const reg = (type, title, one) => registry.register({ type, app: 'pledge', title, icon: 'flag',
    async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => { decorate(); fit(); })); const out = { body: one ? bodyOne(m) : body(m, size), tools: headTools(m, size), meta: size === 'M' ? headMeta(m, size) : '' }; remember(type + ':' + size, out); return out; } });
  reg('pledge', 'Pledge', false); reg('pledge-one', 'One pledge', true);

  function decorate() { document.querySelectorAll('.widget[data-type^="pledge"]').forEach((el) => { const s = el.querySelector('.widget-head > span'); if (el.dataset.size === 'W' && s) s.textContent = 'Pledges for the home'; if (el.dataset.size === 'S') { const c = el.querySelector('.cnt'); if (c) c.remove(); } }); }
  async function refresh() {
    for (const el of document.querySelectorAll('.widget[data-type^="pledge"]')) {
      const b = el.querySelector('.widget-body'); if (!b || el.dataset.state === 'loading') continue;
      const keep = [...b.querySelectorAll('[data-k]')].map((e) => [e.dataset.k, e.scrollTop]), fa = b.contains(document.activeElement) ? document.activeElement.dataset.act : null;
      b.innerHTML = bodyFor(el); keep.forEach(([k, y]) => { const e = b.querySelector(`[data-k="${k}"]`); if (e) e.scrollTop = y; });
      if (fa) { const f = [...b.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (f) try { f.focus({ preventScroll: true }); } catch { /* gone */ } }
    }
    for (const el of document.querySelectorAll('.widget[data-type^="pledge"]')) remember(el.dataset.type + ':' + el.dataset.size, { body: bodyFor(el), tools: headTools(m, el.dataset.size), meta: el.dataset.size === 'M' ? headMeta(m, 'M') : '' });
    decorate(); fit(); redrawSheet(); if (host) host.refresh();
  }
  window.addEventListener('resize', () => fit());

  // ---------- toast with Undo (every change) ----------
  const say = (r) => { if (!r || !r.msg) return;
    const show = () => { toast({ message: r.msg, kind: r.err ? 'error' : undefined, action: r.undo && !r.noUndo ? { label: 'Undo', run: async () => { await r.undo(); await m.load(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait(); };
  async function run(p, { close = false } = {}) { const r = await p; if (close) closeSheet(); await refresh(); say(r); return r; }

  // ---------- sheets (lazy) ----------
  async function mod(k) { return mods[k] || (mods[k] = await load[k]()); }
  async function sheetFn(n) { const k = LAZY[n] || 'more'; const x = await mod(k); return k === 'sheets' ? x[n] : x.SHEETS[n]; }
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t).replace(/&amp;/g, '&') + (c.sub ? `<span class="sub">${c.sub}</span>` : ''); };
  async function show(n, arg) {
    const prep = await mod('prep'); D = await prep.prep({ m, eng, n, arg, D: name === n ? D : {}, automations, store, ready, dev, today }); const fn = await sheetFn(n), c = fn(m, D);
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      name = n; handle.body.scrollTop = 0; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; handle.el.setAttribute('aria-label', c.label || ''); return;
    }
    name = n; handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n] || 'medium', onClose: () => { if (me === handle) { handle = null; name = null; } } });
    const me = handle; handle.el.dataset.app = 'pledge'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c);
  }
  async function redrawSheet() {
    if (!handle || !handle.el.isConnected || !name) return; const fn = await sheetFn(name), c = fn(m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement);
    const id = inSheet && document.activeElement.dataset.in, pos = id ? document.activeElement.selectionStart : null;
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; let f = handle.el.querySelector('.sheet-foot'); if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } if (f.dataset.h !== c.f) { f.innerHTML = c.f; f.dataset.h = c.f; } } else if (f) f.remove();
    if (inSheet) { const el = id ? handle.el.querySelector(`[data-in="${id}"]`) : fa ? [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa) : null; if (el && !el.disabled) try { el.focus({ preventScroll: true }); if (pos != null && el.setSelectionRange) el.setSelectionRange(pos, pos); } catch { /* fine */ } }
  }
  const closeSheet = () => { if (!handle) return; const h = handle; handle = null; name = null; h.close(true); };
  const ctx = { m, eng, ready, store, get D() { return D; }, set D(v) { D = v; }, redraw: () => redrawSheet(), hasSheet: () => !!handle, say, run, closeSheet, show, refresh, today, automations, dev, mod };
  if (eng && eng.onProblem) eng.onProblem((msg) => say({ msg, noUndo: true, err: true }));   // a refused save or share is never silent (C-3)

  // ---------- core actions ----------
  const act = {
    check: (id) => run(m.check(id)), slip: (id) => run(m.check(id)), day: (a) => { const [id, d] = a.split('~'); return run(m.check(id, d)); },
    claim: (id) => run(m.claim(id), { close: true }), restart: (id) => run(m.restart(id), { close: true }), sel: async (id) => { m.ui.sel = id; await refresh(); },
    settings: () => { closeSheet(); const tab = document.querySelector('[data-lp="settings"]'); if (tab && tab.offsetParent && location.hash.startsWith('#pledge')) { tab.click(); return; } openSettings('pledge'); },          // laptop: the gear tab          // the menu's first row (Settings v2)
    sheet: (a) => { const [n, arg] = a.split('~'); return show(n, arg); }, new: () => show('new'), 'sheet.close': () => closeSheet(),
    del: async (id) => { const r = m.row(id), res = await eng.remove(id); closeSheet(); await m.load(); await refresh(); say({ msg: (r ? r.p.title : 'Pledge') + ' deleted', undo: res && res.undo }); },
    val: async (id) => { const r = m.row(id), v = D.val; if (v == null || v === '') return; const res = await eng.tick(id, undefined, { value: v }); await m.load(); await refresh(); say(res.error ? { msg: res.message, noUndo: true } : res.short ? { msg: 'Not quite there yet · ' + res.value + ' of ' + res.need, undo: res.undo } : { msg: 'Checked in · ' + r.p.title, undo: res.undo }); },
  };
  async function dispatch(k, v, t) {
    let f = act[k]; if (!f) { extra = extra || (await mod('acts')).makeActs(ctx); f = extra[k]; if (!f) { const e2 = (await mod('edit')).acts(ctx)[k]; f = e2; } } if (!f) return;
    return f(v, t);
  }
  // only what Pledge draws: its widgets, sheets and laptop page (data-app="pledge", never the shell itself) and its phone app page
  const mine = (t) => !!(t && t.closest && t.closest('[data-type^="pledge"],[data-app="pledge"]:not(.shell):not(.hn-bar),.pc-shell'));
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="p."]'); if (!t || t.disabled || !mine(t)) return; const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (t.tagName === 'A') e.preventDefault(); e.stopPropagation();
    Promise.resolve(dispatch(k, v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); });
  }, true);
  // typed fields update the sheet's draft; the title also looks for a source and a clearer wording once you leave the box
  let sugT = 0;   // the suggestion is worked out while typing (a pause), so the form does not move under a tap on blur
  document.addEventListener('input', (e) => { const t = e.target, k = t.dataset && t.dataset.in; if (!k || !k.startsWith('p.') || !mine(t)) return; if (k === 'p.f.title') { clearTimeout(sugT); sugT = setTimeout(() => dispatch('suggest', '', t), 350); } const path = k.slice(2).split('.'), F = D.form;
    if (path[0] === 'f' && F) { let o = F; for (const x of path.slice(1, -1)) o = o[x]; o[path[path.length - 1]] = t.value; } else if (path[0] === 's' && F && F.src) F.src[path[1]] = t.value; else if (path[0] === 't' && F && F.target) F.target[path[1]] = t.value;
    else if (k === 'p.val') D.val = t.value; else if (k === 'p.note') D.note = t.value; else if (k === 'p.pf') D.pf = t.value; else if (k === 'p.pt') D.pt = t.value; else if (k === 'p.pr') D.pr = t.value; else if (k === 'p.fo.t') D.fo = t.value; else if (k === 'p.ghu') D.ghu = t.value; });
  document.addEventListener('change', (e) => { const t = e.target; if (!mine(t)) return; if (t.dataset && t.dataset.in === 'p.f.title') { dispatch('suggest', '', t); return; } const c = t.dataset && t.dataset.chg; if (!c || !c.startsWith('p.')) return; const a = c.slice(2), i = a.indexOf('|'); Promise.resolve(dispatch(i < 0 ? a : a.slice(0, i), i < 0 ? t.value : a.slice(i + 1), t)).catch((x) => console.error(x)); });
  document.addEventListener('keydown', (e) => { const t = e.target; if (e.key === 'Enter' && t.dataset && t.dataset.in === 'p.f.title' && mine(t)) { e.preventDefault(); t.blur(); } });
  host = null;
  return { refresh, show, open: show, acts: Object.keys(act), setHost: (h) => { host = h; }, ctx };
}
