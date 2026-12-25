// The Schedule widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall from the model, opens the sheets
// (core/ui/sheet) and menus, and routes every control (data-act="s.<name>|<arg>"). The mockup's controls are kept one for one; the brief's extras
// (timeline drag, replan, reviews, find a time for both, routine editor, automations, sharing, insights, settings) open as sheets.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { confirmDialog } from '../../core/ui/dialog.js';
import { placeToast } from '../toast-place.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { toMin } from '../../engines/schedule/clock.js';
import { move as tlMove, resize as tlResize, overlapping, warning, nearestFree, liftsOnHold, HOLD_MS, HOLD_SLOP_PX } from '../../engines/schedule/timeline.js';
import { rankTasks, } from '../../engines/schedule/agenda.js';
import { parseTimetable } from '../../engines/schedule/parse.js';
import { WEEK_ORDER, validateWeek } from '../../engines/schedule/blocks.js';
import { widgetBody, headTools, headMeta } from './widget-views.js';
import * as A from './sheets.js';
import * as B from './sheets2.js';
import { ic, esc, hmOf, hmShow } from './html.js';
import { longDate, DAY_SHORT } from './model.js';
import { fit } from './fit.js';
import * as X from './extras.js';
import * as M from './more.js';
import { urlOk } from '../../engines/schedule/extras.js';
import { PEEK_KEY } from './peek.js';

const SHEETS = { block: A.block, event: A.event, day: A.day, task: A.task, week: A.week, free: A.free, search: A.search, cats: A.cats, add: A.add, timeline: B.timeline, replan: B.replan, review: B.review, both: B.both, routine: B.routine, starters: B.starters, copyday: B.copyday, suggest: B.suggest, paste: B.paste, automations: B.automations, sharing: B.sharing, insights: B.insights, settings: B.settings, ...M.SHEETS };
const DETENT = { block: 'medium', event: 'large', day: 'large', task: 'large', week: 'large', free: 'medium', search: 'large', cats: 'medium', add: 'large', timeline: 'large', replan: 'medium', review: 'medium', both: 'large', routine: 'large', starters: 'large', copyday: 'medium', suggest: 'large', paste: 'large', automations: 'large', sharing: 'large', insights: 'large', settings: 'large', calendars: 'large', plan: 'large', reminders: 'large' };
Object.assign(SHEETS, X.SHEETS); Object.assign(DETENT, X.DETENT);
const parseRef = (a) => ({ date: a.slice(0, 10), id: a.slice(11) });

export function installSchedule({ model: m, registry, today, look, deps = {} }) {
  let handle = null, name = null, D = {}, loading = null, menu = null, drag = null, draftReturn = null;
  const editFields = (e) => JSON.stringify([e.activity.trim(), e.start, e.end, e.link || '', (e.url || '').trim(), e.category || '', !!e.fixed, JSON.stringify(e.steps || [])]);
  const editDirty = () => !!(D.edit && D.edit0 != null && editFields(D.edit) !== D.edit0);
  // unsaved block edits, in the editor itself or parked while the person is in the categories sheets ("Edit categories")
  const pending = () => (name === 'routine' ? editDirty() : !!(draftReturn && draftReturn.edit && draftReturn.edit0 != null && editFields(draftReturn.edit) !== draftReturn.edit0));
  async function askDiscard() { if (name !== 'routine') { await returnDraft(); D.confirm = { all: true }; } else D.confirm = D.confirm ? null : { all: true }; await redrawSheet(); }
  const S = m.engine, kv = m.kv;
  if (typeof document !== 'undefined' && !document.querySelector('link[data-schedule-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./schedule.css', import.meta.url).href; l.dataset.scheduleCss = '1'; document.head.append(l); }
  const ensure = () => (m.b ? Promise.resolve() : (loading = loading || m.load()));
  registry.register({ type: 'schedule', app: 'schedule', title: 'Schedule', icon: 'calendar-clock',
    async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => { decorate(); fit(); })); const out = { body: widgetBody(m, size), tools: headTools(m, size), meta: size === 'M' ? headMeta(m, 'M') : '' }; remember(size, out); return out; } });
  // the peek (peek.js) draws the first screen from this copy next time, before the engine loads
  let snap = null;
  const remember = async (size, out) => { if (!kv || !kv.set) return; try { snap = snap && snap.date === today() ? snap : { date: today(), sizes: {} }; snap.sizes[size] = out; await kv.set(PEEK_KEY, snap); } catch { /* the peek is optional */ } };
  function decorate() {
    document.querySelectorAll('.widget[data-type="schedule"]').forEach((el) => {
      const size = el.dataset.size, cnt = el.querySelector('.cnt');
      if (size === 'M' && cnt && m.b) { const p = m.b.days[0].progress; cnt.className = 'cnt wmeta'; cnt.textContent = p.done + ' of ' + p.total + ' done'; }
      if (size === 'W') { const s = el.querySelector('.widget-head > span'); if (s) s.textContent = 'This week'; }
      if (size === 'S' && cnt) cnt.remove();
    });
  }
  async function refresh() {
    await m.load();
    for (const el of document.querySelectorAll('.widget[data-type="schedule"]')) {
      const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body || el.dataset.state === 'loading') continue;
      const keep = [...body.querySelectorAll('[data-k]')].map((e) => [e.dataset.k, e.scrollTop]), fa = body.contains(document.activeElement) ? document.activeElement.dataset.act : null;
      body.innerHTML = widgetBody(m, size); keep.forEach(([k, y]) => { const e = body.querySelector(`[data-k="${k}"]`); if (e) e.scrollTop = y; });
      const row = el.querySelector('.whrow'); let tools = row && row.querySelector('.wtools'); const t = headTools(m, size);
      if (t && row) { if (!tools) { tools = document.createElement('span'); tools.className = 'wtools'; row.append(tools); } tools.innerHTML = t; }
      if (fa) { const f = [...body.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (f) try { f.focus({ preventScroll: true }); } catch { /* gone */ } }
    }
    decorate(); fit(); await drawPage(); await redrawSheet();
  }
  // ---------- the laptop pages (laptop.js): loaded only when the app's own page is opened on a wide screen ----------
  const PG = { el: null, code: null, P: null, kit: null, n: 0 };
  const pageCtx = () => ({ m, S, P: PG.P, person: deps.person });
  async function drawPage() {
    if (!PG.el || !PG.el.isConnected || !PG.code || !m.b) return;
    if (PG.P.tab === 'settings' && !PG.P.menu && PG.el.querySelector('[data-sv-on]')) return;          // the settings tab draws itself
    const turn = ++PG.n, html = await PG.code.schedulePage(pageCtx()); if (turn !== PG.n) return;
    const back = PG.kit.keepFocus(PG.el), y = window.scrollY; PG.el.innerHTML = html; back(); window.scrollTo(0, y);
  }
  const goPage = (t) => { PG.P.tab = t; PG.P.menu = false; if (location.hash !== '#schedule-' + t) location.hash = '#schedule-' + t; return drawPage(); };
  async function mountApp(el, tab) {
    await ensure();
    if (!PG.code) { const [code, shared, kit] = await Promise.all([import('./laptop.js'), import('../pages-a.js'), import('../keep-focus.js')]); PG.code = code; PG.kit = kit; PG.P = code.initPage(); shared.pagesCss(el.ownerDocument);
      Object.assign(act, code.pageActs({ m, S, P: PG.P, draw: drawPage, go: goPage, act, show }));
      // a page button closes the menu it came from
      document.addEventListener('click', (e) => { if (!PG.el || !PG.P.menu || e.target.closest('[data-act="s.lpmore"]')) return; if (!e.target.closest('.pa .pop') || e.target.closest('[role="menuitem"]')) { PG.P.menu = false; setTimeout(drawPage, 0); } });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && PG.el && PG.P.menu) { PG.P.menu = false; drawPage(); } });
    }
    PG.el = el; PG.P.tab = tab || 'today'; PG.P.menu = false; await drawPage();
  }
  window.addEventListener('resize', () => fit());
  // a bus event from another app (a tick, a saved event) refreshes what is on screen
  if (deps.bus) for (const t of ['block.ticked', 'event.saved', 'event.removed', 'agenda.changed', 'routine.changed', 'chore.done', 'chore.undone', 'task.done', 'task.reopened', 'meal.logged', 'workout.finished', 'time.dayChanged']) deps.bus.on(t, () => { clearTimeout(refresh.t); refresh.t = setTimeout(() => { if (!drag) refresh(); }, 60); });

  // ---------- toast with Undo ----------
  // a toast's times in the person's format (the engines write "14:30"); times-in.js loads on the first toast, not on the widget's first paint
  let TI = null, TT = null;
  // typed time fields take "6:30 pm", "6.30pm" or "18:30" and store "18:30" (engines/time/clock-input.js, loaded with the first save)
  const typed = () => (TT ||= import('../../engines/time/clock-input.js')).then((x) => x.typedTime);
  const say = (r) => { if (!r || !r.msg) return;
    const show = async () => { const msg = await (TI ||= import('../../core/ui/times-in.js')).then((x) => x.timesIn(r.msg), () => r.msg); toast({ message: msg, action: r.undo && !r.noUndo ? { label: 'Undo', run: async () => { await r.undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait(); };
  async function run(p, { close = false } = {}) {
    const r = await p;
    if (r && r.error && r.message) { if (D && name) { D.err = r.message; await redrawSheet(); } else say({ msg: r.message, noUndo: true }); return r; }
    if (close && !(r && r.keep)) closeSheet();
    await refresh(); say(r); return r;
  }

  // ---------- sheets ----------
  async function prep(n, arg) {
    const b = m.b;
    if (X.SHEETS[n]) { D = await X.prep(n, { m, S, arg, D }); return; }
    if (M.SHEETS[n]) { D = await M.prep(n, { m, S, deps, D }); return; }
    if (n === 'block') { const r = parseRef(arg); D = { id: r.id, date: r.date }; }
    if (n === 'event') { const r = parseRef(arg), x = m.find(r.id, r.date), raw = (x && x.raw) || {}; D = { id: r.id, date: r.date, dirty: false, d: x ? { title: x.title, date: raw.recurring ? raw.startDate || x.date : raw.date || x.date, start: x.startHM, end: x.endHM, repeat: x.repeat || 'once', location: x.where || '', notes: x.notes || '', url: (x.link && x.link.url) || raw.url || '' } : {}, travel: raw.travel && raw.travel.minutes ? raw.travel.minutes + ' min of travel is blocked before it.' : '' }; }
    if (n === 'week') D = { mode: D.mode || 'list' };
    if (n === 'task') { const t = m.apps.tasks && m.apps.tasks.get ? await m.apps.tasks.get(arg) : null; D = t ? { id: arg, f: { title: t.title, due: t.due || b.today, dueTime: t.dueTime || '', est: t.est || 0, priority: t.priority || 0, notes: t.notes || '' }, err: '' } : { id: arg, f: null }; }
    if (n === 'free') { const sl = await S.freeSlots(b.today, { minutes: 20, from: b.now }), tasks = m.apps.tasks && m.apps.tasks.unplaced ? rankTasks(((await m.apps.tasks.unplaced()) || []).map((t) => ({ ...t, estimate: t.minutes }))) : [], used = new Set();
      D = { slots: sl.map((q) => { const t = tasks.find((x) => !used.has(x.id) && (x.estimate || 30) <= q.end - q.start); if (t) used.add(t.id); return { ...q, task: t ? { id: t.id, title: t.title, minutes: t.estimate || 30 } : null }; }) }; }
    if (n === 'search') D = { q: '', res: [] };
    if (n === 'cats') { const { cats } = await S.categories(), week = b.days; D = { cats: cats.map((c) => ({ ...c, n: week.reduce((s, d) => s + d.items.filter((x) => x.cat === c.key && x.type !== 'travel').length, 0) })) }; }
    if (n === 'add') { const at = /~(\d\d:\d\d)$/.exec(arg || ''); if (at) arg = arg.slice(0, 10); const day = arg && /^\d{4}-/.test(arg) ? arg : arg !== undefined && arg !== '' && !isNaN(+arg) ? b.days[+arg].date : b.today, sl = day === b.today ? (b.free || []).map((q) => Math.ceil(Math.max(q.start, b.now + 10) / 15) * 15) : [540, 660, 840, 1080];
      D = { form: { kind: 'event', title: '', say: '', date: day, start: at ? at[1] : hmOf(sl[0] != null ? sl[0] : 660), len: 30, repeat: 'once', block: '', est: 20, trm: '' }, times: sl.map(hmOf), pv: null, err: '', blocks: b.days[0].blocks.filter((x) => ['work', 'chore'].includes(x.cat)) }; }
    if (n === 'timeline') D = { i: arg !== undefined && arg !== '' ? +arg : 0, sel: D.sel && name === 'timeline' ? D.sel : null, warn: '', push: null };
    if (n === 'timeline') { try { D.tray = m.apps.tasks && m.apps.tasks.unplaced && m.apps.tasks.fit ? ((await m.apps.tasks.unplaced()) || []).slice(0, 12).map((t) => ({ id: String(t.id), title: t.title, minutes: t.minutes || 30 })) : []; } catch { D.tray = []; } D.pick = null; }
    if (n === 'replan') D = { aiNote: '' };
    if (n === 'review') { let c = b.cards.find((x) => x.kind === arg); if (!c && arg === 'morning') c = await S.morning(b.today).catch(() => null); if (!c && arg === 'evening') c = await S.evening(b.today).catch(() => null);
      D = { kind: arg, card: arg === 'weekly' ? await S.weekly(b.today) : c, step: 0, pick: {}, placed: [] };
      if (arg === 'evening' && c) for (const id of (c.move || [])) D.pick[id] = 'tomorrow'; if (arg === 'evening' && c) for (const id of (c.letGo || [])) D.pick[id] = 'go'; }
    if (n === 'both') { const prev = D.f && name === 'both' ? D.f : null; D = { f: prev || { minutes: 60, prefer: '', days: 14, title: '' }, res: null }; }
    if (n === 'routine') { const week = await S.week(), cc = await S.categories(); D = { week, cats: cc.cats, pins: cc.pins, day: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][(weekday(b.today) + 6) % 7], alt: 0, edit: null, err: '' }; }
    if (n === 'copyday') D = { day: D.day, to: new Set() };
    if (n === 'suggest') { const l = await S.suggestRoutine(); D = { list: l, pick: new Set(l.map((_, i) => i)) }; }
    if (n === 'paste') D = { text: '', res: null };
    if (n === 'automations') D = { auto: await autoData() };
    if (n === 'sharing') D = { people: deps.people ? await deps.people() : [], who: null, pv: null }, D.who = D.people[0] && D.people[0].id, await shareView();
    if (n === 'insights') D = { cards: await m.insights().catch(() => []), open: D.open || new Set(), stats: await S.stats().catch(() => null) };
    if (n === 'settings') { const a = await travelAvail(); D = { avail: a, plName: '', msg: '' }; }
  }
  const WHY = { 'no-server': 'The map service is not connected yet.', 'no-key': 'The map service is not switched on yet.', 'off-by-you': '' };
  async function travelAvail() { try { const a = await S.travel.available(), svc = a.on || (a.why === 'off-by-you' && await S.travel.serviceOn()); return { travel: !!svc, why: WHY[a.why] != null ? WHY[a.why] : 'Not set up yet.' }; } catch { return { travel: false, why: 'Not set up yet.' }; } }
  async function autoData() { const a = S.automations; return { rules: a.rules, modes: await a.modes(), proposals: await a.proposals(), runs: await a.runs(), shows: await a.shows() }; }
  async function shareView() { if (D.who) D.pv = await S.sharePreview((m.b.settings.share || {})[D.who] || 'none', (D.people.find((p) => p.id === D.who) || {}).name || 'They'); }
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t) + (c.sub ? `<span class="sub">${c.sub}</span>` : ''); };
  async function show(n, arg) {
    closeMenu(); await prep(n, arg); name = n; const c = SHEETS[n](m, D);
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; handle.el.setAttribute('aria-label', c.label || ''); return;
    }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n] || 'medium', dirty: () => pending(), onClose: () => { if (me && me._off) me._off(); if (me === handle) { handle = null; name = null; draftReturn = null; } } });
    // SCH-067: unsaved edits in the block editor ask "Discard changes? Keep editing / Discard" inside the sheet, on ×, scrim and Escape (the sheet's own plain dialog stays as the fallback for drag-down)
    const ask = (e) => { if (!pending() || (e.type === 'keydown' && (e.key !== 'Escape' || document.querySelector('dialog[open]')))) return; e.preventDefault(); e.stopImmediatePropagation(); askDiscard(); };
    const onClick = (e) => { if (e.target.closest && (e.target.closest('[data-act="sheet.close"]') || (e.target.classList && e.target.classList.contains('scrim')))) ask(e); };
    handle.el.addEventListener('click', onClick, true); document.addEventListener('click', onClick, true); document.addEventListener('keydown', ask, true); handle._off = () => { document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', ask, true); };
    const closeNow = handle.close; handle.close = async (force = false) => { if (!force && pending()) { await askDiscard(); return false; } document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', ask, true); return closeNow(force); };
    const me = handle; handle.el.dataset.app = 'schedule'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c);
    if (n === 'search' || n === 'add') setTimeout(() => { const q = handle && handle.el.querySelector(n === 'add' ? '#add-say' : '#srch-q'); if (q) q.focus({ preventScroll: true }); }, 60);
  }
  async function redrawSheet() {
    if (!handle || !handle.el.isConnected || !name || drag) return;
    if (name === 'block' || name === 'event') { if (!m.find(D.id, D.date)) { closeSheet(); return; } }
    if (name === 'free') { const keep = D; await prep('free'); }
    if (name === 'replan' && !(m.b.replan.moves || []).length) D.done = true;
    const c = SHEETS[name](m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement), keepId = inSheet && document.activeElement.id, pos = keepId && document.activeElement.selectionStart;
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; let f = handle.el.querySelector('.sheet-foot'); if (f && c.f) f.innerHTML = c.f; else if (c.f && !f) { f = document.createElement('div'); f.className = 'sheet-foot'; f.innerHTML = c.f; handle.el.append(f); } else if (f && !c.f) f.remove();
    if (inSheet) { const el = keepId ? handle.el.querySelector('#' + keepId) : fa ? [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa) : null; if (el && !el.disabled) try { el.focus({ preventScroll: true }); if (pos != null && el.setSelectionRange) el.setSelectionRange(pos, pos); } catch { /* gone */ } }
  }
  const closeSheet = () => { if (!handle) return; const h = handle; handle = null; name = null; h.close(true); };

  // ---------- menus ----------
  function closeMenu() { if (!menu) return; menu.scrim.remove(); menu.el.remove(); const o = menu.opener; menu = null; if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch { /* fine */ } }
  const mi = (a, l, i) => `<button type="button" role="menuitem" data-act="s.${a}">${l}${ic(i)}</button>`;
  const MENUS = { more: () => `<p class="mh">Schedule</p>${mi('settings', 'Schedule settings', 'settings')}<hr>${mi('week.open', 'This week', 'calendar-days')}${mi('tl.open|0', 'Timeline', 'calendar-clock')}${mi('ft.open', 'Find free time', 'clock')}${mi('plan.open', 'Plan my tasks', 'zap')}${mi('day.open', 'Your day: tasks and chores', 'list-checks')}${mi('rv.open|morning', 'Plan my day', 'sun')}${mi('rv.open|evening', 'Close the day', 'moon')}${mi('bt.open', 'Find a time for both', 'users')}<hr>${mi('gt.open', 'Go to a day', 'calendar-search')}${mi('rt.open', 'Your routine', 'pencil')}${mi('cat.open', 'Categories', 'tag')}${mi('past.tog', m.ui.hidePast ? 'Show past blocks' : 'Hide past blocks', 'history')}<hr>${mi('am.open', 'Automations', 'zap')}${mi('sh.open', 'Sharing', 'lock')}${mi('rem.open', 'Reminders', 'bell')}${mi('cal.open', 'Calendars', 'calendar-days')}${mi('ins.open', 'Insights', 'chart-column')}${mi('set.open', 'Your places and travel', 'map-pin')}${m.deps_open ? '<hr>' + mi('open', 'Open Schedule', 'external-link') : ''}` };
  function openMenu(k, arg, anchor) {
    closeMenu(); const scrim = document.createElement('div'); scrim.style.cssText = 'position:fixed;inset:0;z-index:42;background:transparent'; scrim.addEventListener('click', closeMenu);
    const el = document.createElement('div'); el.className = 'cm-menu'; el.setAttribute('role', 'menu'); el.dataset.app = 'schedule'; el.innerHTML = MENUS[k](arg);
    document.body.append(scrim, el); menu = { el, scrim, opener: anchor };
    const r = anchor.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight; let top = r.bottom + 4; if (top + hh > innerHeight - 12) top = Math.max(12, r.top - hh - 6);
    el.style.top = top + 'px'; el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; const f = el.querySelector('button'); if (f) f.focus({ preventScroll: true });
  }

  // ---------- add: the preview card, the form ----------
  let pvTimer = 0;
  async function updatePreview() {
    const t = (D.form.say || '').trim(), kw = /^(task|chore)\s*[:\-]?\s+(.+)$/i.exec(t);
    if (kw) {                                              // "task renew passport" / "chore clean the windows": a task or chore in the same two taps as an event
      D.form.kind = kw[1].toLowerCase(); D.form.title = kw[2].trim(); D.form.autoKind = true; D.pv = null;
      const bx = handle && handle.el.querySelector('#add-pv'); if (bx) bx.innerHTML = `<p class="cline">${esc(D.form.kind === 'task' ? 'Adds a task' : 'Adds a chore')}: ${esc(D.form.title)}</p>`; const tt = handle && handle.el.querySelector('#add-title'); if (tt) tt.value = D.form.title; return;
    }
    if (D.form.autoKind) { D.form.kind = 'event'; D.form.autoKind = false; }
    if (!t) { D.pv = null; } else D.pv = await S.preview(t, { date: m.b.today });
    const p = D.pv && D.pv.parsed; if (p) { D.form.title = p.title || D.form.title; D.form.date = p.date || D.form.date; if (p.start) D.form.start = p.start; if (p.start && p.end) D.form.len = Math.max(5, toMin(p.end) - toMin(p.start)); if (p.repeat && p.repeat.type) D.form.repeat = p.repeat.type; D.form.location = p.location || ''; if (D.pv.travel && D.pv.travel.minutes) D.form.trm = String(D.pv.travel.minutes); }
    const box = handle && handle.el.querySelector('#add-pv'); if (box) box.innerHTML = A.preview(m, D); const ti = handle && handle.el.querySelector('#add-title'); if (ti && p) ti.value = D.form.title;
  }
  async function addGo() {
    const f = D.form, title = (f.title || '').trim(); if (!title) { D.err = 'Type a name first.'; await redrawSheet(); const i = handle && handle.el.querySelector('#add-title'); if (i) i.focus(); return; }
    if (f.kind === 'event') {
      const end = hmOf(toMin(f.start) + f.len), tr = D.pv && D.pv.travel && D.pv.travel.minutes ? D.pv.travel : (+f.trm > 0 ? { minutes: +f.trm } : null);
      const r = D.pv && D.pv.parsed && f.say ? await S.addFromPreview({ ...D.pv, parsed: { ...D.pv.parsed, title, date: f.date, start: f.start, end, repeat: f.repeat === 'once' ? null : { type: f.repeat } }, travel: tr ? { ...(D.pv.travel || {}), minutes: tr.minutes, block: null } : null }) : await S.addEvent({ title, date: f.date, start: f.start, end, repeat: f.repeat, location: f.location, travel: tr ? { minutes: tr.minutes } : undefined });
      if (r.error) { D.err = r.message || 'Check the form.'; return redrawSheet(); }
      return run(Promise.resolve({ ...r, msg: title + ' added to ' + m.dayName(f.date) + ' at ' + f.start }), { close: true });
    }
    const app = f.kind === 'task' ? m.apps.tasks : m.apps.chores, label = f.kind === 'task' ? 'To-Do' : 'Chores';
    if (!app || !app.add) { D.err = 'Open ' + label + ' to add this. It is not connected here yet.'; return redrawSheet(); }
    const blk = f.kind === 'task' ? f.block : ((m.b.days.find((d) => d.date === f.date) || m.b.days[0]).blocks.find((x) => x.cat === 'chore') || {}).id || '';
    const id = await app.add({ title, date: f.date, blockId: blk, minutes: f.est }); await run(Promise.resolve({ msg: title + ' added to ' + label + (blk ? ', in ' + ((m.find(blk, f.date) || {}).title || 'a block') : ''), undo: async () => { if (app.remove) await app.remove(id); } }), { close: true });
  }

  // ---------- timeline drag ----------
  const tlItems = () => m.b.days[D.i].items.filter((x) => ['block', 'event', 'travel'].includes(x.type));
  function lift(el, e) { drag.lifted = true; el.classList.add('lifted'); try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } if (navigator.vibrate) navigator.vibrate(8); }
  function apply(el, a) {
    const tl = el.closest('.tl'), lo = +tl.dataset.lo, px = +tl.dataset.px, self = drag.self;
    el.style.top = (a.start - lo) * px + 'px'; el.style.height = Math.max(26, (a.end - a.start) * px) + 'px'; el.querySelector('small').textContent = hmShow(a.start) + '–' + hmShow(a.end);
    const names = overlapping(a, tlItems().filter((x) => x.type !== 'travel'), self.id); const w = document.getElementById('tl-warn'); if (w) w.innerHTML = names.length ? ic('triangle-alert', 'icon--s') + esc(warning(names)) : ''; drag.warn = names.length ? warning(names) : '';
  }
  function onDown(e) {
    const el = e.target.closest && e.target.closest('.tl-it'); if (!el || !handle || name !== 'timeline' || e.button > 0) return;
    const r = parseRef(el.dataset.ref), x = m.find(r.id, r.date); if (!x) return;
    if (drag) clearTimeout(drag.timer);
    drag = { el, x, self: x, y0: e.clientY, x0: e.clientX, t0: performance.now(), lifted: false, edge: e.target.closest('.tl-grip') ? 'end' : null, a: { start: +el.dataset.start, end: +el.dataset.end }, movable: el.dataset.movable === '1', warn: '' };
    if (!drag.movable) return;
    if (e.pointerType === 'mouse') lift(el, e); else drag.timer = setTimeout(() => { if (drag && !drag.lifted && liftsOnHold(performance.now() - drag.t0, drag.moved || 0)) lift(el, e); }, HOLD_MS);
  }
  function onMove(e) {
    if (!drag) return; const dy = e.clientY - drag.y0, dx = e.clientX - drag.x0; drag.moved = Math.max(drag.moved || 0, Math.hypot(dx, dy));
    if (!drag.lifted) { if (drag.moved > HOLD_SLOP_PX && e.pointerType !== 'mouse') { clearTimeout(drag.timer); drag = null; } else if (drag.moved > 4 && e.pointerType === 'mouse') lift(drag.el, e); return; }
    e.preventDefault(); const tl = drag.el.closest('.tl'), lo = +tl.dataset.lo, hi = +tl.dataset.hi, delta = dy / +tl.dataset.px, base = { start: +drag.el.dataset.start, end: +drag.el.dataset.end };
    drag.a = drag.edge ? tlResize(base, 'end', delta, { lo, hi }) : tlMove(base, delta, { lo, hi }); apply(drag.el, drag.a);
  }
  async function onUp(e) {
    if (!drag) return; const d = drag; clearTimeout(d.timer); drag = null; d.el.classList.remove('lifted');
    if (!d.lifted) return; d.did = true; setTimeout(() => { dragged = false; }, 0); dragged = true;
    const x = d.x; if (d.a.start === +d.el.dataset.start && d.a.end === +d.el.dataset.end) { await redrawSheet(); return; }
    const r = await S.moveBlock(x.date, x.id, { start: d.a.start, end: d.a.end, count: !d.edge });
    if (r.error) { say({ msg: r.message || 'That did not work.', noUndo: true }); await refresh(); return; }
    await refresh(); const near = r.overlap && r.overlap.length ? nearestFree({ id: x.id, start: d.a.start, end: d.a.end }, tlItems().filter((q) => q.type !== 'travel'), { lo: m.b.days[D.i].bounds.dayStart, hi: m.b.days[D.i].bounds.dayEnd }) : null;
    say({ msg: r.msg + (r.warning ? '. ' + r.warning : ''), undo: r.undo }); if (near != null && r.overlap.length) D.warn = (r.warning || '') + ' Free at ' + hmShow(near) + '.'; D.push = r.overlap && r.overlap.length ? { date: x.date, id: x.id, start: d.a.start, end: d.a.end } : null; await redrawSheet();
  }
  let dragged = false, gridY = null;
  document.addEventListener('pointerdown', (e) => { const l = e.target.closest && e.target.closest('.wg-add'); gridY = l ? e.clientY : null; }, true);
  document.addEventListener('pointerdown', onDown, true); document.addEventListener('pointermove', onMove, { capture: true, passive: false }); document.addEventListener('pointerup', onUp, true); document.addEventListener('pointercancel', () => { if (drag) { clearTimeout(drag.timer); drag.el.classList.remove('lifted'); drag = null; redrawSheet(); } }, true);
  document.addEventListener('touchmove', (e) => { if (drag && drag.lifted) e.preventDefault(); }, { passive: false });

  // ---------- actions ----------
  const sel = (k) => handle && handle.el.querySelector(k);
  const withApp = async (key, id, done, label) => { const L = key; return m.tickLinked(L, id, done, label); };
  const act = {
    'b.tick': (a) => { const r = parseRef(a); return run(m.tick(r.date, r.id)); },
    'b.open': async (a) => { const r = parseRef(a); const x = m.find(r.id, r.date); if (!x) return; if (x.type === 'event' && !x.auto) return show('event', a); if (x.type === 'travel') return show('event', r.date + '~' + x.forId); if (x.type === 'source' || x.auto) return act['b.link'](a); return show('block', a); },
    'b.link': (a) => { const r = parseRef(a), x = m.find(r.id, r.date); if (!x || !x.link) return; if (x.link.app === 'url') { window.open(x.link.url, '_blank', 'noopener'); return; } if (deps.open) return deps.open(x.link.app, x); say({ msg: 'Opens ' + (x.link.label || x.link.app) + ' for ' + x.title, noUndo: true }); },
    'b.skip': (a) => { const r = parseRef(a); return run(S.skip(r.date, [r.id]).then((q) => q || { msg: 'Skipped today' }), { close: true }); },
    v: async (v) => { m.setView(v); await refresh(); }, 'v.day': async (i) => { m.setView(i); closeSheet(); await refresh(); },
    'wk.day': async (i) => { m.setView(i); await refresh(); await show('week'); const hs = handle && [...handle.el.querySelectorAll('.shs')][+i]; if (hs) handle.body.scrollTop += hs.getBoundingClientRect().top - handle.body.getBoundingClientRect().top - 8; },
    'lk.tick': (a) => { const [app, id, on] = a.split('~'); const q = Object.values(m.b.linked).flatMap((L) => L[app] || []).find((x) => String(x.id) === id) || m.b.days.flatMap((d) => d.items).find((x) => x.id === app + ':' + id); return run(m.tickLinked(app, id, on === '1', q ? q.title : 'Item')); },
    'tk.open': (id) => show('task', id),
    'tk.day': async (v) => { D.f.due = v; D.err = ''; await redrawSheet(); }, 'tk.pri': async (v) => { D.f.priority = +v; await redrawSheet(); }, 'tk.est': async (v) => { D.f.est = +v; await redrawSheet(); },
    'tk.save': async () => { const t = m.apps.tasks, f = D.f; if (!f.title.trim()) { D.err = 'Type a name first.'; return redrawSheet(); }
      const dt = f.dueTime ? (await typed())(f.dueTime) : null; if (f.dueTime && !dt) { D.err = `Type a time like ${hmShow('09:00')}, or leave it empty.`; return redrawSheet(); }
      const r = await t.edit(D.id, { ...f, title: f.title.trim(), dueTime: dt }); if (!r || !r.ok) { D.err = 'That could not be saved.'; return redrawSheet(); }
      return run(Promise.resolve({ msg: f.title.trim() + ' saved in To-Do', undo: r.undo }), { close: true }); },
    'tk.move': async () => { const title = D.f.title, date = addDays(m.b.today, 1), r = await m.apps.tasks.edit(D.id, { due: date }); if (!r || !r.ok) { D.err = 'That could not be moved.'; return redrawSheet(); }
      return run(Promise.resolve({ msg: title + ' moved to tomorrow', undo: r.undo }), { close: true }); },
    'tk.del': async () => { const title = D.f.title, r = await m.apps.tasks.remove(D.id); if (!r || r.ok === false) { D.err = 'That could not be deleted.'; return redrawSheet(); }
      return run(Promise.resolve({ msg: title + ' deleted', undo: r.undo }), { close: true }); },
    'tk.app': () => { if (deps.open) { closeSheet(); return deps.open('todo', { id: D.id }); } say({ msg: 'Open To-Do for lists and sharing', noUndo: true }); },
    'day.open': () => show('day'), 'week.open': () => show('week'), 'week.mode': async (v) => { D.mode = v; await redrawSheet(); },
    'ft.open': () => show('free'),
    'ft.fit': async (a) => { const [id, s] = a.split('~'), t = D.slots.map((q) => q.task).find((q) => q && String(q.id) === id), start = +s; if (!t || !m.apps.tasks || !m.apps.tasks.fit) return say({ msg: 'Open To-Do to place this task.', noUndo: true });
      const token = await m.apps.tasks.fit(id, { date: m.b.today, start, end: start + t.minutes }); await run(Promise.resolve({ msg: t.title + ' fitted in at ' + hmOf(start), undo: async () => { if (m.apps.tasks.unfit) await m.apps.tasks.unfit(token || id); } })); await redrawSheet(); },
    'srch.open': () => show('search'),
    'srch.go': async (a) => { const [kind, date, id] = a.split('~'); closeSheet(); if (kind === 'block') return show('block', m.b.today + '~' + id); if (kind === 'event') return show('event', (date || m.b.today) + '~' + id); return show('day'); },
    'cat.open': () => show('cats'),
    'cat.tog': async (k) => { const h = new Set(m.b.settings.hidden || []); h.has(k) ? h.delete(k) : h.add(k); await S.saveSettings({ hidden: [...h] }); await refresh(); say({ msg: (m.catMeta(k).label) + (h.has(k) ? ' hidden' : ' shown'), noUndo: true }); },
    'cat.only': async (k) => { await S.saveSettings({ hidden: m.b.days[0].cats.map((c) => c.key).filter((c) => c !== k) }); await refresh(); say({ msg: 'Showing only ' + m.catMeta(k).label, noUndo: true }); },
    'cat.all': async () => { await S.saveSettings({ hidden: [] }); await refresh(); say({ msg: 'All categories shown', noUndo: true }); },
    'past.tog': async () => { closeMenu(); m.ui.hidePast = !m.ui.hidePast; await refresh(); say({ msg: m.ui.hidePast ? 'Past blocks hidden' : 'Past blocks shown', noUndo: true }); },
    // add
    'add.open': (a) => show('add', a),
    // the grid: a tap (or drag) on empty space opens Add with that day and the time under the pointer (15-minute steps)
    'wg.add': (date, el, e) => { const r = el.getBoundingClientRect(); if (!e || !e.detail || !r.height) return show('add', date);
      const y = Math.min(e.clientY, gridY == null ? e.clientY : gridY) - r.top, H0 = +el.dataset.h0, H1 = +el.dataset.h1, min = Math.max(H0, Math.min(H1 - 15, Math.round((H0 + (y / r.height) * (H1 - H0)) / 15) * 15));
      return show('add', date + '~' + hmOf(min)); },
    'add.kind': async (v) => { D.form.kind = v; D.err = ''; await redrawSheet(); }, 'add.day': async (v) => { D.form.date = v; if (D.form.kind === 'task') { const bl = (m.b.days.find((d) => d.date === v) || m.b.days[0]).blocks.filter((x) => ['work', 'chore'].includes(x.cat)); D.blocks = bl; D.form.block = (bl[0] || {}).id || ''; } await redrawSheet(); },
    'add.start': async (v) => { D.form.start = v; await redrawSheet(); }, 'add.len': async (v) => { D.form.len = +v; await redrawSheet(); }, 'add.rep': async (v) => { D.form.repeat = v; await redrawSheet(); }, 'add.block': async (v) => { D.form.block = v; await redrawSheet(); }, 'add.est': async (v) => { D.form.est = +v; await redrawSheet(); },
    'add.go': () => addGo(),
    // event
    'ev.day': async (v) => { D.d.date = v; D.dirty = true; await redrawSheet(); }, 'ev.rep': async (v) => { D.d.repeat = v; D.dirty = true; await redrawSheet(); },
    'ev.del': async (id) => { const r = await S.removeEvent(id); closeSheet(); await refresh(); say(r); },
    'ev.save': async () => { const d = D.d, tt = await typed(), r = await S.updateEvent(D.id, { title: d.title, date: d.date, start: tt(d.start) || d.start, end: tt(d.end) || d.end, repeat: d.repeat, location: d.location, notes: d.notes, url: d.url }); if (r.error) { D.err = r.message || 'Check the form.'; return redrawSheet(); } closeSheet(); await refresh(); say(r); },
    mv: async (a) => { const [d, id, s] = [a.slice(0, 10), a.slice(11, a.lastIndexOf('~')), +a.slice(a.lastIndexOf('~') + 1)]; const x = m.find(id, d); if (!x) return; const r = await S.moveBlock(d, id, { start: s, end: s + (x.end - x.start) }); await refresh(); say({ msg: r.msg + (r.warning ? '. ' + r.warning : ''), undo: r.undo }); },
    // timeline
    'tl.open': (i) => show('timeline', i), 'tl.day': async (i) => { D.i = +i; D.sel = null; await redrawSheet(); },
    'tl.sel': async () => {},
    // date~id~start~end (the id was read as empty before, so every time chip under the timeline said "That did not work.")
    'tl.nudge': async (a) => { const p = a.split('~'), e = +p.pop(), s = +p.pop(), d = p[0], id = p.slice(1).join('~'); const r = await S.moveBlock(d, id, { start: s, end: e, count: false }); if (r.error) { say({ msg: r.message || 'That did not work.', noUndo: true }); return; } D.push = r.overlap && r.overlap.length ? { date: d, id, start: s, end: e } : null; await refresh(); say({ msg: r.msg + (r.warning ? '. ' + r.warning : ''), undo: r.undo }); },
    // push later items back (rating gap 9): the blocks it now sits on slide later in a chain; locked ones and events stay put
    'tl.pickopen': async (id) => { await show('timeline', 0); D.pick = String(id); await redrawSheet(); },
    'tl.pick': async (id) => { D.pick = D.pick === id ? null : id; await redrawSheet(); }, 'tl.place': async (s) => placeAt(+s),
    'tl.push': async () => { const q = D.push; if (!q) return; D.push = null; const r = await S.moveAndPush(q.date, q.id, { start: q.start, end: q.end }); if (r.error) { say({ msg: r.message, noUndo: true }); return redrawSheet(); } D.warn = ''; await refresh(); say({ msg: r.msg, undo: r.undo }); },
    // replan
    'rp.open': () => show('replan'),
    'rp.apply': async () => { const r = await S.applyMoves(m.b.replan.moves); closeSheet(); await refresh(); say(r); },
    'rp.skip': async () => { const ids = m.b.replan.moves.filter((x) => x.kind !== 'push').map((x) => x.id), r = await S.skip(m.b.today, ids); closeSheet(); await refresh(); say(r || { msg: 'Skipped for today', noUndo: true }); },
    'rp.ai': async () => { const r = await S.automations.run('AUT-051', { date: m.b.today }, m.b.today + ':ai:' + Date.now()); D.aiNote = r && r.proposal ? 'The assistant suggested a plan. It is waiting under Automations.' : r && r.skipped === 'off' ? 'The assistant is off. Turn it on under Automations.' : (r && r.error && r.message) || 'The assistant had nothing to suggest.'; await redrawSheet(); },
    // reviews
    'rv.open': (k) => show('review', k),
    'rv.yes': async (k) => { await kv.set('sch.rev.' + k + '.' + m.b.today, 1); await refresh(); say({ msg: k === 'morning' ? 'Have a good day' : 'Day closed', noUndo: true }); },
    'rv.dismiss': async (k) => { await kv.set('sch.rev.' + k + '.' + m.b.today, 1); closeSheet(); await refresh(); },
    // the guided morning plan and evening shutdown (rating gap 12): a few steps, Back and Next, and one change at the end with one Undo
    'rv.step': async (n) => { D.step = Math.max(0, +n); await redrawSheet(); },
    'rv.pick': async (a) => { const [id, v] = a.split('~'); D.pick[id] = v; await redrawSheet(); },
    'rv.place': async (id) => { const q = (m.b.tray || []).find((x) => String(x.id) === id), w = (m.b.free || []).find((f) => f.end - Math.max(f.start, m.b.now) >= ((q && q.minutes) || 30)); if (!q || !w || !m.apps.tasks || !m.apps.tasks.fit) return say({ msg: 'No open time fits it today.', noUndo: true });
      const start = Math.ceil(Math.max(w.start, m.b.now) / 5) * 5, token = await m.apps.tasks.fit(q.id, { date: m.b.today, start, end: start + (q.minutes || 30) }); D.placed.push(String(q.id)); await run(Promise.resolve({ msg: q.title + ' at ' + hmOf(start), undo: async () => { if (m.apps.tasks.unfit) await m.apps.tasks.unfit(token || q.id); D.placed = D.placed.filter((x) => x !== String(q.id)); } })); await redrawSheet(); },
    'rv.finish': async (k) => { await kv.set('sch.rev.' + k + '.' + m.b.today, 1);
      if (k === 'evening') { const mv = Object.keys(D.pick).filter((id) => D.pick[id] === 'tomorrow'), go = Object.keys(D.pick).filter((id) => D.pick[id] === 'go'), undos = [];
        if (mv.length) { const r = await S.eveningMove(mv, m.b.today); if (r && r.undo) undos.push(r.undo); } if (go.length) { const r = await S.skip(m.b.today, go); if (r && r.undo) undos.push(r.undo); }
        closeSheet(); await refresh(); return say({ msg: 'Day closed' + (mv.length ? ', ' + mv.length + ' to tomorrow' : ''), undo: undos.length ? async () => { for (const u of undos.reverse()) await u(); await kv.set('sch.rev.evening.' + m.b.today, 0); } : null, noUndo: !undos.length }); }
      closeSheet(); await refresh(); say({ msg: 'Have a good day', noUndo: true }); },
    'rv.move': async () => { await kv.set('sch.rev.evening.' + m.b.today, 1); const r = await S.eveningMove(D.card.move, m.b.today); closeSheet(); await refresh(); say(r); },
    'rv.letgo': async () => { await kv.set('sch.rev.evening.' + m.b.today, 1); const ids = (D.card.move || []).concat(D.card.letGo || []), r = await S.skip(m.b.today, ids); closeSheet(); await refresh(); say(r || { msg: 'Let go', noUndo: true }); },
    // both
    'bt.open': () => show('both'), 'bt.len': async (v) => { D.f.minutes = +v; await redrawSheet(); }, 'bt.part': async (v) => { D.f.prefer = v; await redrawSheet(); }, 'bt.days': async (v) => { D.f.days = +v; await redrawSheet(); },
    'bt.go': async () => { D.res = await S.findBoth({ minutes: D.f.minutes, prefer: D.f.prefer || null, days: D.f.days }); await redrawSheet(); },
    'bt.pick': async (i) => { const slot = D.res.slots[+i], who = D.people || (deps.people ? await deps.people() : []), p = who[0]; const r = await S.inviteBoth(slot, { title: D.f.title || 'Time together', attendees: p ? [p.id] : [], name: p && p.name, to: p && p.id, outside: false }); closeSheet(); await refresh(); say(r); },
    // sharing
    'sh.open': () => show('sharing'),
    'sh.lv': async (a) => { const [id, lv] = a.split('~'); D.who = id; const r = await S.setShare(id, lv); await m.load(); await shareView(); await redrawSheet(); say(r); },
    'sh.pause': async (h) => { const r = await S.pauseShare(+h); await m.load(); await redrawSheet(); say(r); },
    'sh.resume': async () => { await S.saveSettings({ pausedUntil: 0 }); await m.load(); await redrawSheet(); say({ msg: 'Sharing is back', noUndo: true }); },
    // routine
    'rt.open': () => show('routine'),
    'rt.day': async (v) => { D.day = v; D.alt = 0; D.edit = null; await redrawSheet(); },
    'rt.new': async () => { D.edit = { id: '', activity: '', start: '09:00', end: '10:00', link: '', url: '', category: '', fixed: false, steps: [] }; D.edit0 = editFields(D.edit); D.confirm = null; D.err = ''; await redrawSheet(); },
    'rt.edit': async (id) => { const dd = D.week[D.day], list = D.alt && dd.variants ? dd.variants.alts[D.alt - 1] : dd.blocks, b = list.find((x) => x.id === id); if (b) { D.edit = { id, activity: b.activity, start: b.start, end: b.end, link: (b.link && b.link.app !== 'url' && b.link.app) || '', url: (b.link && b.link.url) || '', category: b.category || '', fixed: !!b.fixed, steps: (b.steps || []).map((x) => ({ title: x.title || x.name || '', minutes: +x.minutes || 0 })) }; D.edit0 = editFields(D.edit); D.confirm = null; D.err = ''; await redrawSheet(); } },
    'rt.cat': async (v) => { D.edit.category = v; await redrawSheet(); },
    'rt.cats': async () => { draftReturn = D; await show('catedit'); D.ret = true; await redrawSheet(); },      // the draft stays; "Back to the block" returns to it
    'rt.keep': async () => { D.confirm = null; await redrawSheet(); },
    'rt.discard': async () => { const all = D.confirm && D.confirm.all; D.confirm = null; D.edit = null; D.edit0 = null; if (all) return closeSheet(); await redrawSheet(); },
    'rt.link': async (v) => { D.edit.link = v; await redrawSheet(); }, 'rt.fixed': async (v) => { D.edit.fixed = v === '1'; await redrawSheet(); }, 'rt.step.add': async () => { (D.edit.steps = D.edit.steps || []).push({ title: '', minutes: 5 }); await redrawSheet(); const i = document.querySelector('[data-in="rt.step.' + (D.edit.steps.length - 1) + '.title"]'); if (i) i.focus(); }, 'rt.step.del': async (i) => { D.edit.steps.splice(+i, 1); await redrawSheet(); }, 'rt.cancel': async () => { if (editDirty()) { D.confirm = { all: false }; return redrawSheet(); } D.edit = null; await redrawSheet(); },
    'rt.save': async () => { const e = D.edit, tt = await typed(), st = tt(e.start), en = tt(e.end); if (!e.activity.trim() || !st || !en) { D.err = `Type a name and times like ${hmShow('09:00')}.`; return redrawSheet(); }
      const u = urlOk(e.url); if (u.error) { D.err = u.message; return redrawSheet(); }
      const dd = D.week[D.day], list = (D.alt && dd.variants ? dd.variants.alts[D.alt - 1] : dd.blocks).slice(), nb = { ...(list.find((x) => x.id === e.id) || {}), start: st, end: en, activity: e.activity.trim(), link: e.url && e.url.trim() ? { app: 'url', url: u.url, label: 'Link' } : e.link ? { app: e.link } : null }; if (e.category) nb.category = e.category; else delete nb.category; if (e.fixed) nb.fixed = true; else delete nb.fixed; { const st = (e.steps || []).filter((x) => String(x.title || '').trim()).map((x) => ({ title: String(x.title).trim().slice(0, 60), minutes: Math.max(0, Math.min(240, Math.round(+x.minutes || 0))) })); if (st.length) nb.steps = st; else delete nb.steps; } if (!e.id) delete nb.id;
      const next = e.id ? list.map((x) => (x.id === e.id ? nb : x)) : list.concat(nb); const bad = validateWeek({ [D.day]: next }, [D.day]); if (bad) { D.err = bad.message; return redrawSheet(); }
      return saveRoutine(next, e.id ? e.activity.trim() + ' saved' : e.activity.trim() + ' added'); },
    'rt.del': async () => { const e = D.edit, dd = D.week[D.day], list = (D.alt && dd.variants ? dd.variants.alts[D.alt - 1] : dd.blocks).filter((x) => x.id !== e.id); return saveRoutine(list, e.activity + ' removed'); },
    'rt.alt': async (v) => { const dd = D.week[D.day], prev = JSON.parse(JSON.stringify(dd)); const variants = v === '1' ? { ref: m.b.today.slice(0, 8) + '01', every: 2, alts: [dd.blocks.map((b) => ({ ...b }))] } : null; await S.saveDay(D.day, dd.blocks, variants); D.week = await S.week(); D.alt = 0; await refresh(); say({ msg: v === '1' ? D.day + ' now alternates weeks' : D.day + ' is the same every week', undo: async () => { await S.saveDay(D.day, prev.blocks, prev.variants); } }); },
    'rt.altsel': async (v) => { D.alt = +v; await redrawSheet(); },
    'rt.starter': () => show('starters'), 'rt.use': async (id) => { const r = await S.applyStarter(id); closeSheet(); await refresh(); say(r); },
    'rt.copyday': () => { const day = D.day; D = { day }; return show('copyday'); }, 'rt.cp': async (v) => { D.to.has(v) ? D.to.delete(v) : D.to.add(v); await redrawSheet(); },
    'rt.cpgo': async () => { const r = await S.copyDay(D.day, [...D.to]); closeSheet(); await refresh(); say(r); },
    'rt.lastweek': async () => { const r = await S.copyLastWeek(); await refresh(); say(r); },
    'rt.suggest': () => show('suggest'), 'rt.sg': async (i) => { D.pick.has(+i) ? D.pick.delete(+i) : D.pick.add(+i); await redrawSheet(); },
    'rt.sggo': async () => { const r = await S.acceptSuggestions([...D.pick].map((i) => D.list[i])); closeSheet(); await refresh(); say(r); },
    'rt.paste': () => show('paste'),
    'pt.read': async () => { D.res = parseTimetable(D.text); await redrawSheet(); },
    'pt.add': async () => { const week = await S.week(), prev = JSON.parse(JSON.stringify(week)); for (const b of D.res.blocks) week[b.day].blocks.push({ start: b.start, end: b.end, activity: b.activity }); for (const d of WEEK_ORDER) await S.saveDay(d, week[d].blocks, week[d].variants); closeSheet(); await refresh(); say({ msg: D.res.blocks.length + ' blocks added', undo: async () => { for (const d of WEEK_ORDER) await S.saveDay(d, prev[d].blocks, prev[d].variants); } }); },
    // automations
    'am.open': () => show('automations'),
    am: async (a) => { const [id, mode] = a.split('~'), r = await S.automations.setMode(id, mode); D.auto = await autoData(); await m.load(); await redrawSheet(); if (r.error) say({ msg: 'Not available yet', noUndo: true }); },
    'am.ok': async (id) => { const r = await S.automations.accept(id); D.auto = await autoData(); await refresh(); if (r.run) say({ msg: r.run.text, undo: async () => { await S.automations.undo(r.run.id); } }); },
    'am.no': async (id) => { await S.automations.dismiss(id); D.auto = await autoData(); await m.load(); await redrawSheet(); },
    'am.undo': async (id) => { await S.automations.undo(id); D.auto = await autoData(); await refresh(); say({ msg: 'Undone', noUndo: true }); },
    'am.show': async (a) => { const src = a, on = !(D.auto.shows.find((x) => x.source === src) || {}).on; const r = await S.automations.setShow(src, on); D.auto = await autoData(); await refresh(); say(r); },
    // insights
    'ins.open': () => show('insights'), why: async (id) => { D.open.has(id) ? D.open.delete(id) : D.open.add(id); await redrawSheet(); },
    'ins.do': (id) => { if (/schedule\.editBlock/.test(id)) return show('routine'); if (/schedule\.open/.test(id)) return show('week'); return show('timeline', 1); },
    // settings
    settings: () => { closeMenu?.(); closeSheet?.(); if (PG.el && PG.el.isConnected) return goPage('settings'); return import('../settings/go.js').then((g) => g.openSettings('schedule')); },          // laptop: the gear tab          // the "…" first row (Settings v2)
    'set.open': () => show('settings'),
    'set.travel': async (v) => { const st = await S.settings(), prev = st.travel; await S.saveSettings({ travel: { ...(prev || {}), on: v === '1' } }); await m.load(); D.avail = await travelAvail(); await redrawSheet(); say({ msg: v === '1' ? 'Travel times on' : 'Travel times off', undo: async () => { await S.saveSettings({ travel: prev }); } }); },
    'set.mode': async (v) => { const st = await S.settings(); await S.saveSettings({ travel: { ...(st.travel || {}), mode: v } }); await m.load(); await redrawSheet(); },
    'set.review': async (a) => { const [k, off] = a.split('~'), st = await S.settings(); await S.saveSettings({ review: { ...(st.review || {}), [k]: off !== '1' } }); await m.load(); await redrawSheet(); },
    'set.studyOpen': async (v) => { await S.saveSettings({ studyOpen: v === '1' }); await m.load(); await redrawSheet(); }, 'set.none': () => {},
    'pl.add': async () => { const n = (D.plName || '').trim(); if (!n) return; const st = await S.settings(), geo = deps.geocode ? await deps.geocode(n).catch(() => null) : null; await S.saveSettings({ places: [...(st.places || []), { name: n, ...(geo ? { lat: geo.lat, lng: geo.lng } : {}) }] }); D.plName = ''; await m.load(); await redrawSheet(); say({ msg: n + ' saved' + (geo ? '' : '. No map position, so set travel minutes yourself.'), undo: async () => { await S.saveSettings({ places: st.places || [] }); } }); },
    'pl.del': async (i) => { const st = await S.settings(), prev = st.places || [], p = prev[+i]; await S.saveSettings({ places: prev.filter((_, k) => k !== +i) }); await m.load(); await redrawSheet(); say({ msg: (p ? p.name : 'Place') + ' removed', undo: async () => { await S.saveSettings({ places: prev }); } }); },
    'data.ics': async () => { const t = await S.exportIcs(m.b.today, 14); download('schedule.ics', 'text/calendar', t); if (!handle) return say({ msg: 'Saved schedule.ics', noUndo: true }); D.msg = 'Saved schedule.ics'; await redrawSheet(); },          // from Settings › Schedule there is no sheet: a toast says it
    'data.json': async () => { const t = await S.exportJson(); download('schedule-backup.json', 'application/json', t); if (!handle) return say({ msg: 'Saved schedule-backup.json', noUndo: true }); D.msg = 'Saved schedule-backup.json'; await redrawSheet(); },
    'data.import': () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json'; inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const r = await S.importJson(await f.text()); D.msg = r && r.error ? r.message || 'That file could not be read.' : 'Restored'; await refresh(); }; inp.click(); },
    open: () => { closeMenu(); if (deps.open) return deps.open('schedule'); say({ msg: 'Schedule opens here', noUndo: true }); },
    menu: (a, el) => { const [k, arg] = a.split('~'); openMenu(k, arg, el); }, 'menu.close': () => closeMenu(), 'sheet.close': () => closeSheet(),
  };
  const returnDraft = async () => { if (!draftReturn) return false; const saved = draftReturn; draftReturn = null; await show('routine'); D = saved; D.ret = false; D.cats = (await S.categories()).cats; await redrawSheet(); return true; };
  const mc = { m, S, deps, say, show, refresh, redraw: () => redrawSheet(), D: () => D, setD: (x) => { D = x; }, close: () => closeSheet() };
  Object.assign(act, M.acts(mc));
  Object.assign(act, X.acts({ m, S, deps, say, show, refresh, returnDraft, redraw: () => redrawSheet(), D: () => D, setD: (x) => { D = x; }, parseRef, run, close: () => closeSheet() }));
  async function saveRoutine(list, msg) { const dd = D.week[D.day], prev = JSON.parse(JSON.stringify(dd)); let variants = dd.variants, blocks = dd.blocks; if (D.alt && variants) { const alts = variants.alts.map((x, i) => (i === D.alt - 1 ? list : x)); variants = { ...variants, alts }; } else blocks = list;
    await S.saveDay(D.day, blocks, variants); D.week = await S.week(); D.edit = null; D.edit0 = null; await refresh(); say({ msg, undo: async () => { await S.saveDay(D.day, prev.blocks, prev.variants); D.week = await S.week(); } }); }
  function download(file, type, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = file; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

  // each tick of the timeline selects a block (a tap that was not a drag)
  // the tray (rating gap 7): a task picked from "To place" goes where the timeline is tapped, on the 5-minute grid
  const placeAt = async (start) => { const q = D.tray && D.tray.find((x) => x.id === D.pick), d = m.b.days[D.i]; if (!q || !d) return; D.pick = null;
    const token = await m.apps.tasks.fit(q.id, { date: d.date, start, end: start + q.minutes }); D.tray = D.tray.filter((x) => x.id !== q.id);
    await run(Promise.resolve({ msg: q.title + ' at ' + hmOf(start), undo: async () => { if (m.apps.tasks.unfit) await m.apps.tasks.unfit(token || q.id); } })); await redrawSheet(); };
  document.addEventListener('click', (e) => {
    const tl = e.target.closest && e.target.closest('#tl'); if (tl && name === 'timeline' && D.pick && !e.target.closest('.tl-it')) { const r = tl.getBoundingClientRect(), lo = +tl.dataset.lo, px = +tl.dataset.px; placeAt(Math.max(0, Math.round((lo + (e.clientY - r.top) / px) / 5) * 5)); return; }
    const it = e.target.closest && e.target.closest('.tl-it'); if (it && name === 'timeline') { if (dragged) { dragged = false; return; } D.sel = D.sel === it.dataset.ref.slice(11) ? null : it.dataset.ref.slice(11); redrawSheet(); return; }
    const t = e.target.closest('[data-act^="s."]'); if (!t) return;
    const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (t.tagName === 'A') e.preventDefault(); const f = act[k]; if (!f) return; e.stopPropagation();
    if (menu && !t.closest('.cm-menu') && k !== 'menu') closeMenu();
    Promise.resolve(f(v, t, e)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); });
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu) { e.stopPropagation(); closeMenu(); }
    const it = e.target.closest && e.target.closest('.tl-it'); if (it && (e.key === 'Enter' || e.key === ' ') && name === 'timeline') { e.preventDefault(); D.sel = D.sel === it.dataset.ref.slice(11) ? null : it.dataset.ref.slice(11); redrawSheet(); }
    if (e.key === 'Enter' && e.target.dataset && /^(add\.title|add\.say)$/.test(e.target.dataset.in)) { e.preventDefault(); addGo(); } }, true);
  document.addEventListener('input', (e) => { const t = e.target, k = t.dataset && t.dataset.in; if (!k) return;
    if (k === 'gt.date') { if (/^\d{4}-\d{2}-\d{2}$/.test(t.value)) act['gt.set'](t.value); return; }
    if (k.startsWith('rt.step.') && D.edit) { const [, , i, f] = k.split('.'), st = (D.edit.steps || [])[+i]; if (st) st[f] = f === 'minutes' ? +t.value.replace(/\D/g, '') || 0 : t.value; return; }
    if (X.input(k, t.value, D)) return;
    if (k === 'srch') { D.q = t.value; clearTimeout(pvTimer); pvTimer = setTimeout(async () => { D.res = await S.search(D.q); const r = document.getElementById('srch-res'); if (r) r.innerHTML = A.searchRes(D); }, 80); }
    else if (k === 'add.title') D.form.title = t.value; else if (k === 'add.trm') D.form.trm = t.value;
    else if (k === 'add.say') { D.form.say = t.value; clearTimeout(pvTimer); pvTimer = setTimeout(updatePreview, 120); }
    else if (k.startsWith('tk.')) { D.f[k.slice(3)] = t.value; }
    else if (k.startsWith('ev.')) { D.d[k.slice(3)] = t.value; D.dirty = true; const b = sel('#ev-save'); if (b) b.disabled = false; }
    else if (k.startsWith('rt.')) D.edit[k.slice(3)] = t.value; else if (k === 'bt.title') D.f.title = t.value; else if (k === 'pt.text') D.text = t.value; else if (k === 'pl.name') D.plName = t.value; });
  // the focus pill counts down on its own: only the number changes
  setInterval(() => { const f = S.focusState(); document.querySelectorAll('[data-focus-left]').forEach((e) => { if (f) e.textContent = X.focusLeftText(f); }); if (!f && m.b && m.b.fs) refresh(); }, 1000);
  return { refresh, show, mountApp, closeSheet, act, say };
}
