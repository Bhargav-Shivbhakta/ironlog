// The actions of the widgets: lists, rows, menus, adding, moving, giving, deleting, selecting, the morning card, and Up next.
// Names are the mockup's, with the prefix "td." (To-Do) or "un." (Up next). An engine write returns {msg, undo}; ctx.run shows it with Undo.
import { dateOf, dLabel } from './model.js';
import { why as upWhy } from '../../engines/todo/upnext.js';
import { splitDump } from '../../engines/todo/capture.js';

const off = (v) => (v === 'null' || v === '' ? null : +v);
export function makeActs(ctx) {
  const { engine, UI, say, run, refresh, upnext } = ctx, V = () => ctx.V(), dayOf = (o) => (o == null ? null : dateOf(V().today, o));
  const toastErr = (m) => say(m, null, { kind: 'error' });
  const A = {
    'td.view': (a) => { const [s, v] = a.split('|'); UI.view[s] = v; ctx.closeMenu(); return refresh(); },
    'td.tick': async (id) => { const t = V().byId(id); if (!t) return; const b = V().blockedBy(t);
      if (b && !t.done) return toastErr(`Waiting on “${b.n}”. Finish it first, or unlink it in the task.`); const r = await run(engine.tick(id)); if (r && r.msg.startsWith('Done:')) await cheer(); },
    'td.task': async (id) => { ctx.closeMenu(); const t = V().byId(id); if (!t) return; await ctx.show('task', { id }); const s = ctx.sheet(); if (!s) return;
      const sr = engine.suggestRepeat(t.n); s.sugRepeat = sr && !t.repRule ? sr : null; const so = engine.suggestOwner(t.n), p = V().partner;
      s.suggest = so && p && so.who === p.id && !t.who ? `${p.name} usually does this one.` : null; ctx.redraw(); },
    'td.stask': async (id) => { const q = ctx.sheet() && ctx.sheet().q; await A['td.task'](id); const s = ctx.sheet(); if (s) { s.back = { type: 'search', q }; ctx.redraw(); } },
    'td.sheet.back': () => { const b = ctx.sheet() && ctx.sheet().back; return b ? ctx.show(b.type, { q: b.q }) : ctx.closeSheet(); },
    'td.rowmenu': (id, t) => ctx.openMenu('row', id, t),
    'td.menu': (a, t) => { const i = a.indexOf('|'); return ctx.openMenu(a.slice(0, i), a.slice(i + 1), t); },
    'td.menu.close': () => ctx.closeMenu(),
    'td.move': (a) => { const [id, o] = a.split('|'); ctx.closeMenu(); return run(engine.move(id, dayOf(off(o)))); },
    'td.date': (id) => { ctx.closeMenu(); const t = V().byId(id); return ctx.show('date', { ids: [id], cur: t ? t.due : 0, time: t ? t.time : '' }); },
    'td.give': async (id) => { ctx.closeMenu(); const t = V().byId(id); if (!t) return; const r = await run(engine.give(id, t.who === 'to' ? null : undefined)); if (r && ctx.sheet() && ctx.sheet().type === 'task') ctx.closeSheet(); },
    'td.del': async (id) => { ctx.closeMenu(); if (ctx.sheet() && ctx.sheet().type === 'task') ctx.closeSheet(); return run(engine.remove(id)); },
    'td.snooze': (id) => { ctx.closeMenu(); return run(engine.snooze(id, (engine.settings().remind || {}).snooze || 60)); },
    'td.snoozeto': (a) => { const [id, min] = a.split('|'); ctx.closeMenu(); return run(engine.snooze(id, Math.max(1, +min - V().nowMin))); },
    'td.cant': async (id) => { ctx.closeMenu(); return ctx.show('cantdo', { id, choices: await engine.cantDo(id) }); },
    'td.cant.pick': async (cid) => { const s = ctx.sheet(); ctx.closeSheet(); return run(engine.applyCantDo(s.id, cid)); },
    'td.open': (app) => { ctx.closeMenu(); ctx.onOpen(app); },
    'td.new': (size) => { ctx.closeMenu(); const text = UI.draft[size] || ''; const p = text.trim() ? engine.parse(text) : null; const d = blank(V());
      if (p) { d.n = p.title || ''; d.due = p.due ? Math.round((Date.parse(p.due) - Date.parse(V().today)) / 864e5) : null; d.time = p.time || ''; d.pri = p.pri || 0; d.tags = p.tags || []; }
      return ctx.show('task', { id: 'new', draft: d, size }); },
    // adding: one tap on Return, the preview chips are under the field while typing
    'td.add': async (size, f) => { const input = f.querySelector('input[name="q"]'), text = (input.value || UI.draft[size] || '').trim(); if (!text) return;
      if (splitDump(text).length > 1 && /[\n;]/.test(text)) return ctx.show('capture', { text, preview: ctx.previewOf(text) });
      // the field is emptied first: the list only redraws under the keyboard when nothing is waiting to be sent, and the new task must show at once
      input.value = ''; UI.draft[size] = '';
      const fl = UI.filter[size], r = await run(engine.add(text, fl && fl.list ? { listId: fl.list } : {}), { silent: true }); if (!r) { UI.draft[size] = text; return refresh(); }
      const t = engine.tasks().filter((x) => !x.done).sort((a, b) => (b.order || 0) - (a.order || 0))[0], sr = t && engine.suggestRepeat(t.title);
      say(r.msg, r.undo, sr ? { } : {}); if (sr) setTimeout(() => say(sr.text, null, { action: { label: 'Make it repeat', run: async () => { await run(engine.makeRepeat(t.id, sr.rule)); } } }), 400); await refresh(); },
    'td.add.in': (size, input) => { UI.draft[size] = input.value; const pp = document.getElementById('pp-' + size); if (!pp) return; const p = input.value.trim() ? engine.parse(input.value) : null;
      pp.hidden = !p; pp.innerHTML = p ? ctx.chips(p) : ''; },
    'td.voice': async (size) => { const r = await ctx.services.clients.voice.listen({ lang: navigator.language }); if (!r.ok) return toastErr(r.message + (r.fallback ? ' ' + r.fallback : ''));
      if (splitDump(r.text).length > 1) return ctx.show('capture', { text: r.text, preview: ctx.previewOf(r.text) }); UI.draft[size] = r.text; await refresh(); },
    // filters and selection
    'td.filter': (a) => { const [s, spec] = [a.slice(0, a.indexOf('|')), a.slice(a.indexOf('|') + 1)]; ctx.closeMenu(); if (!spec) delete UI.filter[s]; else { const [k, v] = [spec.slice(0, spec.indexOf(':')), spec.slice(spec.indexOf(':') + 1)];
      UI.filter[s] = k === 'list' ? { list: v } : k === 'tag' ? { tag: v } : k === 'area' ? { area: v, name: v, lists: engine.lists().filter((l) => (l.area || '').toLowerCase() === v.toLowerCase()).map((l) => l.id) } : { saved: v, name: (engine.smartLists().concat(engine.settings().filters || []).find((x) => x.id === v) || {}).name }; } return refresh(); },
    'td.waiting': (s) => { UI.filter[s] = { q: { blocked: true }, name: 'Waiting on a task' }; return refresh(); },
    'td.filter.clear': (s) => { delete UI.filter[s]; return refresh(); },
    'td.select': (size) => { ctx.closeMenu(); if (size === 'T') { UI.tsel = []; return refresh(); } return ctx.show('select', { sel: [] }); },
    'td.selectrow': (id) => { ctx.closeMenu(); if (document.querySelector('.widget[data-type="todo"][data-size="T"]')) { UI.tsel = [id]; return refresh(); } return ctx.show('select', { sel: [id] }); },
    'td.tsel': (id) => { const sel = UI.tsel || []; UI.tsel = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]; return refresh(); },
    'td.tsel.all': () => { UI.tsel = V().rows.filter((t) => !t.done).map((t) => t.id); return refresh(); },
    'td.tsel.cancel': () => { UI.tsel = null; return refresh(); },
    'td.tdone': () => { UI.tdone = !UI.tdone; return refresh(); },
    'td.bulk.done': async (a) => { const ids = a === 'sheet' ? ctx.sheet().sel : UI.tsel || []; if (a === 'sheet') ctx.closeSheet(); UI.tsel = null; return run(engine.bulk('done', ids)); },
    'td.bulk.del': async (a) => { const ids = a === 'sheet' ? ctx.sheet().sel : UI.tsel || []; if (a === 'sheet') ctx.closeSheet(); UI.tsel = null; return run(engine.bulk('delete', ids)); },
    'td.bulk.move': async (a) => { const [from, o] = a.split('|'), ids = from === 'sheet' ? ctx.sheet().sel : UI.tsel || []; ctx.closeMenu(); UI.tsel = null; if (from === 'sheet') ctx.closeSheet(); return run(engine.bulk('move', ids, dayOf(off(o)))); },
    'td.bulk.list': async (a) => { const [from, lid] = a.split('|'), ids = from === 'sheet' ? ctx.sheet().sel : UI.tsel || []; ctx.closeMenu(); UI.tsel = null; if (from === 'sheet') ctx.closeSheet(); return run(engine.bulk('list', ids, lid || null)); },
    'td.toList': async (a) => { const [id, lid] = a.split('|'); ctx.closeMenu(); return run(engine.toList(id, lid || null)); },
    // Move up / Move down (the keyboard way to reorder): swap with the neighbour in the list as drawn
    'td.rowmove': async (a) => { const [id, dir] = a.split('|'); ctx.closeMenu(); const el = document.querySelector(`.td-lap [data-tid="${CSS.escape(id)}"]`) || document.querySelector(`.widget[data-type="todo"] [data-tid="${CSS.escape(id)}"]`);
      const { groupOf, idsAfter } = await import('./drag.js'), rows = el ? groupOf(el) : [], ids = el ? rows.map((r) => r.dataset.tid) : engine.todayOpen().map((t) => t.id),
        shown = el ? rows.filter((r) => r.getBoundingClientRect().height > 0).map((r) => r.dataset.tid) : ids, i = shown.indexOf(id), nb = shown[dir === 'up' ? i - 1 : i + 1];
      if (i < 0 || !nb) return say(dir === 'up' ? 'It is already first.' : 'It is already last.');
      return run(engine.reorder(idsAfter(ids, id, ids.filter((x) => x !== id).indexOf(nb) + (dir === 'down' ? 1 : 0)))); },
    'td.bulk.date': () => { ctx.closeMenu(); return ctx.show('date', { ids: UI.tsel || [], cur: undefined, time: '', bulk: true }); },
    'td.bulk.dateopen': () => { const ids = ctx.sheet().sel; return ctx.show('date', { ids, cur: undefined, time: '', bulk: true }); },
    'td.ss': (id) => { const s = ctx.sheet(); s.sel = s.sel.includes(id) ? s.sel.filter((x) => x !== id) : [...s.sel, id]; ctx.redraw(); },
    'td.ss.all': () => { const s = ctx.sheet(), all = V().rows.filter((t) => !t.done).map((t) => t.id); s.sel = s.sel.length === all.length ? [] : all; ctx.redraw(); },
    'td.sheet': async (n) => { ctx.closeMenu(); const st = n === 'exchange' ? { saved: await engine.savedBackup() } : n === 'capture' ? { text: '', preview: [] } : n === 'share' ? { role: 'editor' } : n === 'board' ? { mode: 'board' } : n === 'filters' ? { current: UI.filter.L || UI.filter.T || {} } : {}; return ctx.show(n, st); },
    'td.sheet.close': () => ctx.closeSheet(),
    'td.tpl': (id) => { ctx.closeSheet(); return run(engine.applyTemplate(id)); },
    // search
    'td.search.in': async (_, input) => { const s = ctx.sheet(); s.q = input.value; const el = ctx.sheetEl().querySelector('#sres'); const { searchResults } = await import('./sheets.js'); if (el) el.innerHTML = searchResults(V(), s.q); if (s.q.trim().length > 2) engine.rememberSearch(s.q.trim()); },
    // done tasks older than 90 days are read only when asked for (opening reads open tasks and the last 90 days)
    'td.older': async () => { await engine.loadOlder(); await ctx.refresh(); const s = ctx.sheet(), el = ctx.sheetEl() && ctx.sheetEl().querySelector('#sres'); if (el && s) { const { searchResults } = await import('./sheets.js'); el.innerHTML = searchResults(V(), s.q || ''); } },
    'td.recent': (q) => { const s = ctx.sheet(); s.q = q; ctx.redraw(); },
    'td.recent.clear': async () => { await engine.clearRecents(); ctx.redraw(); },
    // focus
    'td.focus.pause': async () => { await engine.focusPause(); return refresh(); },
    'td.focus.end': () => run(engine.focusEnd({ finished: false })),
    // the morning card
    'td.digest': async (c) => { ctx.closeMenu(); if (c === 'pick') return ctx.show('date', { ids: V().digest.overdue, cur: undefined, time: '', bulk: true });
      if (c === 'skip') { await engine.skipDigest(); return refresh(); } return run(engine.acceptDigest(c)); },
    // Up next
    'un.do': async (k) => { const r = await upnext.act(k); if (!r) return; await refresh(); if (r.ok) say(r.msg, r.undo); else toastErr(r.message); },
    'un.open': async (k) => { ctx.closeMenu(); const o = await upnext.open(k); if (!o) return; if (o.app === 'todo') return A['td.task'](o.ref); ctx.onOpen(o.app, o.ref); },
    'un.menu': (a, t) => { const i = a.indexOf('|'); return ctx.openMenu(a.slice(0, i), a.slice(i + 1), t); },
    'un.later': async (a) => { const [k, how] = a.split('|'); ctx.closeMenu(); const r = await upnext.later(k, how); if (!r) return; await refresh(); if (r.ok) say(r.msg, r.undo); else toastErr(r.message); },
    'un.hide': async (k) => { ctx.closeMenu(); const x = await upnext.find(k); if (!x) return; await upnext.hide(k); await refresh(); say('Hidden until tomorrow: ' + x.title, () => upnext.unhide(k)); },
    'un.why': async (k) => { ctx.closeMenu(); const x = await upnext.find(k); if (x) say(upWhy(x), null); },
    'un.sheet': (n) => { ctx.closeMenu(); return ctx.show(n); },
    'un.src.chg': async (app, t) => { const up = engine.settings().upnext || {}; await engine.setSettings({ upnext: { ...up, sources: { ...(up.sources || {}), [app]: t.checked } } }); upnext.refresh(); },
  };
  async function cheer() { if (engine.settings().cheer) say('Nice. That one is done.', null); }
  return A;
}
export const blank = (V) => ({ id: 'new', n: '', due: 0, time: '', list: '', listId: null, tags: [], pri: 0, rep: '', repRule: null, link: '', notes: '', subs: [], deps: [], blocks: [], who: '', done: false, est: 0, comments: [], attachments: [], shared: false, remind: null, snoozed: false });
export { dLabel };
