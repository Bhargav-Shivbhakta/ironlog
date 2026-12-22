// The Water widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall, opens the sheets (core/ui/sheet)
// and routes every control (data-act="wt.<name>|<arg>"; the mockup's "w." renamed because the frame owns w.move and w.size).
// One Undo for every change: the engine state before it is written back.
import { openSheet } from '../../core/ui/sheet.js';
import { escapeHTML } from '../../core/widgets/frame.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { widgetBody } from './views.js';
import { withBanner } from './banner.js';
import * as SH from './sheets.js';
import { viewOf } from './model.js';
import { dlabel } from './views-core.js';
import { fit } from './fit.js';
import { insightData, buildCards, needsOf, insightsSheet } from './insights.js';
import { parseTime, nextFreeSlot } from './time-parse.js';
import { pour, askNotify } from './effects.js';
import { addDays } from '../../engines/time/civil.js';
import { fmt, clock, hhmm, toUnit, fromUnit, RULES } from '../../engines/water/index.js';

const SHEETS = { custom: SH.custom, plan: SH.plan, days: SH.days, day: SH.day, pattern: SH.pattern, settings: SH.settings, insights: (v, D) => insightsSheet(D.ins || {}) };
const DETENT = { custom: 'large', plan: 'large', days: 'medium', day: 'large', pattern: 'medium', settings: 'large', insights: 'large' };
// deps: {engine (engines/water), registry, look?, kv?, today, notify?: (title, body, {kind, at?, key?}) => void (the hub's h.notifier('water'): the one Notifications engine rings it; the widget never uses the browser's Notification itself), and notify.requestPermission: () => Promise<'granted'|'denied'|'none'>}
export function installWater({ store = null, engine, registry, look = () => document.documentElement.dataset.look || 'precision', kv = null, today, notify = null }) {
  const UI = { off: 0, sel: -1 }, D = { ml: 150, cu: 150, at: '', atSet: false, date: null, day: null, info: null, pattern: null, plan: { t: '', ml: '' } }; let hhAt = 0, handle = null, name = null, ready = null, loadedFor = null; const notified = new Set();
  if (typeof document !== 'undefined' && !document.querySelector('link[data-water-css]')) for (const f of ['water-widget.css', 'water.css']) { if (document.querySelector(`link[href*="/${f}"]`)) continue; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./' + f, import.meta.url).href; l.dataset.waterCss = f; document.head.append(l); }
  const ensure = async () => { if (loadedFor === today() && ready) return ready; loadedFor = today(); ready = engine.load(); await ready; if (kv) D.ml = (await kv.get('water.lastCustom')) || D.ml; engine.applyWeather().then(() => engine.importHealth()).then(() => autos()).then(() => refresh()).catch(() => {}); return ready; };
  const autos = async () => { for (const a of await engine.evaluate()) UI.notice = a.text; };      // shown as a line in the widget with one Undo, not a toast over the buttons
  const V = () => viewOf(engine, UI);

  registry.register({ type: 'water', app: 'today', title: 'Water', icon: 'droplet', async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); const v = V(); return { body: withBanner(v, widgetBody(v, size, look())) }; } });

  // ---------- drawing ----------
  async function refresh() {
    await ensure(); if (Date.now() - hhAt > 60000) { hhAt = Date.now(); await engine.household().catch(() => {}); } const v = V();
    for (const el of document.querySelectorAll('.widget[data-type="water"]')) { const body = el.querySelector('.widget-body'); if (body && el.dataset.state !== 'loading') body.innerHTML = withBanner(v, widgetBody(v, el.dataset.size, look())); }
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
  const draftFor = (n) => { if (n === 'plan' && !D.plan.t) D.plan = { t: nextFreeSlot(engine.ctx().now, engine.plan().map((p) => p.time)), ml: D.plan.ml || String(toUnit(engine.state(), engine.state().bottle)) }; };
  // what a sheet needs beyond the view: the past day on show, the hour pattern
  const extra = (n) => {
    if (D.date) D.day = { date: D.date, total: engine.total(D.date), goal: engine.goal(D.date), plan: engine.plan(D.date), sips: engine.sips(D.date), first: addDays(today(), 1 - RULES.windowDays) };
    else D.day = null;
    if (n === 'pattern') D.pattern = engine.pattern(); return D;
  };
  const setHead = (h3, c) => { h3.innerHTML = escapeHTML(c.t) + (c.sub ? `<small>${escapeHTML(c.sub)}</small>` : ''); };
  async function show(n) {
    await ensure(); if (n === 'insights') { const t = today(), data = await insightData(store, t).catch(() => null); D.ins = { cards: data ? buildCards(data, t) : [], needs: data ? needsOf(data, t) : [], open: D.ins ? D.ins.open : new Set() }; }
    if (n === 'days') { UI.off = 0; UI.sel = -1; } if (n !== 'day' && n !== 'custom') D.date = null; if (n === 'settings') D.info = null;
    if (n === 'plan') draftFor('plan');
    const c = SHEETS[n](V(), extra(n));
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; name = n; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n]; return;
    }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n], onClose: () => { if (me === handle) { handle = null; name = null; D.date = null; } } });
    const me = handle; name = n; handle.el.dataset.app = 'today'; handle.el.dataset.sheetName = n; handle.el.classList.add('wsheet'); setHead(handle.el.querySelector('h3'), c);
    handle.el.addEventListener('input', onInput); handle.el.addEventListener('change', onChange); handle.el.addEventListener('keydown', onEnter);
  }
  function redrawSheet(v = V()) {
    if (!handle || !handle.el.isConnected || !name) return;
    const c = SHEETS[name](v, extra(name)), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement);
    if (inSheet && document.activeElement.matches('input[data-bind]') && name !== 'plan' && name !== 'settings') return;          // typing: do not replace the field under the cursor
    const bind = inSheet && document.activeElement.dataset.bind;
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; const f = handle.el.querySelector('.sheet-foot'); if (f && c.f) f.innerHTML = c.f;
    const el = !inSheet ? null : bind ? handle.el.querySelector(`[data-bind="${bind}"]`) : fa && [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa);
    if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ }
  }
  const closeSheet = () => { if (!handle) return; const h = handle; handle = null; name = null; h.close(true); };

  // ---------- actions (names are the mockup's, "w." -> "wt.") ----------
  const nm = (a) => a.split('|');
  const drinkMsg = (p, r) => `${clock(p.time)} drink logged · ${fmt(engine.state(), r.s.ml)}`;
  // tick, "Now", untick, skip of one planned drink, on today or on the past day on show (date)
  const drink = (id, o) => change(async () => { const p = engine.plan(o.date || today()).find((x) => x.id === id); if (!p) return false; const r = await engine.drinkPlanned(id, o); if (!r) return false; if (!o.date) pour(engine.state(), r.reached); return drinkMsg(p, r); });
  const untick = (id, date) => change(async () => { const p = engine.plan(date || today()).find((x) => x.id === id), gone = await engine.untick(id, date || today()); return p && gone.length ? `${clock(p.time)} drink unticked` : false; });
  const skip = (id, date) => change(async () => { const r = await engine.skip(id || undefined, date || today()); return r ? `${clock(r.time)} drink ${r.skipped ? 'skipped' : 'back in the plan'}` : false; });
  const tick = (id, date) => (engine.plan(date || today()).some((x) => x.id === id && x.s === 'done') ? untick(id, date) : drink(id, { date }));
  const addDrink = (ml, label, o) => change(async () => { const r = await engine.add(ml, o); pour(engine.state(), r.reached); return `${label || fmt(engine.state(), ml)}${label ? ' logged · ' + fmt(engine.state(), ml) : ' logged'}${o.date ? ' on ' + dlabel(o.date) : ''}${r.matched ? ' · for ' + clock(r.matched.time) : ''}`; });
  const openCustom = async (date) => { await ensure(); D.date = date || null; D.cu = D.ml; D.atSet = false; D.at = date ? '12:00' : clock(engine.ctx().now); await show('custom'); };
  const act = {
    add: (a) => { const [ml, label] = nm(a); return addDrink(+ml, label || 'Drink', {}); },
    plan: (id) => drink(id, {}), ptick: (id) => tick(id), ptnow: (id) => drink(id, { atPlanned: false }), untick: (id) => untick(id), skip: (id) => skip(id),
    premind: (id) => change(async () => { const r = await engine.toggleRemind(id); return r == null ? false : r ? 'Reminder on for this drink' : 'Reminder off for this drink'; }),
    dtick: (id) => tick(id, D.date), duntick: (id) => untick(id, D.date), dskip: (id) => skip(id, D.date),
    dadd: (a) => { const [ml, label] = nm(a); return addDrink(+ml, label, { date: D.date, at: null }); }, dcustom: () => openCustom(D.date),
    dundo: () => change(async () => { const g = await engine.undoLast(D.date); return g ? `Removed ${fmt(engine.state(), g.ml)} from ${dlabel(D.date)}` : false; }),
    day: (date) => { D.date = date; return show('day'); }, dayto: (n) => { const d = addDays(D.date, +n); if (d >= today()) return closeSheet(); D.date = d; redrawSheet(); }, daytoday: () => closeSheet(),
    undo: () => change(async () => { const g = await engine.undoLast(); return g ? `Last drink removed · ${fmt(engine.state(), g.ml)}` : false; }),
    snooze: async (id) => { await ensure(); const n = engine.snoozeReminder(id); await refresh(); say(`Snoozed ${n} min`, () => engine.unsnooze(id)); },
    later: () => change(async () => { const r = await engine.snooze(); return r ? `Next drink moved to ${clock(r.time)}` : false; }),
    bell: () => change(async () => { await engine.set({ rem: !engine.state().rem }); return engine.state().rem ? 'Reminders on' : 'Reminders off'; }),
    bellset: (_, t) => change(async () => { await engine.set({ rem: !!t.checked }); return engine.state().rem ? 'Reminders on' : 'Reminders off'; }),
    auto: () => change(async () => { const r = await engine.autoPlan(); if (!r) return 'No time left in your day'; return `Rest of the day planned: ${r.count} drink${r.count > 1 ? 's' : ''} of ${fmt(engine.state(), r.each)}`; }),
    custom: () => openCustom(), cstep: (d) => { D.cu = Math.max(0, Math.min(RULES.customMax, (+D.cu || 0) + +d)); redrawSheet(); }, cset: (v) => { D.cu = +v; redrawSheet(); },
    clog: async () => {
      const v = +D.cu || 0, date = D.date; if (!v) return; if (v > RULES.customMax) return warn(`Up to ${fmt(engine.state(), RULES.customMax)} at a time`);
      const typed = D.atSet || date ? parseTime(D.at) : engine.ctx().now; if (D.at.trim() && Number.isNaN(typed)) return warn('Type a time like 14:00');
      const at = D.atSet || date ? (Number.isNaN(typed) ? undefined : typed) : undefined;
      D.ml = v; if (kv) kv.set('water.lastCustom', v); if (!date) closeSheet();
      await addDrink(v, '', { ...(date ? { date } : {}), ...(at === undefined ? {} : { at }) }); if (date) await show('day');
    },
    planopen: () => show('plan'), pml: (v) => { D.plan.ml = v; redrawSheet(); },
    addplan: () => { const t = parseTime(D.plan.t); if (Number.isNaN(t)) return warn('Type a time like 14:00');
      const n = parseFloat(String(D.plan.ml).replace(',', '.')), ml = fromUnit(engine.state(), n); if (!(ml > 0 && ml <= RULES.customMax)) return warn('Type an amount');
      return change(async () => { await engine.addPlan(t, ml); D.plan = { t: '', ml: String(n) }; draftFor('plan'); return `Planned ${fmt(engine.state(), ml)} at ${clock(t)}`; }); },
    rm: (id) => change(async () => { const p = engine.plan().find((x) => x.id === id); await engine.removePlan(id); return p ? `${clock(p.time)} removed from the plan` : false; }),
    days: () => show('days'), insights: () => show('insights'), pattern: () => show('pattern'),
    'ins.why': (id) => { const o = D.ins.open; o.has(id) ? o.delete(id) : o.add(id); redrawSheet(); },
    'ins.do': (a) => { const [id] = a.split('|'); if (id === 'water.add') return act.custom(); if (id === 'water.addReminder') return act.settings(); toast({ message: 'Opens in its app' }); placeToast(); },
    info: (k) => { D.info = D.info === k ? null : k; redrawSheet(); },
    dnav: (d) => { const v = V(), step = +d; if (step > 0 && !viewHasEarlier(v)) return; UI.off = Math.max(0, UI.off + step); UI.sel = -1; refresh(); },
    settings: () => show('settings'),
    reset: () => change(async () => { await engine.reset(); return 'Water settings reset'; }),
    accept: async (id) => { const r = await engine.accept(id); await refresh(); if (r) say(r.text, () => engine.undoAuto()); },
    dismiss: async (id) => { if (id === 'notice') UI.notice = null; else engine.dismiss(id); await refresh(); },
    undoauto: async () => { await engine.undoAuto(); UI.notice = null; await refresh(); },
    mode: (a) => { const [rule, m] = a.split('|'); return engine.setMode(rule, m).then(refresh); },
    weather: () => runService('weather'), import: () => runService('health'),
    set: async (key, t) => { const on = !!t.checked; await ensure();
      if (key === 'notif' && on) { const p = await askNotify(notify); if (p !== 'granted') { t.checked = false; await engine.set({ notif: false }); await refresh(); return warn(p === 'none' ? 'This browser has no notifications' : 'Notifications were blocked'); } }
      await engine.set({ [key]: on }); await refresh();
      if (on && key === 'weatherGoal') await runService('weather'); if (on && key === 'healthImport') await runService('health'); },
    gstep: (d) => change(async () => { await engine.set({ goal: Math.max(RULES.goalMin, engine.state().goal + +d) }); return false; }),
    unit: (u) => change(async () => { await engine.set({ unit: u }); D.plan = { t: '', ml: '' }; return false; }),
  };
  function warn(message) { toast({ message, kind: 'error' }); placeToast(); }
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
  function onInput(e) {
    const t = e.target, b = t.dataset && t.dataset.bind; if (b === 'plan.t') D.plan.t = t.value; else if (b === 'plan.ml') D.plan.ml = t.value;
    else if (b === 'cu.at') { D.at = t.value; D.atSet = true; }
    else if (b === 'cu.ml') { const n = parseFloat(t.value.replace(',', '.')), v = V(); D.cu = n > 0 ? fromUnit(v.w, n) : 0; const go = handle.el.querySelector('[data-act="wt.clog"]'), line = handle.body.querySelector('.cafter'); if (go) { go.disabled = !D.cu; go.innerHTML = SH.logLabel(v, D.cu); } if (line) line.textContent = SH.afterText(v, D); }
  }
  function onEnter(e) {
    const b = e.key === 'Enter' && e.target.dataset && e.target.dataset.bind; if (!b) return;
    if (b.startsWith('plan.')) { e.preventDefault(); act.addplan(); } else if (b.startsWith('cu.')) { e.preventDefault(); act.clog(); } else if (b.startsWith('set.')) { e.preventDefault(); e.target.blur(); }
  }
  async function onChange(e) {
    const t = e.target, b = t.dataset && t.dataset.bind; if (!b || !b.startsWith('set.')) return; const key = b.slice(4), w = engine.state(), val = t.value.trim(), n = parseFloat(val.replace(',', '.'));
    if (key === 'start' || key === 'end') { const m = parseTime(val); if (Number.isNaN(m)) { warn('Type a time like 7:00'); return redrawSheet(); } await engine.set({ [key]: hhmm(m) }); }
    else if (key === 'ncup' || key === 'nbottle' || key === 'nthird') await engine.set({ [key]: val.slice(0, 12) || w[key] });
    else if (key === 'pantryProduct') { await engine.set({ pantryProduct: val || null }); await engine.syncPantryNow(); }
    else if (key === 'goal') { const ml = fromUnit(w, n); if (ml >= RULES.goalMin && ml <= RULES.goalMax) await engine.set({ goal: ml }); else warn(`A goal from 1 to ${fmt(w, RULES.goalMax)}`); }
    else if (key === 'snooze' || key === 'every') { if (n > 0) await engine.set({ [key]: n }); }
    else if (['cup', 'bottle', 'third'].includes(key)) await engine.set({ [key]: Number.isFinite(n) && n >= 0 && fromUnit(w, n) <= RULES.customMax ? fromUnit(w, n) : w[key] });
    t.value = key === 'goal' || key === 'cup' || key === 'bottle' || key === 'third' ? toUnit(engine.state(), engine.state()[key]) : key === 'pantryProduct' ? val : engine.state()[key];
    if (document.activeElement === t) t.blur();
    await refresh();
  }

  // ---------- the clock: every 30 s the pace line moves; a due drink may notify; a new day reloads ----------
  const timer = setInterval(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    try { if (loadedFor !== today()) await ensure(); else await autos(); const p = engine.state() && engine.due();
      if (p && engine.state().notif && notify && !notified.has(p.id)) { notified.add(p.id); await notify('Time to drink water', fmt(engine.state(), p.ml) + ' planned for ' + clock(p.time), { kind: 'drink', key: 'water:' + today() + ':' + p.id }); }
      if (document.querySelector('.widget[data-type="water"]') && !(handle && handle.el.contains(document.activeElement))) await refresh(); } catch { /* next tick */ }
  }, 30000);
  return { refresh, show, open: show, acts: Object.keys(act), engine, dispose() { clearInterval(timer); } };
}
