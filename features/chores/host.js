// The sheets, pages and menus of the Chores widget and every control that is not a tick: loaded on the first tap (and when the phone is idle), so the widget on Today stays small.
// widget.js routes every data-act="c.<name>|<arg>" here. A sheet and a routed app page use the same views (sheets.js, sheets2.js, app-*.js).
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { addDays } from '../../engines/time/civil.js';
import { library } from '../../engines/chores/index.js';
import { allListHTML } from './widget-views.js';
import * as A from './sheets.js';
import * as B from './sheets2.js';
import { ic, esc } from './html.js';
import { LATER_OPTS, dayName } from './model.js';
import { SEASONS } from '../../engines/chores/season.js';
import { openPage, PAGE_VIEWS, viewOf, routeOf } from './pages.js';
import { choreWide } from './detail-wide.js';

const SHEETS = { chore: A.chore, lists: A.lists, all: A.all, add: A.add, setup: B.setup, fair: B.fair, reminders: B.reminders, automations: B.automations, insights: B.insights, hold: B.hold, merge: B.merge };
const DETENT = { chore: 'medium', lists: 'medium', all: 'large', add: 'large', setup: 'large', fair: 'large', reminders: 'large', automations: 'large', insights: 'large', hold: 'medium', merge: 'large' };

export const stepsOf = (f) => String(f.steps || '').split('\n').map((x) => x.trim()).filter(Boolean), supsOf = (f) => String(f.sup || '').split(',').map((x) => x.trim()).filter(Boolean);
export const detailsOf = (f) => { const st = stepsOf(f), su = supsOf(f); return { startDate: f.freq === 'everyNDays' && f.start ? f.start : null, dueTime: f.time || null, steps: st, instructions: st.join(' \u2192 '), suppliesList: su, supplies: su.join(', '), notes: f.notes.trim() || null, dueBy: f.need && f.freq !== 'asNeeded' ? 'room' : null }; };
// a new chore: only what was filled in (an empty steps or supplies box leaves the how-to the engine infers from the name)
export const newDetails = (f) => Object.fromEntries(Object.entries(detailsOf(f)).filter(([, v]) => v && v.length !== 0));
const seasonForm = (c) => { if (!c.season) return { season: '' }; const p = SEASONS.north.find((x) => x[2] === c.season.from && x[3] === c.season.to); return p ? { season: p[0] } : { season: 'custom', customSeason: c.season }; };
const seasonOf = (f) => { if (!f.season) return null; if (f.season === 'custom') return f.customSeason; const p = SEASONS.north.find((x) => x[0] === f.season); return p ? { from: p[2], to: p[3] } : null; };

// deps: {m, eng, refresh, say, run, router?, ext?: the app screens (lazy)}
export function createHost({ m, eng, refresh, say, run, router = null, loadApp, laptop = () => null }) {
  // the stopwatch of Time it: the sheet's [data-watch-from] counts up once a second while the sheet is open
  let watchT = 0;
  const stopWatch = () => { clearInterval(watchT); watchT = 0; if (D) D.watch = null; };
  const tickWatch = () => { clearInterval(watchT); watchT = setInterval(() => { const el = document.querySelector('[data-watch-from]'); if (!el) { if (!D || !D.watch) clearInterval(watchT); return; } const s = Math.floor((Date.now() - +el.dataset.watchFrom) / 1000); el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, 1000); };
  let handle = null, name = null, D = {}, menu = null, leaving = false, routing = false;
  const b0 = () => m.b;

  async function prep(n, arg) {
    const b = m.b;
    if (n === 'chore') { const keep = D.id === arg && name === 'chore'; D = { ...(keep ? D : { note: '', when: 'now', date: '', chatText: '' }), id: arg, min: addDays(b.today, 1), in3: addDays(b.today, 3), learned: null };
      const L = await eng.day.learn(arg).catch(() => null); D.learned = L ? L.minutes : null; D.svc = await eng.services.status().catch(() => null); D.chat = await eng.notes.list(arg).catch(() => []); }
    if (n === 'all') m.ui.q = '';
    if (n === 'edit') { const c = await eng.chore(arg); n = 'add'; name = 'add'; D = { edit: arg, form: { name: c.name, room: c.room || c.category || '', freq: c.freqType, n: String(c.freqDays || 7), days: (c.days || []).slice(), who: (c.assignedTo || []).slice(), min: String(c.estimatedMinutes || 10), ...seasonForm(c), weather: c.weather || '', proof: !!c.proof, need: c.dueBy === 'room', start: c.startDate || '', time: c.dueTime || '', steps: (c.steps || (c.instructions ? c.instructions.split(' \u2192 ') : [])).join('\n'), sup: (c.suppliesList || (c.supplies ? [c.supplies] : [])).join(', '), notes: c.notes || '' }, rooms: [...new Set([...library.ROOMS.map((r) => r.label), ...b.all.map((r) => r.room).filter(Boolean)])], err: '' }; return; }
    if (n === 'add') D = { form: D.form && D.keepForm ? D.form : { name: '', room: '', freq: 'everyNDays', n: '7', days: [], who: [m.me()], min: '10', season: '', weather: '', proof: false, need: false, start: '', time: '', steps: '', sup: '', notes: '' }, rooms: [...new Set([...library.ROOMS.map((r) => r.label), ...b.all.map((r) => r.room).filter(Boolean)])], err: '' };
    if (n === 'setup') { D = { lib: { rooms: library.ROOMS, flags: library.FLAGS, levels: library.LEVELS }, setup: D.setup || { rooms: new Set(), flags: new Set(), level: 'normal', pv: { groups: [], count: 0, minutes: 0, perPerson: {} } } }; await repreview(); }
    if (n === 'fair') { await m.load(); D = { rot: await eng.rotation.get() }; }
    if (n === 'reminders') D = { rem: await eng.reminders.prefs(), remPlan: await eng.reminders.plan(), autoModes: await eng.automations.modes(), push: false };
    if (n === 'automations') D = { auto: await autoData() };
    if (n === 'insights') D = { cards: await eng.day.cards(m.me()), open: D.open || new Set() };
    if (n === 'hold') D = { hold: await eng.hold.get(), f: '', t: '', err: '' };
    if (n === 'merge') { const sc = m.schedule ? await m.schedule() : null; D = { has: !!sc, sc, mp: sc ? await eng.merge.preview(sc) : null, dups: await eng.merge.duplicates(), undo: await m.kv.get('chores.merge') }; }
  }
  async function autoData() { const a = eng.automations; return { rules: a.rules, modes: await a.modes(), proposals: await a.proposals(), runs: await a.runs(), locked: Object.fromEntries(await Promise.all(a.rules.filter((r) => r.lockedOff).map(async (r) => [r.id, !(await r.lockedOff())]))) }; }
  async function repreview() { const s = D.setup; s.pv = await eng.setup.preview({ rooms: [...s.rooms], flags: [...s.flags], level: s.level }); }
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t) + (c.sub ? `<span class="sub">${c.sub}</span>` : ''); };
  async function show(n, arg) {
    const isPage = PAGE_VIEWS.includes(n);
    let view, c;
    if (isPage) { const app = await loadApp(); D = await app.prep(n, arg, D); view = app.views[n]; } else { await prep(n, arg); if (n === 'edit') n = 'add'; view = SHEETS[n]; }
    const spot = !isPage && laptop() && laptop().inspect ? laptop().inspect(n) : null;
    if (spot) view = choreWide;
    name = n; c = view(m, D);
    if (!isPage && handle && !handle.isPage && !!handle.inline !== !!spot) { closeSheet(); name = n; }
    if (spot && handle && handle.inline) handle.mark = 'c.open|' + D.id;
    if (isPage && handle && !handle.isPage) closeSheet();
    if (!isPage && handle && handle.isPage) closePage();
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; handle.el.dataset.sheetName = n; if (!isPage) { handle.el.dataset.detent = DETENT[n] || 'medium'; handle.el.setAttribute('aria-label', c.label || ''); } else if (router && !routing) router.go(routeOf(n)); return;
    }
    if (isPage) {
      const lp = laptop(), box = lp && lp.pageBox ? lp.pageBox() : null;
      handle = openPage({ title: c.t, inside: box, onClose: () => { if (me === handle) { handle = null; name = null; } if (box && lp.pageClosed) lp.pageClosed(); if (router && !leaving) router.go('chores'); } }); const me = handle; setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; handle.el.dataset.sheetName = n;
      if (c.f) { const f = document.createElement('div'); f.className = 'sheet-foot'; f.innerHTML = c.f; handle.el.append(f); } if (router && !routing) router.go(routeOf(n)); if (box) lp.draw(); handle.el.querySelector('h3').focus({ preventScroll: true }); return;
    }
    handle = (spot || openSheet)({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n] || 'medium', mark: spot ? 'c.open|' + D.id : '', onClose: () => { if (me === handle) { handle = null; name = null; } } });
    const me = handle; handle.el.dataset.app = 'chores'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c);
    if (n === 'all') setTimeout(() => { const q = handle && handle.el.querySelector('#all-q'); if (q) q.focus({ preventScroll: true }); }, 60);
  }
  function redrawSheet() {
    if (!handle || !handle.el.isConnected || !name) return;
    const view = PAGE_VIEWS.includes(name) ? app.views[name] : handle.inline ? choreWide : SHEETS[name], c = view(m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement), keepId = inSheet && document.activeElement.id, pos = keepId && document.activeElement.selectionStart;
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; let f = handle.el.querySelector('.sheet-foot'); if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
    if (inSheet) { let el = keepId ? handle.el.querySelector('#' + keepId) : fa ? [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa) : null; if (el && !el.disabled) try { el.focus({ preventScroll: true }); if (pos != null && el.setSelectionRange) el.setSelectionRange(pos, pos); } catch { /* gone */ } }
  }
  const closeSheet = () => { if (!handle || handle.isPage) return; const h = handle; handle = null; name = null; h.close(true); };
  const closePage = () => { if (!handle || !handle.isPage) return; const h = handle; handle = null; name = null; h.close(); };
  const closeAny = () => { closeSheet(); closePage(); };

  // ---------- menus (the mockup's .ov-menu) ----------
  function closeMenu() { if (!menu) return; menu.scrim.remove(); menu.el.remove(); const o = menu.opener; menu = null; if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch { /* fine */ } }
  const MENUS = {
    later: (id) => { const r = m.rowOf(id); return `<p class="mh">Move ${esc(r ? r.name : '')}</p>${LATER_OPTS.map(([n, l]) => `<button type="button" role="menuitem" data-act="c.later|${id}~${n}">${l}<span class="mv">${esc(weekdayShort(addDays(m.b.today, n)))}</span></button>`).join('')}<hr><button type="button" role="menuitem" data-act="c.pick|${id}">Pick a date…${ic('calendar-days')}</button>`; },
    // Settings v2: "Chores settings" first; rooms, reminders, automations, pause and merge are rows there
    more: () => `<p class="mh">Chores</p><button type="button" role="menuitem" data-act="c.settings">Chores settings${ic('settings')}</button><hr><button type="button" role="menuitem" data-act="c.all.open">All chores${ic('search')}</button><button type="button" role="menuitem" data-act="c.lists.open">Done today and moved${ic('history')}</button><button type="button" role="menuitem" data-act="c.add.open">Add a chore${ic('plus')}</button><button type="button" role="menuitem" data-act="c.page|history">History and performance${ic('chart-column')}</button><hr>` +
      `<button type="button" role="menuitem" data-act="c.fair.open">Fair share${ic('chart-column')}</button><button type="button" role="menuitem" data-act="c.ins.open">Insights${ic('sparkles')}</button><button type="button" role="menuitem" data-act="c.hold.open">Pause chores${ic('clock')}</button>${m.schedule ? `<button type="button" role="menuitem" data-act="c.merge.open">Merge old lists${ic('copy-plus')}</button>` : ''}<hr><button type="button" role="menuitem" data-act="c.page|hub">More chores tools${ic('layout-grid')}</button><button type="button" role="menuitem" data-act="open|chores">Open Chores${ic('external-link')}</button>`,
  };
  const weekdayShort = (key) => { const n = Math.round((Date.parse(key) - Date.parse(m.b.today)) / 86400000); return n < 7 ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(key + 'T12:00:00Z').getUTCDay()] : dayName(key, m.b.today).replace(/^\w+ /, (x) => x); };
  function openMenu(k, arg, anchor) {
    closeMenu(); const scrim = document.createElement('div'); scrim.style.cssText = 'position:fixed;inset:0;z-index:42;background:transparent'; scrim.addEventListener('click', closeMenu);
    const el = document.createElement('div'); el.className = 'cm-menu'; el.setAttribute('role', 'menu'); el.dataset.app = 'chores'; el.innerHTML = MENUS[k](arg);
    document.body.append(scrim, el); menu = { el, scrim, opener: anchor };
    const r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight; let top = r.bottom + 4; if (top + h > innerHeight - 12) top = Math.max(12, r.top - h - 6);
    el.style.top = top + 'px'; el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; const f = el.querySelector('button'); if (f) f.focus({ preventScroll: true });
  }

  // ---------- actions ----------
  const rem = async (key, v) => { const p = D.rem, [a, b] = key.split('.'), val = /^(on|dayBefore)$/.test(b) ? v === '1' : /minutes|max/.test(b) ? +v : v; const next = { [a]: { ...p[a], [b]: val } }; await eng.reminders.set({ ...next }); D.rem = await eng.reminders.prefs(); D.remPlan = await eng.reminders.plan(); redrawSheet(); };
  const act = {
    open: (id) => show('chore', id),
    // the laptop page's All chores: pick several, then delete them with one Undo
    ck: async (v) => { const lp = laptop(); if (!lp) return; if (v !== '*del') return lp.pick(v); const ids = lp.picked(); for (const id of ids) await eng.remove(id); lp.pick('*none'); await m.load(); await refresh(); say({ msg: ids.length + (ids.length === 1 ? ' chore deleted' : ' chores deleted'), undo: async () => { for (const id of ids) await eng.restore(id); await m.load(); } }); },
    mark: (id) => { const took = D.watch && D.watch.id === id ? Math.max(1, Math.round((Date.now() - D.watch.from) / 60000)) : D.took || undefined; stopWatch(); return run(m.done(id, { when: D.when, note: (D.note || '').trim() || undefined, ...(took ? { took } : {}) }), { close: true }); },
    // parent approval of a helper's tick (widget-views-core.js okCard): yes marks it done by the helper (Undo takes it off); no sets it aside
    hok: async (id) => { const t = (m.waiting || []).find((x) => x.id === id); if (!t) return; const r = await eng.helper.approve(t);
      if (r.error) return say({ msg: r.message || 'That did not work. Try again.', noUndo: true }); m.waiting = m.waiting.filter((x) => x.id !== id); await m.load(); await refresh();
      say({ msg: t.chore + ' done by ' + t.label, undo: r.entry ? async () => { await eng.undo(r.entry.id); await m.load(); } : undefined, noUndo: !r.entry }); },
    hno: async (id) => { const t = (m.waiting || []).find((x) => x.id === id); if (!t) return; const r = await eng.helper.notDone(t);
      if (r.error) return say({ msg: r.message || 'That did not work. Try again.', noUndo: true }); m.waiting = m.waiting.filter((x) => x.id !== id); await refresh(); say({ msg: t.chore + ': not done, nothing marked', noUndo: true }); },
    took: (n) => { D.took = D.took === +n ? 0 : +n; stopWatch(); redrawSheet(); },
    watch: (v) => { if (v === 'stop') { const t = D.watch ? Math.max(1, Math.round((Date.now() - D.watch.from) / 60000)) : 0; stopWatch(); D.took = t; } else { D.took = 0; D.watch = { id: v, from: Date.now() }; tickWatch(); } redrawSheet(); },
    when: (w) => { D.when = w; redrawSheet(); },
    later: (a) => { const [id, n] = a.split('~'); closeMenu(); return run(m.later(id, { days: +n }), { close: true }); },
    date: (id) => run(m.laterDate(id, D.date), { close: true }),
    back: (id) => run(m.back(id), { close: false }),
    issue: (a) => { const [id, k] = a.split('~'), [reason, to] = k.split(':'); return run(m.issue(id, reason, to), { close: true }); },
    take: (id) => run(m.take(id), { close: true }),
    'chat.add': async (id) => { const r = await eng.notes.add(id, D.chatText); if (r.error) return; D.chatText = ''; D.chat = await eng.notes.list(id); redrawSheet(); say({ msg: 'Note added', undo: async () => { await eng.notes.remove(id, r.note.id); if (D.id === id) D.chat = await eng.notes.list(id); redrawSheet(); } }); },
    'chat.del': async (a) => { const [id, n] = a.split('~'), r = await eng.notes.remove(id, n); if (r.error) return; D.chat = await eng.notes.list(id); redrawSheet(); say({ msg: 'Note deleted', undo: async () => { await eng.notes.restore(id, r.note); if (D.id === id) D.chat = await eng.notes.list(id); redrawSheet(); } }); },
    step: (a) => { const [id, i] = a.split('~'); m.toggleStep(id, +i); redrawSheet(); },
    sup: (id) => run(m.sup(id)),
    'lists.open': () => { closeMenu(); return show('lists'); }, 'all.open': () => { closeMenu(); return show('all'); },
    pick: (id) => { closeMenu(); return show('chore', id).then(() => { const l = handle && handle.el.querySelector('#sec-later'), b = handle && handle.body; if (l && b) { b.scrollTop += l.getBoundingClientRect().top - b.getBoundingClientRect().top - 8; const d = handle.el.querySelector('#c-date'); if (d) d.focus({ preventScroll: true }); } }); },
    menu: (a, el) => { const [k, arg] = a.split('~'); openMenu(k, arg, el); },
    'menu.close': () => closeMenu(),
    // add a chore
    'add.open': () => { closeMenu(); return show('add'); }, 'add.freq': (v) => { D.form.freq = v; redrawSheet(); },
    'add.day': (v) => { const d = D.form.days, n = +v; D.form.days = d.includes(n) ? d.filter((x) => x !== n) : [...d, n]; redrawSheet(); },
    'add.season': (v) => { D.form.season = v; redrawSheet(); }, 'add.weather': (v) => { D.form.weather = v; redrawSheet(); }, 'add.proof': (v) => { D.form.proof = v === '1'; redrawSheet(); }, 'add.need': (v) => { D.form.need = v === '1'; redrawSheet(); },
    'add.who': (v) => { const w = D.form.who; D.form.who = w.includes(v) ? w.filter((x) => x !== v) : [...w, v]; redrawSheet(); },
    'edit.open': (id) => show('edit', id),
    del: async (id) => { const c = await eng.chore(id); await eng.remove(id); closeSheet(); await m.load(); await refresh(); say({ msg: c.name + ' deleted', undo: async () => { await eng.restore(id); await m.load(); } }); },
    'add.save': async () => { const f = D.form;
      if (D.edit) { const id = D.edit, old = await eng.chore(id), r0 = await eng.edit(id, { name: f.name.trim(), room: f.room.trim() || undefined, category: f.room.trim() || old.category, freqType: f.freq, freqDays: f.freq === 'everyNDays' ? +f.n : old.freqDays, days: f.days, assignedTo: f.who, estimatedMinutes: Math.max(1, +f.min || 10), season: seasonOf(f), weather: f.weather || null, proof: f.proof ? true : null, ...detailsOf(f) });
        if (r0.error) { D.err = r0.message || 'Check the form'; redrawSheet(); return; } closeSheet(); await m.load(); await refresh(); say({ msg: f.name.trim() + ' saved', undo: async () => { await eng.edit(id, { name: old.name, room: old.room, category: old.category, freqType: old.freqType, freqDays: old.freqDays, days: old.days, assignedTo: old.assignedTo, estimatedMinutes: old.estimatedMinutes, season: old.season || null, weather: old.weather || null, proof: old.proof || null, dueBy: old.dueBy || null, startDate: old.startDate || null, dueTime: old.dueTime || null, steps: old.steps, instructions: old.instructions, suppliesList: old.suppliesList, supplies: old.supplies, notes: old.notes || null }); await m.load(); } }); return; }
      const r = await eng.add({ name: f.name.trim(), room: f.room.trim() || undefined, category: f.room.trim() || undefined, freqType: f.freq, n: f.n, freqDays: f.freq === 'everyNDays' ? +f.n : undefined, days: f.days, assigned: f.who, estimatedMinutes: Math.max(1, +f.min || 10), effort: 2, ...newDetails(f), ...(seasonOf(f) ? { season: seasonOf(f) } : {}), ...(f.weather ? { weather: f.weather } : {}), ...(f.proof ? { proof: true } : {}) });
      if (r.error) { D.err = r.message || 'Check the form'; D.keepForm = true; redrawSheet(); return; } closeSheet(); await m.load(); await refresh(); say({ msg: f.name.trim() + ' added', undo: async () => { await eng.remove(r.id); await m.load(); } }); },
    // room setup
    'setup.open': () => { closeMenu(); return show('setup'); },
    rm: async (id) => { const s = D.setup; s.rooms.has(id) ? s.rooms.delete(id) : s.rooms.add(id); await repreview(); redrawSheet(); },
    fl: async (id) => { const s = D.setup; s.flags.has(id) ? s.flags.delete(id) : s.flags.add(id); if (!s.flags.has('kids')) s.rooms.delete('kids'); if (!s.flags.has('balcony')) s.rooms.delete('balcony'); await repreview(); redrawSheet(); },
    lv: async (v) => { D.setup.level = v; await repreview(); redrawSheet(); },
    'setup.save': async () => { const s = D.setup, r = await eng.setup.apply({ rooms: [...s.rooms], flags: [...s.flags], level: s.level }); closeSheet(); await m.load(); await refresh(); say({ msg: r.created + (r.created === 1 ? ' chore added' : ' chores added'), undo: async () => { await eng.setup.undo(r.ids); await m.load(); } }); },
    // fair share and rotation
    'fair.open': () => { closeMenu(); return show('fair'); },
    'fair.hide': async (v) => { await eng.fair.hide(v === '1'); await m.load(); D.rot = await eng.rotation.get(); redrawSheet(); },
    'rot.propose': async () => { const r = await eng.rotation.propose(); if (r.error) return; D.rot = r.rotation; redrawSheet(); say({ msg: 'Suggested. It starts when everyone agrees.', noUndo: true }); },
    'rot.accept': async () => { const r = await eng.rotation.accept(); D.rot = await eng.rotation.get(); await m.load(); redrawSheet(); say({ msg: r.started ? 'Fair rotation is on' : 'You agreed. Waiting for the others.', noUndo: true }); },
    'rot.decline': async () => { await eng.rotation.decline(); D.rot = await eng.rotation.get(); redrawSheet(); say({ msg: 'No rotation change', noUndo: true }); },
    'rot.back': async () => { await eng.rotation.backToTurns(); D.rot = await eng.rotation.get(); await m.load(); redrawSheet(); say({ msg: 'Back to taking turns', undo: async () => { await eng.rotation.propose(); } }); },
    // reminders
    'rem.open': () => { closeMenu(); return show('reminders'); }, rem: (a, el) => { const [key, v] = a.split('~'); return rem(key, v !== undefined ? v : el.value); },
    // automations
    'am.open': () => { closeMenu(); return show('automations'); },
    am: async (a) => { const [id, mode] = a.split('~'), r = await eng.automations.setMode(id, mode); D.auto = await autoData(); redrawSheet(); if (r.error) say({ msg: r.error === 'agreement' ? 'Set by Fair share' : 'Not available yet', noUndo: true }); },
    'am.ok': async (id) => { const r = await eng.automations.accept(id); D.auto = await autoData(); await m.load(); await refresh(); if (r.run) say({ msg: r.run.text, undo: async () => { await eng.automations.undo(r.run.id); await m.load(); } }); },
    'am.no': async (id) => { await eng.automations.dismiss(id); D.auto = await autoData(); redrawSheet(); },
    'am.undo': async (id) => { await eng.automations.undo(id); D.auto = await autoData(); await m.load(); await refresh(); say({ msg: 'Undone', noUndo: true }); },
    // insights
    settings: () => { closeMenu(); closeSheet(); location.hash = '#settings?p=' + encodeURIComponent('app:chores'); },     // the "…" first row (Settings v2)
    'ins.open': () => { closeMenu(); return show('insights'); }, why: (id) => { D.open.has(id) ? D.open.delete(id) : D.open.add(id); redrawSheet(); },
    'ins.do': (id) => { if (/openFair/.test(id)) return show('fair'); return show('all'); },
    // pause
    'hold.open': () => { closeMenu(); return show('hold'); },
    'hold.save': async () => { const r = await eng.hold.set(D.f, D.t); if (r.error) { D.err = r.error; redrawSheet(); return; } closeSheet(); await m.load(); await refresh(); say({ msg: 'Chores paused', undo: async () => { await eng.hold.clear(); await m.load(); } }); },
    'hold.clear': async () => { const prev = D.hold; await eng.hold.clear(); closeSheet(); await m.load(); await refresh(); say({ msg: 'Chores are back', undo: async () => { if (prev) await eng.hold.set(prev.from, prev.to); await m.load(); } }); },
    // merge the old lists
    'merge.open': () => { closeMenu(); return show('merge'); },
    'merge.go': async () => { const r = await eng.merge.apply(D.sc); closeSheet(); await m.load(); await refresh(); say({ msg: 'Lists merged', undo: async () => { await eng.merge.undo(r.token); await m.load(); } }); },
    'merge.undo': async () => { await eng.merge.undo(D.undo); closeSheet(); await m.load(); await refresh(); say({ msg: 'Merge undone', noUndo: true }); },
  };
  // the app screens add their own controls (history, people, backup, points ...): loaded with the first screen
  let app = null;
  const origLoad = loadApp; loadApp = async () => (app = app || (await origLoad()));
  void b0;
  const act2 = {
    'page.close': () => { if (router) router.back(); else closePage(); },   // back in history (or to Chores' home): route() then closes the page
    'hub.open': () => { closeMenu(); return show('hub'); },
    page: (v) => { closeMenu(); return show(v.split('~')[0], v.split('~')[1]); },
  };
  const ctx = { m, eng, run, say, refresh, show, redraw: () => redrawSheet(), closeSheet: closeAny, closeMenu, reprep: async (n, arg) => { await loadApp(); D = await app.prep(n, arg, D); redrawSheet(); }, get D() { return D; }, set D(v) { D = v; }, router };
  let appActs = null, inputsMap = null;
  const dispatch = async (k, v, t) => { const f = k in act2 ? act2[k] : act[k]; if (f) return f(v, t); await loadApp(); appActs = appActs || app.acts(ctx); return appActs[k] ? appActs[k](v, t) : null; };

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu) { e.stopPropagation(); closeMenu(); } }, true);
  // typed fields: inputs update the sheet's draft; the search boxes redraw only their list
  document.addEventListener('input', (e) => { const t = e.target, k = t.dataset && t.dataset.in; if (!k) return;
    if (k === 'c.note') D.note = t.value; else if (k === 'c.chat') D.chatText = t.value; else if (k === 'c.datev') D.date = t.value;
    else if (k === 'all.q') { m.ui.q = t.value; const r = document.getElementById('all-res'); if (r) r.innerHTML = allListHTML(m, t.value, m.ui.filt); }
    else if (k === 'tall.q') { m.ui.q = t.value; const r = document.getElementById('tall-res'); if (r) r.innerHTML = allListHTML(m, t.value, m.ui.filt); }
    else if (k.startsWith('add.') && D.form) { const f = k.slice(4); D.form[f] = t.value; }
    else if (k === 'hold.f') D.f = t.value; else if (k === 'hold.t') D.t = t.value;
    else if (app) { inputsMap = inputsMap || app.inputs(ctx); if (inputsMap[k]) inputsMap[k](t.value, t); } });
  // the Move button commits a date (a date typed by keyboard fires change before it is complete)
  document.addEventListener('change', (e) => { const t = e.target, c = t.dataset && t.dataset.chg; if (!c || !c.startsWith('c.')) return; const a = c.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (k === 'date') { D.date = t.value; return; } if (k === 'rem') return rem(v, t.value); dispatch(k, t.value, t).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); }); });
  document.addEventListener('keydown', (e) => { const t = e.target; if (e.key === 'Enter' && t.dataset && t.dataset.in === 'c.note') { e.preventDefault(); const b = handle && handle.el.querySelector('[data-act^="c.mark|"]'); if (b) b.click(); } });
  document.addEventListener('keydown', (e) => { const t = e.target; if (e.key === 'Enter' && t.dataset && t.dataset.in === 'c.chat') { e.preventDefault(); const b = handle && handle.el.querySelector('[data-act^="c.chat.add|"]'); if (b) b.click(); } });
  // the shell router calls this for every route: #chores-history and the other app pages open as pages; any other route closes an open page
  async function route(r) {
    const v = viewOf(r && r.name); routing = true;
    try { if (v) { if (handle && handle.isPage && name === v) return; await show(v, r.params && r.params.id); } else if (handle && handle.isPage) { leaving = true; closePage(); leaving = false; } } finally { routing = false; }
  }
  return { dispatch, current: () => handle, act: { ...act, ...act2 }, show, route, redrawSheet, closeSheet: closeAny, closeMenu, outside: (t, k) => { if (menu && !t.closest('.cm-menu') && k !== 'menu') closeMenu(); }, openMenu, get D() { return D; } };
}