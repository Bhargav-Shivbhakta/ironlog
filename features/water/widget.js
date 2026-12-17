// The Water widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall, opens the sheets (core/ui/sheet)
// and routes every control (data-act="wt.<name>|<arg>"; the mockup's "w." renamed because the frame owns w.move and w.size).
// One Undo for every change: the engine state before it is written back.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { widgetBody } from './views.js';
import * as SH from './sheets.js';
import { viewOf } from './model.js';
import { fit } from './fit.js';
import { insightData, buildCards, needsOf, insightsSheet } from './insights.js';
import { parseTime, nextFreeSlot } from './time-parse.js';
import { fmt, clock, hhmm, fromUnit, RULES, planList } from '../../engines/water/index.js';

const SHEETS = { custom: SH.custom, plan: SH.plan, days: SH.days, settings: SH.settings, insights: (v, D) => insightsSheet(D.ins || {}) };
const DETENT = { custom: 'medium', plan: 'large', days: 'medium', settings: 'large', insights: 'large' };
// deps: {engine (engines/water), registry, look?, kv?, today, notify?: (title, body) => void}
export function installWater({ store = null, engine, registry, look = () => document.documentElement.dataset.look || 'precision', kv = null, today, notify = defaultNotify }) {
  const UI = { off: 0, sel: -1 }, D = { ml: 150, plan: { t: '', ml: '250' } }; let hhAt = 0, handle = null, name = null, ready = null, loadedFor = null; const notified = new Set();
  if (typeof document !== 'undefined' && !document.querySelector('link[data-water-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./water.css', import.meta.url).href; l.dataset.waterCss = ''; document.head.append(l); }
  const ensure = async () => { if (loadedFor === today() && ready) return ready; loadedFor = today(); ready = engine.load(); await ready; if (kv) D.ml = (await kv.get('water.lastCustom')) || D.ml; engine.applyWeather().then(() => engine.importHealth()).then(() => autos()).then(() => refresh()).catch(() => {}); return ready; };
  const autos = async () => { for (const a of await engine.evaluate()) UI.notice = a.text; };      // shown as a line in the widget with one Undo, not a toast over the buttons
  const V = () => viewOf(engine, UI);

  registry.register({ type: 'water', app: 'today', title: 'Water', icon: 'droplet', async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: widgetBody(V(), size, look()) }; } });

  // ---------- drawing ----------
  async function refresh() {
    await ensure(); if (Date.now() - hhAt > 60000) { hhAt = Date.now(); await engine.household().catch(() => {}); } const v = V();
    for (const el of document.querySelectorAll('.widget[data-type="water"]')) { const body = el.querySelector('.widget-body'); if (body && el.dataset.state !== 'loading') body.innerHTML = widgetBody(v, el.dataset.size, look()); }
    fit(); redrawSheet(v);
  }
  const say = (message, undo) => {
    const show = () => { toast({ message, action: undo ? { label: 'Undo', run: async () => { await undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait();
  };
  // run a change: snapshot, do it, redraw, toast with Undo. fn returns the message, or false for "nothing happened"
  async function change(fn, { undo = true } = {}) {
    await ensure(); const snap = engine.snapshot(), msg = await fn(); if (msg === false || msg == null) { await refresh(); return; }
    await refresh(); say(msg, undo ? () => engine.revert(snap) : null);
  }

  // ---------- sheets ----------
  const draftFor = (n) => { if (n === 'custom') D.cu = D.ml; if (n === 'plan' && !D.plan.t) D.plan = { t: nextFreeSlot(engine.ctx().now, engine.plan().map((p) => p.time)), ml: '250' }; };
  const setHead = (h3, c) => { h3.innerHTML = c.t + (c.sub ? `<small>${c.sub}</small>` : ''); };
  async function show(n) {
    await ensure(); if (n === 'insights') { const t = today(), data = await insightData(store, t).catch(() => null); D.ins = { cards: data ? buildCards(data, t) : [], needs: data ? needsOf(data, t) : [], open: D.ins ? D.ins.open : new Set() }; } if (n === 'days') { UI.off = 0; UI.sel = -1; } if (n === 'custom') D.cu = D.ml; if (n === 'plan' && !D.plan.t) draftFor('plan');
    const c = SHEETS[n](V(), n === 'custom' ? { ml: D.cu } : D);
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; name = n; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n]; return;
    }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n], onClose: () => { if (me === handle) { handle = null; name = null; } } });
    const me = handle; name = n; handle.el.dataset.app = 'today'; handle.el.dataset.sheetName = n; handle.el.classList.add('wsheet'); setHead(handle.el.querySelector('h3'), c);
    handle.el.addEventListener('input', onInput); handle.el.addEventListener('change', onChange);
  }
  function redrawSheet(v = V()) {
    if (!handle || !handle.el.isConnected || !name) return;
    const c = SHEETS[name](v, name === 'custom' ? { ml: D.cu } : D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement);
    if (inSheet && document.activeElement.matches('input[data-bind]') && name !== 'plan') return;          // typing: do not replace the field under the cursor
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; const f = handle.el.querySelector('.sheet-foot'); if (f && c.f) f.innerHTML = c.f;
    if (fa && inSheet) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  const closeSheet = () => { if (!handle) return; const h = handle; handle = null; name = null; h.close(true); };

  // ---------- actions (names are the mockup's, "w." -> "wt.") ----------
  const nm = (a) => a.split('|');
  const act = {
    add: (a) => change(async () => { const [ml, label] = nm(a), r = await engine.add(+ml); return `${label || 'Drink'} logged · ${fmt(engine.state(), +ml)}${r.matched ? ' · for ' + clock(r.matched.time) : ''}`; }),
    plan: (id) => change(async () => { const r = await engine.drinkPlanned(id); if (!r) return false; const p = engine.plan().find((x) => x.id === id); return `${clock(p.time)} drink logged · ${fmt(engine.state(), r.s.ml)}`; }),
    ptick: (id) => change(async () => { const p = engine.plan().find((x) => x.id === id); if (!p) return false;
      if (p.s === 'done') { await engine.untick(id); return `${clock(p.time)} drink unticked`; }
      const r = await engine.drinkPlanned(id); return `${clock(p.time)} drink logged · ${fmt(engine.state(), r.s.ml)}`; }),
    undo: () => change(async () => { const g = await engine.undoLast(); return g ? `Last drink removed · ${fmt(engine.state(), g.ml)}` : false; }),
    snooze: () => change(async () => { const r = await engine.snooze(); return r ? `Next drink moved to ${clock(r.time)}` : false; }),
    skip: () => change(async () => { const r = await engine.skip(); return r ? `${clock(r.time)} drink skipped` : false; }),
    bell: () => change(async () => { await engine.set({ rem: !engine.state().rem }); return engine.state().rem ? 'Reminders on' : 'Reminders off'; }),
    bellset: (_, t) => change(async () => { await engine.set({ rem: !!t.checked }); return engine.state().rem ? 'Reminders on' : 'Reminders off'; }),
    auto: () => change(async () => { const r = await engine.autoPlan(); if (!r) return 'No time left in your day'; return `Rest of the day planned: ${r.count} drink${r.count > 1 ? 's' : ''} of ${fmt(engine.state(), r.each)}`; }),
    custom: () => show('custom'), cstep: (d) => { D.cu = Math.max(0, Math.min(RULES.customMax, (+D.cu || 0) + +d)); redrawSheet(); }, cset: (v) => { D.cu = +v; redrawSheet(); },
    clog: async () => { const v = +D.cu || 0; if (!v) return; D.ml = v; if (kv) kv.set('water.lastCustom', v); closeSheet(); await change(async () => { const r = await engine.add(v); return `${fmt(engine.state(), v)} logged${r.matched ? ' · for ' + clock(r.matched.time) : ''}`; }); },
    planopen: () => show('plan'), pml: (v) => { D.plan.ml = v; redrawSheet(); },
    addplan: () => { const t = parseTime(D.plan.t); if (Number.isNaN(t)) { toast({ message: 'Type a time like 14:00', kind: 'error' }); placeToast(); return; }
      return change(async () => { const ml = +D.plan.ml || 250; await engine.addPlan(t, ml); D.plan = { t: '', ml: String(ml) }; draftFor('plan'); return `Planned ${fmt(engine.state(), ml)} at ${clock(t)}`; }); },
    rm: (id) => change(async () => { const p = engine.plan().find((x) => x.id === id); await engine.removePlan(id); return p ? `${clock(p.time)} removed from the plan` : false; }),
    days: () => show('days'), insights: () => show('insights'),
    'ins.why': (id) => { const o = D.ins.open; o.has(id) ? o.delete(id) : o.add(id); redrawSheet(); },
    'ins.do': (a) => { const [id] = a.split('|'); if (id === 'water.add') return act.custom(); if (id === 'water.addReminder') return act.settings(); toast({ message: 'Opens in its app' }); placeToast(); },
    dnav: (d) => { const v = V(), step = +d; if (step > 0 && !viewHasEarlier(v)) return; UI.off = Math.max(0, UI.off + step); UI.sel = -1; refresh(); },
    settings: () => show('settings'),
    accept: async (id) => { const r = await engine.accept(id); await refresh(); if (r) say(r.text, () => engine.undoAuto()); },
    dismiss: async (id) => { if (id === 'notice') UI.notice = null; else engine.dismiss(id); await refresh(); },
    undoauto: async () => { await engine.undoAuto(); UI.notice = null; await refresh(); },
    mode: (a) => { const [rule, m] = a.split('|'); return engine.setMode(rule, m).then(refresh); },
    weather: () => runService('weather'), import: () => runService('health'),
    set: async (key, t) => { let on = !!t.checked;
      if (key === 'notif' && on) { on = await askNotify(); if (!on) { toast({ message: 'Notifications are blocked in this browser', kind: 'error' }); placeToast(); } }
      await ensure(); await engine.set({ [key]: on }); await refresh();
      if (on && key === 'weatherGoal') await runService('weather'); if (on && key === 'healthImport') await runService('health'); },
    gstep: (d) => change(async () => { await engine.set({ goal: engine.state().goal + +d }); return false; }),
    unit: (u) => change(async () => { await engine.set({ unit: u }); return false; }),
    snz: (v) => change(async () => { await engine.set({ snooze: +v }); return false; }), every: (v) => change(async () => { await engine.set({ every: +v }); return false; }),
  };
  // the two outside services: say plainly what happened (nothing is hidden, nothing changes on an error)
  async function runService(which) {
    await ensure(); const r = which === 'weather' ? await engine.applyWeather({ force: true }) : await engine.importHealth(); await refresh();
    const msg = r.ok ? (which === 'weather' ? r.why : `${r.days} day${r.days === 1 ? '' : 's'} updated from ${r.source}`) : (r.message || 'Something went wrong. Try again later.');
    toast({ message: msg, kind: r.ok ? 'ok' : 'error' }); placeToast();
  }
  const viewHasEarlier = (v) => { const n = v.all.length, end = n - v.off * 30, st = Math.max(0, end - 30); return st > 0 && v.all.slice(0, st).some((r) => r.ml > 0); };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="wt."]'); if (!t) return;
    const a = t.dataset.act.slice(3), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1), f = act[k]; if (!f) return;
    e.stopPropagation(); if (t.tagName === 'A') e.preventDefault();
    Promise.resolve(f(v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); });
  }, true);
  // the chart is one large target: tap anywhere on it to pick that day; arrow keys step a day
  document.addEventListener('click', (e) => { const c = e.target.closest('[data-scrub]'); if (!c) return; const p = c.getAttribute('data-scrub').split('|'), r = c.getBoundingClientRect(); UI.sel = +p[0] + Math.max(0, Math.min(+p[1] - 1, Math.floor((e.clientX - r.left) / r.width * +p[1]))); refresh().then(() => { const n = document.querySelector('[data-scrub]'); if (n) n.focus({ preventScroll: true }); }); });
  document.addEventListener('keydown', (e) => { const c = e.target.closest && e.target.closest('[data-scrub]'); if (!c || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; e.preventDefault();
    const p = c.getAttribute('data-scrub').split('|'), lo = +p[0], hi = lo + +p[1] - 1; UI.sel = Math.max(lo, Math.min(hi, +c.getAttribute('aria-valuenow') + (e.key === 'ArrowLeft' ? -1 : 1))); refresh().then(() => { const n = document.querySelector('[data-scrub]'); if (n) n.focus({ preventScroll: true }); }); });
  // typed fields
  function onInput(e) { const t = e.target, b = t.dataset && t.dataset.bind; if (b === 'plan.t') D.plan.t = t.value; }
  async function onChange(e) {
    const t = e.target, b = t.dataset && t.dataset.bind; if (!b || !b.startsWith('set.')) return; const key = b.slice(4), w = engine.state(), val = t.value.trim();
    if (key === 'start' || key === 'end') { const m = parseTime(val); if (Number.isNaN(m)) { toast({ message: 'Type a time like 7:00', kind: 'error' }); placeToast(); return redrawSheet(); } await engine.set({ [key]: hhmm(m) }); }
    else if (key === 'ncup' || key === 'nbottle' || key === 'nthird') await engine.set({ [key]: val.slice(0, 12) || w[key] });
    else if (key === 'pantryProduct') { await engine.set({ pantryProduct: val || null }); await engine.syncPantryNow(); }
    else if (['cup', 'bottle', 'third'].includes(key)) { const n = parseFloat(val.replace(',', '.')); await engine.set({ [key]: Number.isFinite(n) && n >= 0 ? fromUnit(w, n) : w[key] }); }
    await refresh();
  }
  const askNotify = async () => { try { if (!window.Notification) return false; if (Notification.permission === 'granted') return true; return (await Notification.requestPermission()) === 'granted'; } catch { return false; } };

  // ---------- the clock: every 30 s the pace line moves; a due drink may notify; a new day reloads ----------
  const timer = setInterval(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    try { if (loadedFor !== today()) await ensure(); else await autos(); const p = engine.state() && engine.due();
      if (p && engine.state().notif && !notified.has(p.id) && window.Notification && Notification.permission === 'granted') { notified.add(p.id); notify('Time to drink water', fmt(engine.state(), p.ml) + ' planned for ' + clock(p.time)); }
      if (document.querySelector('.widget[data-type="water"]') && !(handle && handle.el.contains(document.activeElement))) await refresh(); } catch { /* next tick */ }
  }, 30000);
  return { refresh, show, open: show, acts: Object.keys(act), engine, dispose() { clearInterval(timer); } };
}
function defaultNotify(title, body) { try { new Notification(title, { body }); } catch { /* not allowed */ } }
