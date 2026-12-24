// The actions of the widget: moving around, opening, adding and editing (the sheet's draft), moving, cancelling, deleting. Names are the mockup's with the prefix "cal.".
// An engine write returns {msg, undo}; ctx.run shows it with Undo. Words come from engines/calendar/strings.js.
import { addDays } from '../../engines/time/civil.js';
import { monday, dow, col, shiftMonth, hm, dn, dayFrom } from '../../engines/calendar/dates.js';
import { t } from '../../engines/calendar/strings.js';
import { esc } from './html.js';
import * as R from '../../engines/calendar/repeat.js';
import * as Z from '../../engines/calendar/zones.js';
import * as Vw from '../../engines/calendar/views.js';
import { newDraft, draftOf } from './sheets.js';
import * as M from '../../engines/calendar/model.js';
import { nextAlerts, alertFields } from '../../engines/calendar/reminders.js';

export const parseClock = (v) => { v = String(v || '').trim().toLowerCase(); const m = v.match(/^(\d{1,2})(?:[:.h ]?(\d{2}))?\s*(am|pm)?$/); if (!m) return null; let h = +m[1]; const mi = +(m[2] || 0); if (m[3] === 'pm' && h < 12) h += 12; if (m[3] === 'am' && h === 12) h = 0; return h > 23 || mi > 59 ? null : h * 60 + mi; };
// Print (rating gap 13): a copy of the calendar page alone goes on the paper (laptop.css hides everything else while printing), then it is removed
export function printPage(doc = typeof document !== 'undefined' ? document : null) {
  const src = doc && doc.querySelector('.door-screen.cl'); if (!src || !doc.defaultView || !doc.defaultView.print) return false;
  const box = doc.createElement('div'); box.className = 'cal-print'; box.setAttribute('aria-hidden', 'true'); box.append(src.cloneNode(true)); doc.body.append(box);
  const done = () => { box.remove(); doc.defaultView.removeEventListener('afterprint', done); }; doc.defaultView.addEventListener('afterprint', done);
  setTimeout(() => { doc.defaultView.print(); setTimeout(done, 1000); }, 50); return true;
}
export function makeActs(ctx) {
  const { engine, UI, say, run, refresh } = ctx, V = () => ctx.V(), E = engine;
  const setDay = (d) => { UI.sel = d; UI.wk = monday(d); UI.mo = d.slice(0, 7); }, stay = () => ({ noSheet: true });
  const itemFor = (ref, src) => V().all.find((i) => i.ref === ref && (!src || i.src === src)) || V().all.find((i) => i.ref === ref);
  const st = () => ctx.sheet(), nav = { nav: true };
  const repeatOf = (d) => { const r = d.rep === 'custom' ? d.rule : R.ruleOf(d.rep); if (!r) return r; const x = { ...r }; delete x.until; const u = d.until && dayFrom(d.until, d.date); if (u) x.until = u; return x; };
  // who the event belongs to: sent for a new one, and for an old one only when it was changed
  const ownerOf = (d) => (!d.id || d.shared !== d.was.shared || d.whose !== d.was.whose ? { shared: d.shared, whose: d.whose } : {});
  const draftCall = (d, V_) => ({ title: d.title.trim(), date: d.date, endDate: d.endDate || undefined, startTime: d.allDay ? null : hm(parseClock(d.start)), minutes: d.minutes, allDay: d.allDay, place: d.place.trim(), repeat: repeatOf(d), ...ownerOf(d), ...(!d.id || (d.color || '') !== d.was.color ? { color: d.color || null } : {}), ...alertFields(d.alerts, !!d.id), kind: d.kind, tz: d.tz || undefined, note: d.note, notes: d.notes, countdown: d.countdown, rotation: d.rotation || null, ...(d.circleId ? { milestone: { circleId: d.circleId }, countdown: true } : d.id ? { milestone: null } : {}) });
  const clash = async () => { const S = st(); if (!S || S.type !== 'edit') return; const d = S.draft; if (d.type !== 'event' || d.allDay || parseClock(d.start) == null) { S.clash = null; } else S.clash = await E.clashes({ id: d.id, date: d.date, startTime: hm(parseClock(d.start)), minutes: d.minutes, allDay: false }); const box = ctx.sheetEl() && ctx.sheetEl().querySelector('#f-clash'); if (box) { const { clashBox } = await import('./sheets.js'); box.innerHTML = clashBox(S); } };
  const A = {
    'cal.day': async (v) => { setDay(v); await refresh(nav); }, 'cal.today': async () => { setDay(V().today); await refresh(nav); }, 'cal.jump': async (v) => { setDay(v); ctx.closeSheet(); await refresh(nav); },
    'cal.wk': async (n) => { UI.wk = addDays(monday(UI.wk || V().wk), 7 * +n); UI.sel = addDays(UI.wk, col(UI.sel)); UI.mo = UI.sel.slice(0, 7); await refresh(nav); },
    'cal.mo': async (n) => { UI.mo = shiftMonth(UI.mo, +n); const f = UI.mo === V().today.slice(0, 7) ? V().today : UI.mo + '-01'; setDay(f); await refresh(nav); },
    'cal.bmo': async (n) => { const S = st(); S.mo = shiftMonth(S.mo || UI.mo, +n); await ctx.redraw(); }, 'cal.mday': async (v) => { setDay(v); await refresh(nav); },
    'cal.who': async (v) => { await run(E.setFilter({ who: v }), { silent: true }); }, 'cal.view': async (v) => { const [size, view] = v.split('|'); UI.view[size] = view; await refresh({ sheet: false, nav: true }); },
    'cal.chip': async (id) => { const c = E.chips().find((x) => x.id === id); if (c) await run(E.toggleCalendar(id, !c.on), { silent: true }); },
    'cal.chip.chg': async (id, el) => { await run(E.toggleCalendar(id, !!el.checked), { silent: true }); },
    'cal.show.chg': async (k, el) => { await run(E.setFilter({ show: { [k]: !!el.checked } }), { silent: true }); },
    'cal.lday': async (v) => { setDay(v); UI.view.L = 'day'; await refresh(nav); },
    'cal.showall': async (v) => { const keys = Vw.SHOWS.map((s) => s[0]).filter((k) => k !== 'dim').concat('sub'); await run(E.setFilter({ show: Object.fromEntries(keys.map((k) => [k, v === '1'])) }), { silent: true }); },
    'cal.yearly.del': async (id) => { await run(E.removeOccasion(id)); },
    'cal.kind.ask': async (id) => { const S = st(); S.confirm = id || null; S.kerr = null; await ctx.redraw(); },
    'cal.kind.del': async (id) => { const S = st(); S.confirm = null; await run(E.removeCategory(id)); },
    'cal.kind.add': async (_, form) => { const S = st(), i = form.querySelector('#kind-in'), name = i ? i.value.trim() : ''; if (!name) { S.kerr = t('Type a name for the kind.'); await ctx.redraw(); return; } S.kerr = null; i.value = ''; i.blur(); await run(E.addCategory(name)); },
    'cal.item': async (id) => { await ctx.show('item', { id }); }, 'cal.sheet': async (v) => { const [name, ...rest] = v.split('|'); const s = {}; if (name === 'invite') s.id = rest[0] || null; if (name === 'cancel') { s.id = rest[0]; s.occ = rest[1]; } if (name === 'steps') s.taskId = rest[0]; await ctx.show(name, s); },
    'cal.sheet.close': async () => ctx.closeSheet(), 'cal.sheet.cancel': async () => ctx.closeSheet(), 'cal.menu': async (v, tg) => { const [type, arg] = v.split('|'); ctx.openMenu(type, arg, tg); }, 'cal.menu.close': async () => ctx.closeMenu(), 'cal.print': async () => { ctx.closeMenu(); printPage(); return stay(); },
    'cal.open': async (app) => { ctx.closeMenu(); ctx.onOpen(app || 'calendar'); }, 'cal.app': async (v) => { const [app, ref] = v.split('|'); ctx.onOpen(app, ref || undefined); }, 'cal.browse': async (v) => { const [tab, from] = v.split('|'); await ctx.show('browse', { tab, from: from || null, mo: UI.mo }); },
    'cal.grid': async () => { ctx.closeMenu(); const v = V().settings.view; await run(E.saveSettings({ view: { ...v, grid: !v.grid } }).then(() => ({ ok: true })), { silent: true }); },
    'cal.agenda': async () => { const S = st(); S.agenda = !S.agenda; await ctx.redraw(); },
    'cal.tab': async (v) => { const S = st(); S.tab = v; S.from = null; await ctx.redraw(); },
    'cal.join': async (id) => { const it = V().byRef(id); if (it && it.link) ctx.openUrl(it.link); }, 'cal.map': async (id) => { const it = V().byRef(id); if (it && it.place) ctx.openUrl(E.mapLink ? E.mapLink(it.place) : 'https://www.openstreetmap.org/search?query=' + encodeURIComponent(it.place)); },
    'cal.add': async (k) => { ctx.closeMenu(); UI.draft = newDraft(V(), k === 'reminder' ? 'reminder' : 'event'); await ctx.show('edit', { draft: UI.draft }); await clash(); },
    'cal.edit': async (v) => { const [ref, src] = v.split('|'), it = src === 'reminder' ? { src, ref, date: (itemFor(ref, src) || {}).date || V().today } : itemFor(ref, src); if (!it) return; const d = draftOf(V(), it); if (!d) return say(t('This one cannot be edited here.'), null, { kind: 'error' }); await ctx.show('edit', { draft: d }); await clash(); },
    'cal.del': async (v) => { const [ref, src] = v.split('|'); ctx.closeSheet(); await run(src === 'reminder' ? E.removeOccasion(ref) : E.remove(ref)); },
    'cal.cancel.one': async (v) => { const [id, d] = v.split('|'); ctx.closeSheet(); await run(E.cancelOne(id, d)); },
    'cal.move': async (v) => { const [id, by, occ] = v.split('|'); await run(E.move(id, { by }, occ ? { occ } : {})); }, 'cal.restore': async (id) => { await run(E.restore(id)); },
    'cal.done': async (id) => { const it = V().byRef(id); if (!it) return; const ports = E.__c.ports; const p = it.src === 'task' ? ports.tasks : ports.chores; say(t('Open it in {app} to mark it done.', { app: it.src === 'task' ? 'To-Do' : 'Chores' }), null); void p; ctx.onOpen(it.src === 'task' ? 'todo' : 'chores', it.ref); },
    'cal.progress': async (v) => { const [id, p] = v.split('|'); await run(E.setProgress(id, p || null)); }, 'cal.ready': async (id) => { const r = E.tripKit(id); if (r) { ctx.closeSheet(); await run(E.automations.run('CAL-03', { ref: id }), { quiet: true }); say(t('Packing list ready in Notes'), null); } },
    // ----- the form -----
    'cal.f.alert': async (v) => { const d = st().draft, rs = V().settings.reminders || {}; d.alerts = nextAlerts(d.alerts, v, rs.defaults === false || d.allDay ? null : M.DEFAULT_ALERT[d.kind || 'event'] ?? M.DEFAULT_ALERT.event); await ctx.redraw(); },
    'cal.f.set': async (v) => { const [k, ...rest] = v.split('|'), val = rest.join('|'), S = st(), d = S.draft; if (k === 'type') { d.type = val; S.err = null; S.preview = null; } else if (k === 'minutes' || k === 'month') d[k] = +val; else if (k === 'color') d.color = val; else { if (k === 'rep') { d.rep = val; d.rule = R.ruleOf(val); } else d[k] = val; } if (k === 'start') S.err = null; await ctx.redraw(); await clash(); },
    'cal.f.in': async (k, el) => { const S = st(); if (!S || !S.draft) return; S.draft[k] = el.value; if (k === 'start') { S.err = null; await clash(); } },
    'cal.f.dur.chg': async (_, el) => { st().draft.minutes = +el.value; await clash(); },
    'cal.f.allday.chg': async (_, el) => { st().draft.allDay = !!el.checked; await ctx.redraw(); }, 'cal.f.shared.chg': async (_, el) => { st().draft.shared = !!el.checked; await ctx.redraw(); }, 'cal.f.countdown.chg': async (_, el) => { st().draft.countdown = !!el.checked; },
    'cal.f.rot': async (v) => { const d = st().draft, [i, L] = v.split('|'); const r = (V().settings.rotations || [])[+i]; d.rotation = v && r ? { id: r.id, pattern: r.pattern, unit: r.unit, anchor: r.anchor, on: L } : null; await ctx.redraw(); },
    'cal.focus': async (id) => { const it = V().byRef(id); if (!it) return; ctx.closeSheet(); if (ctx.deps.bus) try { ctx.deps.bus.emit('focus.requested', { title: it.title, minutes: it.dur || 25, from: 'calendar' }); } catch { /* not in the catalogue yet */ } ctx.onOpen('clock', { focus: { title: it.title, minutes: it.dur || 25 } }); },
    'cal.addcal': async (v) => { const [id, kind] = v.split('|'); if (kind === 'file') { const f = E.eventFile(id); if (f) ctx.saveFile(f.name, f.text, 'text/calendar'); return; } const l = E.addLinks ? E.addLinks(id) : null; const e = E.byId(id); const { addLinks } = await import('../../engines/calendar/ics.js'); const x = addLinks(e); ctx.openUrl(kind === 'google' ? x.google : x.outlook); void l; },
    'cal.f.wk': async (n) => { const d = st().draft; d.wk = addDays(d.wk, 7 * +n); d.date = addDays(d.wk, col(d.date)); await ctx.redraw(); await clash(); }, 'cal.f.day': async (v) => { const d = st().draft; d.date = v; d.wk = monday(v); await ctx.redraw(); await clash(); },
    'cal.f.quick': async (v, el) => { const S = st(), d = S.draft; d.quick = el.value; const p = E.quick(el.value); S.preview = p && !p.empty ? p : null; if (p && !p.empty) { if (p.type === 'reminder') { d.type = 'reminder'; Object.assign(d, { name: p.draft.name || '', title: p.draft.name || '', month: p.draft.month, day: String(p.draft.day), categoryId: p.draft.categoryId || d.categoryId }); } else { const x = p.draft; Object.assign(d, { type: 'event', title: x.title || '', date: x.date || d.date, wk: monday(x.date || d.date), allDay: !!x.allDay, start: x.startTime || x.time ? hm(parseClock(x.startTime || x.time)) : d.start, minutes: x.minutes || d.minutes, place: x.place || x.url || '', rep: x.repeat ? R.choiceOf({ ...x.repeat, until: undefined }) : '', rule: x.repeat || null, until: (x.repeat && x.repeat.until) || '', kind: x.kind || 'event', tz: x.tz || '', alerts: x.alert != null ? x.alert : d.alerts, rotation: x.rotation || null }); if (x.invitees && x.invitees.length) S.invitees = x.invitees; } } fillFields(d); showPreview(S); await clash(); },
    'cal.f.save': async () => { const S = st(); if (!S || !S.draft) return; const d = S.draft; readForm(S);
      if (d.type === 'reminder') { const name = d.name || d.title; if (!String(name).trim()) { S.err = 'name'; await ctx.redraw(); return; } const day = parseInt(d.day, 10); if (!(day >= 1 && day <= 31)) { S.err = 'day'; await ctx.redraw(); return; }
        const body = { name: String(name).trim(), month: d.month, day, circle: d.circle, categoryId: d.categoryId, remind: d.remind, year: d.year || null, scope: d.scope }; ctx.closeSheet(); const r = await run(d.id ? E.updateOccasion(d.id, body) : E.addOccasion(body)); if (r && r.error) { ctx.setSheet && 0; } return; }
      if (!d.title.trim()) { S.err = 'title'; await ctx.redraw(); focusSel('#f-title'); return; } if (!d.allDay && parseClock(d.start) == null) { S.err = 'start'; await ctx.redraw(); focusSel('#f-start'); return; }
      let tz = d.tz; if (tz) { const z = Z.zoneOfWord(tz, Object.fromEntries((V().settings.cities || []).map((c) => [String(c.label).toLowerCase(), c.tz]))) || (Z.isZone(tz) ? tz : null); if (!z) { S.err = 'tz'; await ctx.redraw(); return; } tz = z; }
      if (d.allDay && d.endDate) { const e = dayFrom(d.endDate, d.date); if (!e || e < d.date) { S.err = 'endDate'; await ctx.redraw(); return; } d.endDate = e; }
      if (d.rep && d.until) { const u = dayFrom(d.until, d.date); if (!u || u < d.date) { S.err = u ? 'before' : 'until'; await ctx.redraw(); focusSel('#f-until'); return; } d.until = u; }
      const body = { ...draftCall(d), tz: tz || undefined }; if (!d.id) setDay(d.date); ctx.closeSheet();
      await ctx.painted();      // the closed form is on screen before the write
      const r = await run(d.id ? E.update(d.id, body) : E.add(body)); if (r && r.ok && !d.id && S.invitees) await E.invite(r.id, S.invitees);
    },
  };
  function fillFields(d) { const el = ctx.sheetEl(); if (!el) return; const set = (sel, v) => { const f = el.querySelector(sel); if (f && document.activeElement !== f) f.value = v; }; set('#f-title', d.type === 'event' ? d.title : d.name); set('#f-start', d.start); set('#f-place', d.place); set('#f-tz', d.tz || ''); set('#f-rday', d.day); set('#f-until', d.until || ''); }
  function showPreview(S) { const el = ctx.sheetEl(); if (!el) return; const box = el.querySelector('.qadd'); if (!box) return; let p = box.querySelector('.qprev'); const pv = S.preview; let q = box.querySelector('.qscope'); if (pv && pv.type === 'reminder') { if (!q) { q = document.createElement('div'); q.className = 'qscope chips'; q.setAttribute('role', 'group'); q.setAttribute('aria-label', t('Who sees it')); q.innerHTML = `<button type="button" class="chip" data-act="cal.f.set|scope|home">${esc(t('Household'))}</button><button type="button" class="chip" data-act="cal.f.set|scope|me">${esc(t('Only me'))}</button>`; box.appendChild(q); } } else if (q) q.remove();
    if (!pv || !pv.chips || !pv.chips.length) { if (p) p.remove(); return; } if (!p) { p = document.createElement('div'); p.className = 'qprev'; p.setAttribute('role', 'status'); box.querySelector('.input-wrap').after(p); } p.textContent = pv.chips.map((c) => c.label).join(' \u00b7 ') + ((pv.warnings || []).length ? ' \u00b7 ' + t('Check the highlighted parts.') : ''); }
  const readForm = (S) => { const el = ctx.sheetEl(); if (!el) return; el.querySelectorAll('[data-f]').forEach((i) => { const k = i.dataset.f; if (k === 'title' || k === 'name') { S.draft.title = i.value; S.draft.name = i.value; } else S.draft[k] = i.value; }); };
  const focusSel = (s) => setTimeout(() => { const f = ctx.sheetEl() && ctx.sheetEl().querySelector(s); if (f) f.focus(); }, 30);
  A.__setDay = setDay; A.__itemFor = itemFor; ctx.setDay = setDay; ctx.itemFor = itemFor; ctx.parseClock = parseClock; ctx.clash = clash;
  // Enter in a text field of the form saves
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && e.target.matches && e.target.matches('.wsheet [data-f]:not(textarea)')) { e.preventDefault(); A['cal.f.save'](); } });
  void Vw; void dn;
  return A;
}
