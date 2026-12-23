// The Notes widget on Today: registers it in core/widgets, draws S / 
import { buildModel } from './model.js';
import { NW, toolsFor, metaFor } from './views.js';
import { fit } from './fit.js';

// let the browser paint and answer taps between the steps of a redraw
// Each call has its own channel: with one shared port, two overlapping calls overwrote each other's handler and the first never resolved (no toast, no redraw).
export const pause = () => (typeof MessageChannel === 'undefined' ? Promise.resolve() : new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }));
export function installNotes(deps) {
  const { engine, registry, today, onOpen = () => {}, saveFile = saveDownload } = deps;
  const UI = { cur: null }, ctx = { deps, engine, UI, saveFile, onOpen };
  let ready = null, loadedFor = null, V = null, L = null, Lp = null;
  const live = () => Lp || (Lp = import('./live.js').then((m) => (L = m.makeLive(ctx))).catch((e) => { Lp = null; throw e; }));   // a failed load (offline) is tried again on the next tap
  if (typeof document !== 'undefined' && !document.querySelector('link[data-notes-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./notes.css', import.meta.url).href; l.dataset.notesCss = ''; document.head.append(l); }
  if (typeof document !== 'undefined' && !document.querySelector('link[data-notes-media]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./media.css', import.meta.url).href; l.dataset.notesMedia = ''; document.head.append(l); }
  const ensure = async () => { if (ready && loadedFor === today()) return ready; loadedFor = today(); ready = (async () => { await engine.load(); if (!ctx.watching) { ctx.watching = true; engine.watch(() => refresh()); } await runAuto(); })(); return ready; };
  async function runAuto() {
    try { const out = await engine.autoTick({ events: deps.events ? await deps.events() : null }); const ps = engine.proposals(); if (!out.some((r) => r && r.msg) && !ps.length) return; const l = await live();
      for (const r of out) if (r && r.msg) l.say(r.msg, r.undo); for (const p of ps) l.say(p.text, null, { action: { label: 'Do it', run: async () => { const r = await engine.accept(p.id); await refresh(); if (r && r.msg) l.say(r.msg, r.undo); } } }); } catch (e) { console.error(e); }
  }
  async function build() { await ensure(); const v = await buildModel(engine, UI); v.insights = ctx.ins || []; const st = engine.settings(), d = typeof document !== 'undefined' && document.documentElement.dataset; if (d) for (const [k, x] of [['ntText', st.textSize], ['ntCols', st.cols], ['ntBar', st.bar]]) if (d[k] !== String(x)) d[k] = x; /* only on a change: writing the same value still restyles the page */ return v; }
  Object.assign(ctx, { V: () => V, ensure, rebuild: async () => (V = await build()), sheet: () => null, sheetEl: () => null, say: (...a) => live().then((l) => l.say(...a)) });
  let snap = null; const remember = (size, out) => import('./snap.js').then((m) => m.remember(deps.kv, today, V, size, out, snap, (x) => { snap = x; })).catch(() => {});
  registry.register({ type: 'notes', app: 'notes', title: 'Notes', icon: 'notebook-pen', async load(size) { V = await build(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); setTimeout(live, 1200); const out = { body: NW[size](V), tools: toolsFor(size), meta: metaFor(V) }; remember(size, out); return out; } });
  // one refresh at a time: a change that arrives while one runs makes it run once more (so a tick is never drawn twice in parallel)
  let running = null, dirty = null;
  const refresh = (o = {}) => { if (running) { dirty = { sheet: (dirty ? dirty.sheet : false) || o.sheet !== false }; return running; }
    running = (async () => { try { await once(o); while (dirty) { const d = dirty; dirty = null; await once(d.sheet ? {} : { sheet: false }); } } finally { running = null; } })(); return running; };
  async function once(o) {
    await ensure(); const v = await build(); V = v; await pause();
    for (const el of document.querySelectorAll('.widget[data-type="notes"]')) {
      if (el.dataset.state === 'loading') continue; const body = el.querySelector('.widget-body'), size = el.dataset.size;
      const html = NW[size](v); if (body && !(body.contains(document.activeElement) && document.activeElement.matches('input,textarea') && document.activeElement.value)) body.innerHTML = html;
      const c = el.querySelector('.widget-head .cnt'); if (c) c.textContent = metaFor(v); remember(size, { body: html, tools: toolsFor(size), meta: metaFor(v) });
    }
    await new Promise((r) => (typeof requestAnimationFrame === 'undefined' || (typeof document !== 'undefined' && document.hidden) ? r() : requestAnimationFrame(() => pause().then(r))));   // fit() reads layout: after the frame has laid the new HTML out, not forced by us
    fit(); if (ctx.places) ctx.places.sync(); if (o.sheet === false && ctx.lap) ctx.lap.chrome(v); if (o.sheet !== false && L) { await pause(); L.redrawSheet(v); }
  }
  ctx.refresh = refresh; ctx.softRefresh = () => refresh({ sheet: false });
  if (typeof addEventListener === 'function') addEventListener('hub:settings', (e) => { if (e.detail === 'notes' && ready) refresh({ sheet: false }).catch(() => {}); });          // a row changed in Settings › Notes
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-act^="nt."]'); if (!t || t.closest('[data-own="shell"]')) return; e.stopPropagation(); if (t.tagName === 'A') e.preventDefault(); const go = () => live().then((l) => l.click(t, e));
    if (!t.matches('.tick') || t.disabled) return go(); const on = t.getAttribute('aria-pressed') !== 'true'; t.setAttribute('aria-pressed', on); const row = t.closest('.nt-it,.nw-it'); if (row) row.classList.toggle('done', on); requestAnimationFrame(() => setTimeout(go, 0)); }, true);
  // suggestions for the widget's add box (the browser's own list under the field), filled as the person types
  document.addEventListener('input', (e) => { const t = e.target; if (!t.matches || !t.matches('.widget [data-key^="jot-"]')) return; const id = t.dataset.key.slice(4); let dl = t.parentNode.querySelector('datalist'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'nt-dl-' + id; t.parentNode.append(dl); t.setAttribute('list', dl.id); } dl.replaceChildren(...engine.typeAhead(t.value, id).map((x) => { const o = document.createElement('option'); o.value = x; return o; })); }, true);
  // a pasted list is one item per line (a one-line field would join the lines)
  document.addEventListener('paste', (e) => { const t = e.target; if (!t.matches || !t.matches('[data-key="add"],[data-key^="jot-"]')) return; const clip = (e.clipboardData && e.clipboardData.getData('text/plain')) || ''; if (!/\n/.test(clip.trim())) return; e.preventDefault(); const text = t.value.slice(0, t.selectionStart) + clip + t.value.slice(t.selectionEnd); live().then((l) => l.paste(t, text)); }, true);
  document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('[data-form^="nt."]'); if (f && !f.closest('.sheet,[data-nt-host]')) { e.preventDefault(); live().then((l) => l.form(e)); } }, true);
  document.addEventListener('change', (e) => { const t = e.target; if (t.closest && !t.closest('.sheet,[data-nt-host]') && t.dataset && t.dataset.chg && t.dataset.chg.startsWith('nt.')) live().then((l) => l.form(e)); }, true);
  if (typeof window !== 'undefined') { let t = 0; const again = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => fit()); }; window.addEventListener('resize', again); if (document.fonts && document.fonts.ready) document.fonts.ready.then(again); if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(again), seen = new WeakSet(), watch = () => document.querySelectorAll('.widget[data-type="notes"] .widget-body').forEach((b) => { if (!seen.has(b)) { seen.add(b); ro.observe(b); } }); setInterval(watch, 2000); watch(); } if (typeof MutationObserver !== 'undefined') new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-look', 'data-size'] }); }
  const timer = setInterval(async () => { if (typeof document !== 'undefined' && document.hidden) return; try { if (loadedFor !== today()) { await ensure(); await refresh(); } else engine.lockRelock && engine.lockRelock(); } catch { /* next tick */ } }, 30000);
  const show = (...a) => live().then((l) => l.show(...a));
  return { refresh, show, open: show, get acts() { return L ? Object.keys(L.acts) : []; }, live, engine, ctx, dispose() { clearInterval(timer); } };
}
function saveDownload(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text instanceof Uint8Array ? text : text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

