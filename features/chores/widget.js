// The Chores widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall from the model,
// opens the sheets (core/ui/sheet) and menus, and routes every control (data-act="c.<name>|<arg>"). Controls are the mockup's, one for one,
// plus the sheets for the room setup, fair share, reminders, automations, insights, pause and merge.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { confirmDialog } from '../../core/ui/dialog.js';
import { placeToast } from '../toast-place.js';
import { addDays } from '../../engines/time/civil.js';
import { library } from '../../engines/chores/index.js';
import { widgetBody, headTools, headMeta, allListHTML } from './widget-views.js';
import * as A from './sheets.js';
import * as B from './sheets2.js';
import { fit } from './fit.js';
import { ic, esc } from './html.js';
import { LATER_OPTS, dayName } from './model.js';

const SHEETS = { chore: A.chore, lists: A.lists, all: A.all, add: A.add, setup: B.setup, fair: B.fair, reminders: B.reminders, automations: B.automations, insights: B.insights, hold: B.hold, merge: B.merge };
const DETENT = { chore: 'medium', lists: 'medium', all: 'large', add: 'large', setup: 'large', fair: 'large', reminders: 'large', automations: 'large', insights: 'large', hold: 'medium', merge: 'large' };

// deps: {model, registry, today, look?, kv?}
export function installChores({ model: m, registry, today, look = () => document.documentElement.dataset.look || 'precision' }) {
  let handle = null, name = null, D = {}, loading = null, menu = null;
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
    decorate(); fit(); redrawSheet();
  }
  window.addEventListener('resize', () => fit());

  // ---------- toast with Undo ----------
  const say = (r) => { if (!r || !r.msg) return;
    const show = () => { toast({ message: r.msg, action: r.undo && !r.noUndo ? { label: 'Undo', run: async () => { await r.undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait(); };
  async function run(p, { close = false } = {}) {
    const r = await p;
    if (r && r.confirm === 'duplicate') { const ok = await confirmDialog({ title: 'Log it again?', body: 'This chore is already logged for that day.', confirm: 'Log it again' }); if (ok) return run(m.done(r.id, { ...r.o, confirmDuplicate: true }), { close }); return; }
    if (close && !(r && r.keep)) closeSheet();
    await refresh(); say(r); return r;
  }

  // ---------- sheets ----------
  async function prep(n, arg) {
    const b = m.b;
    if (n === 'chore') { const keep = D.id === arg && name === 'chore'; D = { ...(keep ? D : { note: '', when: 'now', date: '' }), id: arg, min: addDays(b.today, 1), in3: addDays(b.today, 3), learned: null };
      const L = await eng.day.learn(arg).catch(() => null); D.learned = L ? L.minutes : null; }
    if (n === 'all') m.ui.q = '';
    if (n === 'edit') { const c = await eng.chore(arg); n = 'add'; name = 'add'; D = { edit: arg, form: { name: c.name, room: c.room || c.category || '', freq: c.freqType, n: String(c.freqDays || 7), days: (c.days || []).slice(), who: (c.assignedTo || []).slice(), min: String(c.estimatedMinutes || 10) }, rooms: [...new Set([...library.ROOMS.map((r) => r.label), ...b.all.map((r) => r.room).filter(Boolean)])], err: '' }; return; }
    if (n === 'add') D = { form: D.form && D.keepForm ? D.form : { name: '', room: '', freq: 'everyNDays', n: '7', days: [], who: [m.me()], min: '10' }, rooms: [...new Set([...library.ROOMS.map((r) => r.label), ...b.all.map((r) => r.room).filter(Boolean)])], err: '' };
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
    await prep(n, arg); if (n === 'edit') n = 'add'; name = n; const c = SHEETS[n](m, D);
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; handle.el.setAttribute('aria-label', c.label || ''); return;
    }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n] || 'medium', onClose: () => { if (me === handle) { handle = null; name = null; } } });
    const me = handle; handle.el.dataset.app = 'chores'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c);
    if (n === 'all') setTimeout(() => { const q = handle && handle.el.querySelector('#all-q'); if (q) q.focus({ preventScroll: true }); }, 60);
  }
  function redrawSheet() {
    if (!handle || !handle.el.isConnected || !name) return;
    const c = SHEETS[name](m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement), keepId = inSheet && document.activeElement.id, pos = keepId && document.activeElement.selectionStart;
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; const f = handle.el.querySelector('.sheet-foot'); if (f && c.f) f.innerHTML = c.f;
    if (inSheet) { let el = keepId ? handle.el.querySelector('#' + keepId) : fa ? [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa) : null; if (el && !el.disabled) try { el.focus({ preventScroll: true }); if (pos != null && el.setSelectionRange) el.setSelectionRange(pos, pos); } catch { /* gone */ } }
  }
  const closeSheet = () => { if (!handle) return; const h = handle; handle = null; name = null; h.close(true); };

  // ---------- menus (the mockup's .ov-menu) ----------
  function closeMenu() { if (!menu) return; menu.scrim.remove(); menu.el.remove(); const o = menu.opener; menu = null; if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch { /* fine */ } }
  const MENUS = {
    later: (id) => { const r = m.rowOf(id); return `<p class="mh">Move ${esc(r ? r.name : '')}</p>${LATER_OPTS.map(([n, l]) => `<button type="button" role="menuitem" data-act="c.later|${id}~${n}">${l}<span class="mv">${esc(weekdayShort(addDays(m.b.today, n)))}</span></button>`).join('')}<hr><button type="button" role="menuitem" data-act="c.pick|${id}">Pick a date…${ic('calendar-days')}</button>`; },
    more: () => `<p class="mh">Chores</p><button type="button" role="menuitem" data-act="c.all.open">All chores${ic('search')}</button><button type="button" role="menuitem" data-act="c.lists.open">Done today and moved${ic('history')}</button><button type="button" role="menuitem" data-act="c.add.open">Add a chore${ic('plus')}</button><hr>` +
      `<button type="button" role="menuitem" data-act="c.setup.open">Set up your rooms${ic('house')}</button><button type="button" role="menuitem" data-act="c.fair.open">Fair share${ic('chart-column')}</button><button type="button" role="menuitem" data-act="c.rem.open">Reminders${ic('bell')}</button><button type="button" role="menuitem" data-act="c.am.open">Automations${ic('zap')}</button><button type="button" role="menuitem" data-act="c.ins.open">Insights${ic('sparkles')}</button><button type="button" role="menuitem" data-act="c.hold.open">Pause chores${ic('clock')}</button>${m.schedule ? `<button type="button" role="menuitem" data-act="c.merge.open">Merge old lists${ic('copy-plus')}</button>` : ''}<hr><button type="button" role="menuitem" data-act="open|chores">Open Chores${ic('external-link')}</button>`,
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
    done: (id) => run(m.tick(id), { close: false }),
    open: (id) => show('chore', id),
    mark: (id) => run(m.done(id, { when: D.when, note: (D.note || '').trim() || undefined }), { close: true }),
    when: (w) => { D.when = w; redrawSheet(); },
    later: (a) => { const [id, n] = a.split('~'); closeMenu(); return run(m.later(id, { days: +n }), { close: true }); },
    date: (id) => run(m.laterDate(id, D.date), { close: true }),
    back: (id) => run(m.back(id), { close: false }),
    issue: (a) => { const [id, k] = a.split('~'), [reason, to] = k.split(':'); return run(m.issue(id, reason, to), { close: true }); },
    take: (id) => run(m.take(id), { close: true }),
    step: (a) => { const [id, i] = a.split('~'); m.toggleStep(id, +i); redrawSheet(); },
    sup: (id) => run(m.sup(id)),
    fit: async (v) => { await m.setFit(v); await refresh(); },
    tab: async (t) => { m.ui.tab = t; await refresh(); },
    filt: async (f) => { m.ui.filt = f; await refresh(); },
    'lists.open': () => { closeMenu(); return show('lists'); }, 'all.open': () => { closeMenu(); return show('all'); },
    pick: (id) => { closeMenu(); return show('chore', id).then(() => { const l = handle && handle.el.querySelector('#sec-later'), b = handle && handle.body; if (l && b) { b.scrollTop += l.getBoundingClientRect().top - b.getBoundingClientRect().top - 8; const d = handle.el.querySelector('#c-date'); if (d) d.focus({ preventScroll: true }); } }); },
    menu: (a, el) => { const [k, arg] = a.split('~'); openMenu(k, arg, el); },
    'menu.close': () => closeMenu(),
    // add a chore
    'add.open': () => { closeMenu(); return show('add'); }, 'add.freq': (v) => { D.form.freq = v; redrawSheet(); },
    'add.day': (v) => { const d = D.form.days, n = +v; D.form.days = d.includes(n) ? d.filter((x) => x !== n) : [...d, n]; redrawSheet(); },
    'add.who': (v) => { const w = D.form.who; D.form.who = w.includes(v) ? w.filter((x) => x !== v) : [...w, v]; redrawSheet(); },
    'edit.open': (id) => show('edit', id),
    del: async (id) => { const c = await eng.chore(id); await eng.remove(id); closeSheet(); await m.load(); await refresh(); say({ msg: c.name + ' deleted', undo: async () => { await eng.restore(id); await m.load(); } }); },
    'add.save': async () => { const f = D.form;
      if (D.edit) { const id = D.edit, old = await eng.chore(id), r0 = await eng.edit(id, { name: f.name.trim(), room: f.room.trim() || undefined, category: f.room.trim() || old.category, freqType: f.freq, freqDays: f.freq === 'everyNDays' ? +f.n : old.freqDays, days: f.days, assignedTo: f.who, estimatedMinutes: Math.max(1, +f.min || 10) });
        if (r0.error) { D.err = r0.message || 'Check the form'; redrawSheet(); return; } closeSheet(); await m.load(); await refresh(); say({ msg: f.name.trim() + ' saved', undo: async () => { await eng.edit(id, { name: old.name, room: old.room, category: old.category, freqType: old.freqType, freqDays: old.freqDays, days: old.days, assignedTo: old.assignedTo, estimatedMinutes: old.estimatedMinutes }); await m.load(); } }); return; }
      const r = await eng.add({ name: f.name.trim(), room: f.room.trim() || undefined, category: f.room.trim() || undefined, freqType: f.freq, n: f.n, freqDays: f.freq === 'everyNDays' ? +f.n : undefined, days: f.days, assigned: f.who, estimatedMinutes: Math.max(1, +f.min || 10), effort: 2, instructions: '', steps: [] });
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
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="c."]'); if (!t) return;
    const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (t.tagName === 'A') e.preventDefault(); const f = act[k]; if (!f) return; e.stopPropagation();
    if (menu && !t.closest('.cm-menu') && k !== 'menu') closeMenu();
    Promise.resolve(f(v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); });
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu) { e.stopPropagation(); closeMenu(); } }, true);
  // typed fields: inputs update the sheet's draft; the search boxes redraw only their list
  document.addEventListener('input', (e) => { const t = e.target, k = t.dataset && t.dataset.in; if (!k) return;
    if (k === 'c.note') D.note = t.value; else if (k === 'c.datev') D.date = t.value;
    else if (k === 'all.q') { m.ui.q = t.value; const r = document.getElementById('all-res'); if (r) r.innerHTML = allListHTML(m, t.value, m.ui.filt); }
    else if (k === 'tall.q') { m.ui.q = t.value; const r = document.getElementById('tall-res'); if (r) r.innerHTML = allListHTML(m, t.value, m.ui.filt); }
    else if (k.startsWith('add.') && D.form) { const f = k.slice(4); D.form[f] = t.value; }
    else if (k === 'hold.f') D.f = t.value; else if (k === 'hold.t') D.t = t.value; });
  // the Move button commits a date (a date typed by keyboard fires change before it is complete)
  document.addEventListener('change', (e) => { const t = e.target, c = t.dataset && t.dataset.chg; if (!c || !c.startsWith('c.')) return; const a = c.slice(2), i = a.indexOf('|'), k = a.slice(0, i), v = a.slice(i + 1); if (k === 'date') { D.date = t.value; return; } if (k === 'rem') return rem(v, t.value); });
  document.addEventListener('keydown', (e) => { const t = e.target; if (e.key === 'Enter' && t.dataset && t.dataset.in === 'c.note') { e.preventDefault(); const b = handle && handle.el.querySelector('[data-act^="c.mark|"]'); if (b) b.click(); } });
  return { refresh, show, open: show, acts: Object.keys(act), openMenu };
}
