// Training on a laptop (701 px and up), as drawn in design/laptop-pages-b.html (training-*), beside the Hub sidebar: Today, Progress (Training, Body, Food),
// History, Programme, one exercise, the empty start and Ready programmes. Every control is the widget's own data-act (t.*: the widget and its sheets
// do the work, side sheets on a laptop) or the app pages' (tp.*); the page redraws whenever the widget does (widget.addHost).
// What the drawing leaves out stays one tap away: the full Progress page (medals, consistency, recovery, session length, cardio, body details) and the full
// History page (check-ins, cardio, search, filters, select, delete a week, Recently deleted) open over this page, as before.
// Contract (doors/app-entry.js LAPTOP): mountLaptop(el, {handle, tab}) -> {go(tab), draw()}; handle = registerTraining's result.
import { mountPage } from '../laptop/shell.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { confirmDialog } from '../../core/ui/dialog.js';
import { addDays, weekStartOf } from '../../engines/time/civil.js';
import { readyProgrammes, readyDraft, pickReady } from '../../engines/training/programmes.js';
import { today, todayTools, detail, detailTools } from './laptop-today.js';
import { progress, progressTools, history, historyTools, programme, programmeTools, ready, readyTools } from './laptop-pages.js';
import { records, minutesOf } from './laptop-data.js';
import { btn } from './laptop-kit.js';

export const TABS = [['today', 'Today'], ['progress', 'Progress'], ['history', 'History'], ['programme', 'Programme'], ['settings', 'Settings']];      // Settings: Training settings (Settings v2)
// the page's own rules (the release build keeps a flat copy of every app stylesheet next to the chunks, so the neighbour path works there too)
const css = () => { if (typeof document === 'undefined' || document.querySelector('link[data-training-lap]')) return; const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = new URL('./training-lap.css', import.meta.url).href; l.dataset.trainingLap = '1'; document.head.append(l); };
const kitOf = (eq) => { const s = new Set(eq || []); return ['barbell', 'machine', 'cable'].some((k) => s.has(k)) ? 'gym' : ['dumbbell', 'kettlebells', 'bands'].some((k) => s.has(k)) ? 'home' : 'none'; };

export async function mountLaptop(el, { handle, tab }) {
  css();
  const m = handle.model, engine = handle.engine, widget = handle, pages = handle.pages, deps = handle.deps || {};
  const U = { show: 'training', range: '12w', view: null, x: null, hsel: null, hedit: null, hweeks: 8, pday: null, rsel: null, rf: null };
  let X = null, lib = null, stale = true;
  const say = (r) => { if (!r || !r.msg) return; toast({ message: r.msg, action: !r.noUndo && m.canUndo() ? { label: 'Undo', run: () => m.undo().then(() => widget.refresh()) } : null }); placeToast(); };

  // what the views read: today's model, the stored records and the plan (read again after every change)
  async function load() {
    if (!m.state) await m.load();
    const S = m.state, t = S.date, [rows, daily, cardioRows, an, units, plan, week, draft, eq] = await Promise.all([engine.history.rows('lift'), engine.history.rows('daily'), engine.history.rows('cardio'), engine.analytics(), engine.units.all(), engine.plan(t), m.week(), m.programme().catch(() => null), m.equipment().catch(() => null)]);
    const wk = weekStartOf(t), lifted = new Set(rows.filter((r) => r.date >= wk && (r.w.exercises || []).some((e) => (e.sets || []).length)).map((r) => r.date));
    const phase = plan && plan.phase, live = m.live(), weekN = phase ? Math.floor((Date.parse(t) - Date.parse(phase.start)) / 6048e5) + 1 : null;
    const when = S.restDay ? (S.sched && S.sched.purpose ? S.sched.purpose : 'Rest and recover') : [phase ? `Week ${weekN} of ${phase.name}` : '', live.length ? `about ${minutesOf(live.map((e) => ({ sets: e.sets.length, rest: e.rest })))} min` : ''].filter(Boolean).join(', ');
    const kit = kitOf(eq);
    X = { rows, daily, cardioRows, an, units, plan, week, lifted, when, prevDay: addDays(S.date, -1), lib, kit,
      planName: draft && draft.name, deloadEvery: draft && draft.deload && draft.deload.on ? draft.deload.every : null, dietMenu: !!(draft && draft.diet && draft.diet.on),
      recordDates: new Set(records(rows, t, 400, 9999).map((r) => r.date)), ready: readyProgrammes(), draftOf: (id) => readyDraft(id, t), starters: pickReady({ kit }).slice(0, 3),
      about: (e) => { const x = lib && lib.match(e.name); return x ? lib.label(x) : [e.equip, e.muscleGroup].filter(Boolean).join(', ') || 'Your exercise'; } };
    stale = false;
  }
  async function extras(t) {
    if (t === 'progress' && U.show === 'training' && !X.cards) { try { const I = await import('./insights.js'); X.cards = I.buildCards(await I.insightData(engine, m.state.date), m); } catch { X.cards = []; } }
    if (t === 'progress' && U.show === 'food' && X.energy === undefined) {
      const diet = deps.dietEngine ? await Promise.resolve(deps.dietEngine()).catch(() => null) : null; X.diet = !!diet;
      X.energy = diet ? await diet.energy.forDate(m.state.date).catch(() => null) : null;
      if (diet) { const { foodAverages } = await import('./pages-progress.js'); X.avg = foodAverages(await Promise.all(Array.from({ length: 7 }, (_, i) => diet.diary.totals(addDays(m.state.date, -i)).catch(() => null)))); }
    }
    if (!lib && (t === 'today' || U.view === 'detail')) { try { lib = X.lib = await (await import('./library.js')).loadLibrary(); } catch { lib = null; } }
  }
  // Settings v2: Training settings first; circle, connections, files and equipment are its rows
  const MORE = [[['settings', 'Training settings', 't.settings']], [['zap', 'Quick workout', 't.sheet|quick'], ['mic', 'Log by voice', 't.sheet|voice'], ['shuffle', 'Swap today’s workout', 't.sheet|swap'], ['list', 'Preview the whole workout', 't.sheet|workout'], ['calculator', 'Plate calculator', 't.sheet|plates']],
    [['camera', 'Progress photos', 't.sheet|photos']],
    [['calendar-days', 'Log another day', 't.sheet|day'], ['sparkles', 'Insights', 't.sheet|insights'], ['search', 'Exercise library', 't.sheet|library']],
    [['trash-2', 'Recently deleted', 'tp.page|trash'], ['book-open', 'How this works', 'tp.help'], ['settings', 'All Training tools…', 't.sheet|more']]];

  const page = mountPage(el, { app: 'training', title: 'Training', tab: TABS.some((x) => x[0] === tab) ? tab : 'today', seg: true, tabs: TABS,
    draw: async (t) => {
      if (t === 'settings') return { body: '<div data-sv-tab="training"></div>', more: MORE };          // Settings v2 draws Training settings here
      if (stale || !X) await load(); await extras(t);
      if (U.view === 'detail' && t === 'today') return { body: detail(m, X, U.x), tools: btn('back', 'Today', 'sec', 'chevron-left') + detailTools(U.x) };
      if (U.view === 'ready' && t === 'programme') return { body: ready(m, X, U), tools: readyTools() };
      if (t === 'progress') return { body: progress(m, X, U), tools: progressTools(U) };
      if (t === 'history') return { body: history(m, X, U), tools: historyTools() };
      if (t === 'programme') return { body: programme(m, X, U), tools: programmeTools(X) };
      return { body: today(m, X), tools: todayTools(m, X), more: MORE };
    } });

  // the old pages' code for what this page hands on to them (edit or delete a workout from History, with Undo)
  const histCtx = async () => { const H = await import('./pages-history.js'); const [data, units] = await Promise.all([engine.history.load(), engine.units.all()]);
    const ctx = { m, engine, S: {}, deps, today: m.state.date, data: { data, units }, body: el, redraw: () => page.draw(), reload: () => page.draw(),
      changed: async () => { engine.flush && engine.flush(); await m.load(); stale = true; await widget.refresh(); },
      say: (message, undo, kind) => { toast({ message, kind: kind || 'ok', action: undo ? { label: 'Undo', run: () => Promise.resolve(undo()).then(() => ctx.changed()) } : null }); placeToast(); },
      confirm: (title, body, confirm, danger = true) => confirmDialog({ title, body, confirm, danger }), go: () => {} };
    return { H, ctx }; };
  const local = {
    show: (v) => { U.show = v; }, range: (v) => { U.range = v; },
    detail: async (x) => { if (m.state.cur !== +x) await m.act.jump(+x); U.view = 'detail'; U.x = +x; },
    back: () => { U.view = null; },
    info: async (x) => { if (!lib) lib = X.lib = await (await import('./library.js')).loadLibrary(); const e = m.state.ex[+x], hit = e && lib.match(e.name); if (!hit) { say({ msg: 'This exercise is not in the library yet', noUndo: true }); return false; } await widget.show('exinfo', hit.id); return false; },
    hsel: (id) => { U.hsel = id; }, hmore: () => { U.hweeks += 8; },
    hedit: (id) => { U.hsel = id; U.hedit = U.hedit === id ? null : id; if (U.hedit) setTimeout(() => { const f = el.querySelector('[data-edit] input'); if (f) f.focus(); }, 50); },
    eset: async (what, t) => { const root = t.closest('[data-edit]'); if (!root) return false; const { H, ctx } = await histCtx(); H.editSet(root, t, what); await H.saveEdit(ctx, root); return false; },
    hdel: async (id) => { const { H, ctx } = await histCtx(); await H.acts.del(ctx, id); U.hsel = null; return false; },
    pday: (d) => { U.pday = d; },
    ready: (id) => { U.view = 'ready'; if (id) U.rsel = id; if (page.S.tab !== 'programme') page.S.tab = 'programme'; },
    rsel: (id) => { U.rsel = id; },
    rf: (v) => { const [k, val] = v.split('|'); U.rf = { ...(U.rf || { kit: X.kit, goal: 'muscle', days: 0 }), [k]: k === 'days' ? +val : val }; U.rsel = null; },
    useready: async (id) => {
      const d = readyDraft(id, m.state.date); if (!d) return false;
      if (X.plan && !(await confirmDialog({ title: 'Use ' + d.name + '?', body: 'It replaces your programme from today. You can undo it.', confirm: 'Use it', danger: false }))) return false;
      const r = await m.act.useReady(d); U.view = null; stale = true; await widget.refresh(); say(r); return false;
    },
    full: async (v) => { await pages.open(v, { route: true }); return false; },
  };
  // a tab leaves the exercise or Ready programmes view, and is a route (#training-<tab>): Back goes to the tab before, a link opens it
  el.addEventListener('click', (e) => { const t = e.target.closest('[data-lp]'); if (!t) return; U.view = null; const h = '#training-' + t.dataset.lp; if (typeof location !== 'undefined' && location.hash !== h) window.history.pushState(null, '', h); }, true);
  // a typed change in the History edit fields is saved at once, with Undo (the same code as the History page: pages-history.js saveEdit)
  el.addEventListener('change', async (e) => { const f = e.target, root = f.closest && f.closest('[data-edit]'); if (!root || f.dataset.tpc !== 'edit') return; const { H, ctx } = await histCtx(); await H.saveEdit(ctx, root); });      // a tab leaves the exercise or Ready programmes view
  el.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-tl]'); if (!t || !el.contains(t) || t.disabled) return;
    e.preventDefault(); const a = t.dataset.tl, i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1), f = local[k]; if (!f) return;
    try { const r = await f(v, t); if (r !== false) await page.draw(); } catch (x) { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); }
  });
  // a page that owns a route draws it; the old pages still open for the views the drawing left out
  pages.setOwner && pages.setOwner((v) => el.isConnected && (v === 'progress' || v === 'history'));
  widget.addHost && widget.addHost(() => { stale = true; if (el.isConnected) page.draw(); });
  await page.draw();
  return { ...page, go: (t) => { U.view = null; return page.go(TABS.some((x) => x[0] === t) ? t : null); } };
}
