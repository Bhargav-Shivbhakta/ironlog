// The To-Do and Up next widgets on Today: registers both in core/widgets, draws S / M / L / Wide / Tall, opens the menus and sheets,
// and routes every control (data-act="td.<name>|<arg>" for To-Do, "un.<name>|<arg>" for Up next; the frame owns w.move and w.size).
// Every change goes through the engine, which keeps one record per task and hands back an Undo; this file shows the toast.
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { ic, esc } from './html.js';
import { viewOf } from './model.js';
import { TD, focusLeft } from './views.js';
import { fit } from './fit.js';
import { focusKey, refocus } from './focus.js';

// deps: {engine, upnext, services, registry, kv?, today, blocks?: async () => [labels], upSources?: () => [...], onOpen?(app, ref), here?: async () => {lat, lon}, saveFile?(name, text, type), look?}
let UN = null;                                                                       // the Up next views load with the first Up next widget
const upView = async () => UN || (UN = (await import('./upviews.js')).UN);
export function installTodo(deps) {
  const { engine, upnext, services, registry, today, onOpen = () => {}, saveFile = defaultSave } = deps, look = deps.look || (() => document.documentElement.dataset.look || 'precision');
  const UI = { view: {}, filter: {}, draft: {}, tsel: null, tdone: false }, ctx = { deps, engine, upnext, services, UI, saveFile, onOpen };
  let ready = null, loadedFor = null, seq = 0, extra = {};
  if (typeof document !== 'undefined' && !document.querySelector('link[data-todo-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./todo.css', import.meta.url).href; l.dataset.todoCss = ''; document.head.append(l); }
  const ensure = async () => { if (ready && loadedFor === today()) return ready; loadedFor = today(); ready = (async () => { await engine.load(); await engine.focusRestore(); if (!ctx.watching) { ctx.watching = true; engine.watch(() => { refresh(); ctx.pushSoon(); ctx.placesSoon(); }); engine.attach && engine.attach(deps.bus); upnext.onChange(() => refresh()); } await services.refreshKeys(); ctx.pushSoon(); ctx.placesSoon(); (typeof requestIdleCallback === 'function' ? requestIdleCallback : (f) => setTimeout(f, 400))(() => { const f0 = engine.olderThan(); engine.settleStreak().then(() => { if (engine.olderThan() !== f0) refresh(); }).then(() => engine.backupIfDue()).catch(() => {}); }); })(); return ready; };

  // ---------- the view model: everything the views read, in one object per draw ----------
  async function build() {
    await ensure(); const up = await upnext.view(), items = [...up.today, ...up.tomorrow];
    const first = up.first, partner = await upnext.partnerNext().catch(() => null);
    const blocks = deps.blocks ? await deps.blocks().catch(() => []) : [], digest = engine.digest();
    const V = viewOf(engine, UI, { up: { ...up, find: (k) => items.find((i) => i.k === k), partner, first }, blocks, digest, status: services.status() });
    V.upSources = upnext.sources ? Object.values(upnext.sources()) : []; V.upSourcesAll = deps.upSources ? deps.upSources() : V.upSources; V.extra = extra; return V;
  }
  // reminders with the app closed follow every change, a moment after it
  let pushT = 0; ctx.pushSoon = () => { if (!engine.settings().pushOn) return; clearTimeout(pushT); pushT = setTimeout(() => engine.syncReminders().catch(() => {}), 1500); };
  // location reminders while the app is open: the watcher loads only when some open task has a place
  let places = null; ctx.placesSoon = async () => {
    if (!places) { if (!engine.tasks().some((t) => t.place && !t.done)) return; places = import('./place.js').then((m) => m.createPlaceWatch({ engine, kv: deps.kv, onHit: (t, words) => { say(words + ': ' + t.title, null, { action: { label: 'Mark done', run: async () => { await ctx.run(engine.tick(t.id)); } } }); engine.ringNow(t.id, words).catch(() => {}); } })); }
    (await places).sync();
  };
  let V = null; const cur = () => V;
  ctx.V = cur;

  // The shell redraws the whole page when another app finishes loading, at any moment and not only after our own load. If the add box had the keyboard
  // and was swept away, the new one takes it (the typed words are kept in UI.draft) as soon as it is in the page, so no key is lost and Return still adds.
  let had = null;
  const keepTyping = () => { if (!had || had.isConnected) return; const k = had.dataset && had.dataset.in; if (!k || !k.startsWith('td.add|')) return; if (document.activeElement && document.activeElement !== document.body) return;
    const i = document.querySelector(`.widget[data-type="todo"] [data-in="${CSS.escape(k)}"]`); if (!i) return;
    i.value = UI.draft[k.split('|')[1]] || ''; had = i; i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); };
  if (typeof document !== 'undefined') {
    document.addEventListener('focusin', (e) => { had = e.target; });
    document.addEventListener('pointerdown', (e) => { if (e.target !== had) had = null; }, true);      // a tap elsewhere gives the box up: a later redraw must not reopen the keyboard
    if (typeof MutationObserver === 'function') new MutationObserver(keepTyping).observe(document.body, { childList: true, subtree: true });
  }
  const settle = () => requestAnimationFrame(() => requestAnimationFrame(() => fit()));

  // ---------- registration ----------
  const tools = (size) => (size === 'S' || size === 'M' ? '' : `<button type="button" class="icon-btn" data-act="td.menu|filter|${size}" aria-pressed="${!!UI.filter[size]}" aria-label="Show a list or tag" aria-haspopup="menu">${ic('list-filter')}</button><button type="button" class="icon-btn" data-act="td.sheet|search" aria-label="Search tasks">${ic('search')}</button><button type="button" class="icon-btn" data-act="td.menu|tmore|${size}" aria-label="More To-Do actions" aria-haspopup="menu">${ic('ellipsis')}</button>`);
  const utools = (size) => (size === 'S' || size === 'M' ? '' : `<button type="button" class="icon-btn" data-act="un.menu|umore|${size}" aria-label="More Up next actions" aria-haspopup="menu">${ic('ellipsis')}</button>`);
  const meta = (v) => { const n = TD.S && v.engine.todayOpen().length; return n ? n + ' left' : 'All done'; };
  const umeta = (v) => (v.up.today.length ? v.up.today.length + ' left' : '');
  registry.register({ type: 'todo', app: 'todo', title: 'To-Do', icon: 'circle-check-big', async load(size) { V = await build(); settle(); return { body: TD[size](V), tools: tools(size), meta: meta(V) }; } });
  registry.register({ type: 'upnext', app: 'schedule', title: 'Up next', icon: 'zap', async load(size) { await upView(); V = await build(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: UN[size](V), tools: utools(size), meta: umeta(V) }; } });

  async function refresh(o = {}) {
    const my = ++seq; await ensure(); const v = await build(); if (my !== seq) return; V = v;
    for (const el of document.querySelectorAll('.widget[data-type="todo"],.widget[data-type="upnext"]')) {
      if (el.dataset.state === 'loading') continue; const held = el.contains(document.activeElement) ? focusKey(document.activeElement) : null; const body = el.querySelector('.widget-body'), t = el.dataset.type === 'todo', size = el.dataset.size;
      // never under text still being typed; an empty field keeps the keyboard across the redraw
      const typing = body && body.contains(document.activeElement) && document.activeElement.matches('input,textarea') ? document.activeElement : null;
      if (body && !(typing && typing.value)) { const field = typing && typing.dataset.in; body.innerHTML = (t ? TD : UN || TD)[size](v); if (field) { const i = body.querySelector(`[data-in="${CSS.escape(field)}"]`); if (i) i.focus({ preventScroll: true }); } }
      const c = el.querySelector('.widget-head .cnt'); if (c) c.textContent = t ? meta(v) : umeta(v);
      const tl = el.querySelector('.wtools'); if (tl) tl.innerHTML = t ? tools(size) : utools(size);
      if (held && !el.contains(document.activeElement)) refocus(held);
    }
    fit(); if (ctx.lapDraw) ctx.lapDraw(v); if (o.sheet !== false) ctx.redrawSheet(v);
  }
  const say = (message, undo, o = {}) => {
    const show = () => { toast({ message, kind: o.kind || 'ok', action: undo ? { label: 'Undo', run: async () => { await undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : o.action || null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait();
  };
  ctx.say = say;
  // run an engine write: it returns {msg, undo} or null (then lastWhy says why)
  ctx.run = async (p, o = {}) => { await ensure(); let r; const rf = () => refresh(o.noSheet ? { sheet: false } : {}); try { r = await p; } catch (e) { console.error(e); await rf(); say('Something went wrong. Nothing was changed.', null, { kind: 'error' }); return null; }
    ctx.pushSoon(); await rf(); if (!r) { const w = engine.lastWhy && engine.lastWhy(); if (w && !o.quiet) say(w, null, { kind: 'error' }); return null; }
    if (r.msg && !o.silent) say(r.msg, r.undo); if (settingsCheer(r)) say('Nice. That one is done.', null); return r; };
  const settingsCheer = (r) => engine.settings().cheer && /^Done:/.test(r.msg || '') && false;

  // ---------- menus, sheets and every control load on first use (ui.js); the first tap waits for it, an idle moment after the first draw fetches it ahead ----------
  let ui = null, uiP = null;
  const loadUi = () => uiP || (uiP = import('./ui.js').then((m) => { ui = m.installUi(ctx); return ui; }));
  ctx.loadUi = loadUi; ctx.ensure = ensure; ctx.build = build; ctx.refresh = refresh; ctx.V = cur; ctx.setV = (v) => { V = v; };
  for (const n of ['openMenu', 'show']) ctx[n] = async (...a) => { await loadUi(); return ctx[n](...a); };
  ctx.closeMenu = () => {}; ctx.sheet = () => null; ctx.redraw = () => {}; ctx.redrawSheet = () => {}; ctx.closeSheet = () => {}; ctx.sheetEl = () => null; ctx.setSheet = () => {};
  ctx.reopenTask = (id) => ctx.show('task', { id });
  if (typeof document !== 'undefined') setTimeout(() => loadUi().catch(() => {}), 0);                    // fetched in parallel with the first draw (a separate chunk), so the first tap is never the one that waits
  const toastErr = () => { toast({ message: 'Something went wrong. Try again.', kind: 'error' }); placeToast(); };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="td."],[data-act^="un."]'); if (!t) return; const a = t.dataset.act;
    if (ui) { if (ui.dispatch(a, t, e)) e.stopPropagation(); return; }
    e.stopPropagation(); if (t.tagName === 'A') e.preventDefault(); loadUi().then((u) => u.dispatch(a, t, e)).catch(toastErr);
  }, true);
  const forms = (e) => { (ui ? Promise.resolve(ui) : loadUi()).then((u) => u.onForm(e)).catch(toastErr); };
  document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('[data-form^="td."]'); if (f && !f.closest('.sheet')) { e.preventDefault(); forms(e); } }, true);
  document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('.widget,.td-lap') && e.target.dataset.in && e.target.dataset.in.startsWith('td.')) forms(e); }, true);
  document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('.sheet-body') == null && e.target.dataset && e.target.dataset.chg && e.target.dataset.chg.startsWith('td.')) forms(e); }, true);

  // press and hold (or right-click) a row for its menu
  let press = null, fired = false;
  const rowOf = (e) => e.target.closest('.widget[data-type="todo"] [data-tid],.widget[data-type="upnext"] [data-ukey],.td-lap [data-tid],.td-lap [data-ukey]');
  const openRow = (row) => (row.dataset.tid ? ctx.openMenu('row', row.dataset.tid, row) : ctx.openMenu('ulater', row.dataset.ukey, row));
  document.addEventListener('pointerdown', (e) => { const h = e.target.closest && e.target.closest('.widget[data-type="todo"] .dhandle,.td-lap .dhandle'); if (h && (e.button === 0 || e.pointerType === 'touch')) { e.preventDefault(); const ev = { clientY: e.clientY, pointerId: e.pointerId }; import('./drag.js').then((m) => m.startDrag(ctx, ev, h)); return; } },true);
  document.addEventListener('pointerdown', (e) => { const row = rowOf(e); if (!row || e.target.closest('.tick,.chk,.sbox,.more,.dhandle') || UI.tsel) return; clearTimeout(press); fired = false; press = setTimeout(() => { fired = true; press = null; openRow(row); }, 520); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) document.addEventListener(ev, () => clearTimeout(press), true);
  document.addEventListener('pointermove', (e) => { if (press && Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(press); });
  document.addEventListener('contextmenu', (e) => { const row = rowOf(e); if (!row) return; e.preventDefault(); openRow(row); });
  document.addEventListener('click', (e) => { { const h = e.target.closest && e.target.closest('.dhandle'); if (h) { e.stopPropagation(); e.preventDefault(); if (!ctx.dragged) openRow(h.closest('[data-tid]')); return; } } if (fired) { fired = false; if (rowOf(e)) { e.stopPropagation(); e.preventDefault(); } } }, true);

  // Closing a bigger screen (#todo-search ...) goes back to where it was opened from: Today, the To-Do door or a laptop tab. One step in: the browser's own Back.
  const paged = (u) => /#todo-/.test(u); let from = typeof location === 'undefined' || paged(location.hash) ? null : location.hash, one = false;
  if (typeof window !== 'undefined') window.addEventListener('hashchange', (e) => { const old = new URL(e.oldURL).hash; if (!paged(location.hash)) { from = null; return; } if (!paged(old)) { from = old; one = true; } else one = false; });
  ctx.leavePage = () => { if (from !== null && one) history.back(); else location.hash = from === null ? '#todo' : from; };

  // ---------- the clock: focus countdown every second, the day changing, a due reminder ----------
  const timer = setInterval(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    try { if (loadedFor !== today()) { await ensure(); await refresh(); return; }
      const f = engine.focusState(); if (f) { const s = focusLeft({ engine }); document.querySelectorAll('[data-focus-left]').forEach((x) => { x.textContent = s; }); if (engine.focusDone()) { const r = await engine.focusEnd({ finished: true }); await refresh(); if (r) say(r.msg, null, { action: f.taskId && !(engine.byId(f.taskId) || {}).done ? { label: 'Mark done', run: async () => { await ctx.run(engine.tick(f.taskId)); } } : null }); } } } catch { /* next tick */ }
  }, 1000);
  return { ctx, refresh, show: (...a) => ctx.show(...a), route: async (r) => { const { viewOf } = await import('./pages.js'); if (viewOf(r && r.name) || ui) return (await loadUi()).route(r); }, open: (...a) => ctx.show(...a), acts: async () => (await loadUi()).acts, loadUi, engine, dispose() { clearInterval(timer); } };
}
function defaultSave(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
