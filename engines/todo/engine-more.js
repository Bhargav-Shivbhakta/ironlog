// The rest of the To-Do engine on the store: lists, templates, saved filters, settings, focus, comments, attachments, backup and import, snooze, the bin.
import { RULES } from './config.js';
import * as A from './actions.js';
import * as F from './focus.js';
import * as X from './exchange.js';
import { pushRecent } from './views.js';
import { addComment } from './share.js';
import { normalize, newTask, fromLive, migrationCheck } from './model.js';
import { addDays, isoOf, timeShort } from './dates.js';

export function createMore(c) {
  const { S, store, today, me, nowMs, nowMin, emit, byId, put, add, del, change, clean, live } = c;
  let focus = null;
  const kv = c.d.kv, FOCUS_KEY = 'todo.focus';
  const listRef = (l) => ({ kind: 'taskLists', id: l.id, owner: l.owner === undefined ? undefined : l.owner });
  const settingsSave = async (fields) => { Object.assign(S.settings, fields); await store.create('settings', clean(S.settings), { id: 'todo' }); return S.settings; };
  const areaName = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 30) || null;
  const newId = (p) => p + nowMs().toString(36) + Math.random().toString(36).slice(2, 5);

  const reads = {
    listName: (id) => (S.lists.find((l) => l.id === id) || {}).name || '',
    tags: () => { const n = {}; for (const t of live()) for (const g of t.tags || []) n[g] = (n[g] || 0) + (t.done ? 0 : 1); return Object.entries(n).map(([tag, open]) => ({ tag, open })).sort((a, b) => b.open - a.open || (a.tag < b.tag ? -1 : 1)); },
    listCounts: () => S.lists.map((l) => ({ ...l, open: live().filter((t) => !t.done && t.listId === l.id).length })),
    focusState: () => focus, focusLeft: () => F.left(focus, nowMs()),
    exportJSON: () => X.exportJSON({ tasks: live().map(clean), lists: S.lists, templates: S.templates }, today()),
    exportCSV: () => X.exportCSV(live(), reads.listName),
    cap: (n) => RULES[n],
  };
  const writes = {
    // lists
    addList: (name, o = {}) => change(async () => { const n = String(name).trim().slice(0, 40); if (!n || S.lists.length >= RULES.maxLists || S.lists.some((l) => l.name.toLowerCase() === n.toLowerCase())) return false;
      const id = newId('l'), owner = o.shared ? null : undefined; try { await store.create('taskLists', { name: n, color: o.color || null, ...(o.circleId ? { circleId: o.circleId } : {}) }, { id, owner }); } catch { await store.create('taskLists', { name: n, color: o.color || null }, { id }); }
      S.lists.push({ id, name: n, color: o.color || null, owner: o.shared ? null : me() }); return 'Created list "' + n + '"'; }),
    // a tag becomes a list (the live app's Tags panel): the tagged tasks move into it and keep the tag; one Undo moves them back
    listFromTag: (tag) => change(async () => { const n = (String(tag).charAt(0).toUpperCase() + String(tag).slice(1)).slice(0, 40); if (!tag || S.lists.length >= RULES.maxLists || S.lists.some((l) => l.name.toLowerCase() === n.toLowerCase())) return false;
      const id = newId('l'); await store.create('taskLists', { name: n, color: null }, { id }); S.lists.push({ id, name: n, color: null, owner: me() }); for (const t of live().filter((x) => (x.tags || []).includes(tag))) await put(t, { listId: id }); return 'Made the list "' + n + '"'; }),
    // sharing a list through a circle: remember the circle on the list; pause (1 tap) stops sending this list's changes to the others and stops showing theirs until it is turned back on (the server honours `paused` on the circle member)
    setListShare: (id, fields) => change(async () => { const l = S.lists.find((x) => x.id === id); if (!l) return false; const f = {}; if ('circleId' in fields) f.circleId = fields.circleId || null; if ('sharePaused' in fields) f.sharePaused = !!fields.sharePaused; await store.update(listRef(l), f); Object.assign(l, f); return 'sharePaused' in fields ? (f.sharePaused ? 'Sharing paused for "' + l.name + '"' : 'Sharing is on for "' + l.name + '"') : 'Saved'; }),
    renameList: (id, name) => change(async () => { const l = S.lists.find((x) => x.id === id), n = String(name).trim().slice(0, 40); if (!l || !n) return false; await store.update(listRef(l), { name: n }); l.name = n; return 'Renamed list'; }),
    removeList: (id) => change(async () => { const l = S.lists.find((x) => x.id === id); if (!l) return false; for (const t of live().filter((x) => x.listId === id)) await put(t, { listId: null }); await store.softDelete(listRef(l)); S.lists = S.lists.filter((x) => x.id !== id); return 'Deleted list "' + l.name + '"'; }),
    setLastList: (id) => settingsSave({ lastList: id || null }),
    // areas (gap 4, 2026-12-23): a name above lists ("Work", "Home"). A list is in one area or none; saved names stay in settings.areas while no list has them.
    areas: () => { const names = new Map(); for (const a of S.settings.areas || []) names.set(String(a).toLowerCase(), a); for (const l of S.lists) if (l.area && !names.has(l.area.toLowerCase())) names.set(l.area.toLowerCase(), l.area);
      return [...names.values()].sort((a, b) => a.localeCompare(b)).map((name) => { const ls = S.lists.filter((l) => (l.area || '').toLowerCase() === name.toLowerCase()); return { name, lists: ls.map((l) => l.id), open: live().filter((t) => !t.done && ls.some((l) => l.id === t.listId)).length }; }); },
    addArea: async (name) => { const n = areaName(name); if (!n) return null; const had = S.settings.areas || []; if (had.some((a) => a.toLowerCase() === n.toLowerCase()) || S.lists.some((l) => (l.area || '').toLowerCase() === n.toLowerCase())) return null; if (had.length >= RULES.maxLists) return null;
      await settingsSave({ areas: [...had, n] }); return { msg: 'Made the area "' + n + '"', undo: async () => { await settingsSave({ areas: had }); emit('tasks.changed', { refs: [], source: 'undo' }); } }; },
    setListArea: async (id, area) => { const l = S.lists.find((x) => x.id === id); if (!l) return null; const n = area ? areaName(area) : null, was = l.area || null; if ((was || '').toLowerCase() === (n || '').toLowerCase()) return null;
      await store.update(listRef(l), { area: n }); l.area = n; emit('tasks.changed', { refs: [], source: 'local' });
      return { msg: n ? 'Moved "' + l.name + '" to ' + n : 'Took "' + l.name + '" out of ' + was, undo: async () => { await store.update(listRef(l), { area: was }); l.area = was; emit('tasks.changed', { refs: [], source: 'undo' }); } }; },
    // the area goes; its lists stay, in no area
    removeArea: async (name) => { const key = String(name || '').toLowerCase(), ls = S.lists.filter((l) => (l.area || '').toLowerCase() === key), had = S.settings.areas || [], was = ls.map((l) => [l, l.area]);
      if (!ls.length && !had.some((a) => a.toLowerCase() === key)) return null;
      for (const l of ls) { await store.update(listRef(l), { area: null }); l.area = null; } await settingsSave({ areas: had.filter((a) => a.toLowerCase() !== key) }); emit('tasks.changed', { refs: [], source: 'local' });
      return { msg: 'Removed the area "' + name + '"', undo: async () => { for (const [l, a] of was) { await store.update(listRef(l), { area: a }); l.area = a; } await settingsSave({ areas: had }); emit('tasks.changed', { refs: [], source: 'undo' }); } }; },
    // templates (T-10): save the open tasks of a list (or the chosen ones) as a reusable set; apply adds them
    saveTemplate: (name, ids, o = {}) => change(async () => { const list = ids.map(byId).filter(Boolean); const n = String(name).trim(); if (!n || !list.length || S.templates.length >= RULES.maxTemplates) return false;
      const tpl = A.templateFromTasks(n, list, { listId: o.listId, today: today() }), id = newId('tp'); await store.create('taskTemplates', tpl, { id }); S.templates.push({ id, ...tpl }); return 'Saved template "' + n + '"'; }),
    // a template typed by hand: a name and one task per line (the live app's "Save template")
    addTemplate: (name, titles) => change(async () => { const n = String(name).trim(), items = titles.map((t) => ({ title: String(t).trim() })).filter((t) => t.title); if (!n || !items.length || S.templates.length >= RULES.maxTemplates) return false;
      const tpl = A.templateFromTasks(n, items, { today: today() }), id = newId('tp'); await store.create('taskTemplates', tpl, { id }); S.templates.push({ id, ...tpl }); return 'Saved template "' + n + '"'; }),
    deleteTemplate: (id) => change(async () => { const t = S.templates.find((x) => x.id === id); if (!t) return false; await store.softDelete({ kind: 'taskTemplates', id }); S.templates = S.templates.filter((x) => x.id !== id); return 'Deleted template "' + t.name + '"'; }),
    applyTemplate: (id, o = {}) => change(async () => { const t = S.templates.find((x) => x.id === id); if (!t) return false; const items = A.applyTemplate({ ...t, ...(o.dueOffset !== undefined ? { dueOffset: o.dueOffset } : {}), ...(o.listId !== undefined ? { listId: o.listId } : {}) }, { today: today(), me: me() }); for (const it of items) await add(it); return 'Added ' + items.length + ' task' + (items.length === 1 ? '' : 's') + ' from ' + t.name; }),
    // saved filters (T-14)
    saveFilter: (name, q) => change(async () => { const n = String(name).trim().slice(0, 40); if (!n || S.settings.filters.length >= RULES.maxFilters) return false; await settingsSave({ filters: [...S.settings.filters, { id: newId('f'), name: n, q }] }); return 'Saved filter "' + n + '"'; }),
    deleteFilter: (id) => change(async () => { const f = S.settings.filters.find((x) => x.id === id); if (!f) return false; await settingsSave({ filters: S.settings.filters.filter((x) => x.id !== id) }); return 'Deleted filter "' + f.name + '"'; }),
    rememberSearch: (q) => settingsSave({ recents: pushRecent(S.settings.recents, q, RULES.recents) }),
    clearRecents: () => settingsSave({ recents: [] }),
    setSettings: (fields) => settingsSave(fields),
    // focus 25 on a task: minutes go to the task (and, through Clock, to the Schedule block and Pledge)
    focusStart: async (id) => { const t = byId(id); if (!t) return null; focus = F.start(id, nowMs()); if (kv) await kv.set(FOCUS_KEY, focus); return { msg: 'Focus 25 min: ' + t.title }; },
    focusPause: async () => { if (!focus) return; focus = focus.paused ? F.resume(focus, nowMs()) : F.pause(focus, nowMs()); if (kv) await kv.set(FOCUS_KEY, focus); return focus; },
    focusRestore: async () => { if (kv) focus = (await kv.get(FOCUS_KEY)) || null; return focus; },
    focusEnd: (o = {}) => change(async () => {
      if (!focus) return false; const t = byId(focus.taskId), min = F.elapsedMin(focus, nowMs()), f = focus; focus = null; if (kv) await kv.set(FOCUS_KEY, null);
      if (t) await put(t, { focusMin: (t.focusMin || 0) + min }); emit('focus.ended', { minutes: min, source: 'todo' }); return o.finished ? 'Focus done: ' + (t ? t.title : '') : 'Focus ended after ' + min + ' min' + (t ? ': ' + t.title : '');
    }),
    focusDone: () => F.finished(focus, nowMs()),
    // the provider Clock calls (`todo.focusMinutes(id, min)`): its finished focus session counts against the task. Adds to `focusMin`; one Undo; {ok, total} for the caller. No event (Clock already sent its own).
    focusMinutes: async (id, min) => {
      const m = Math.round(Number(min)), t = byId(id); if (!t || !(m > 0) || m > 1440) return { ok: false, total: t ? t.focusMin || 0 : 0 };
      const r = await change(async () => { await put(t, { focusMin: (t.focusMin || 0) + m }); return 'Added ' + m + ' min of focus to "' + t.title + '"'; });
      return r ? { ok: true, total: t.focusMin || 0, ...r } : { ok: false, total: t.focusMin || 0 };
    },
    // comments on a shared task (T-16) and attachments (T-17; the file goes through the storage client)
    comment: (id, text) => change(async () => { const t = byId(id); if (!t || !String(text).trim()) return false; await put(t, { comments: addComment(t.comments, { by: me(), text, at: isoOf(nowMs()) }, newId('c')) }); return 'Comment added'; }),
    attach: (id, file, client) => change(async () => { const t = byId(id); if (!t) return false; if ((t.attachments || []).length >= 5) { c.api._why = 'A task can hold 5 files.'; return false; } const r = await client.upload({ taskId: id, file }); if (!r.ok) { c.api._why = r.message; return false; }
      await put(t, { attachments: [...(t.attachments || []), { path: r.path, name: String(file.name || 'file').slice(0, 80), size: file.size, type: file.type || '' }] }); emit('media.uploaded', { path: r.path }); return 'Added "' + (file.name || 'file') + '"'; }),
    detach: (id, path, client) => change(async () => { const t = byId(id); if (!t) return false; await put(t, { attachments: (t.attachments || []).filter((a) => a.path !== path) }); if (client) await client.remove(path); return 'Removed the file'; }),
    // snooze a reminder (lock screen button) and "skip this time" for a repeating task
    // bring the live app's tasks across (T-30): one record each, the same id on a second run is skipped, and the count is checked at the end
    migrate: (oldTasks, o = {}) => change(async () => {
      const ids = []; for (const old of oldTasks) { const id = 'mg' + String(old.id); ids.push(id); if (byId(id)) continue; const t = fromLive(old, { people: o.people || {}, me: me() }); await add({ ...clean(t), addedOn: t.addedOn || today() }, { id, owner: o.shared ? null : undefined }); }
      const chk = migrationCheck(oldTasks.map((t) => fromLive(t, { people: o.people || {}, me: me() })), ids.map(byId).filter(Boolean)); c.api._migration = chk;
      return chk.ok ? 'Brought across ' + chk.newCount + ' task' + (chk.newCount === 1 ? '' : 's') : false; }),
    migrationReport: () => c.api._migration || null,
    snooze: (id, minutes = 60) => change(async () => { const t = byId(id); if (!t) return false; const at = nowMin() + minutes, d = addDays(today(), Math.floor(at / 1440)), m = at % 1440, time = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); await put(t, { snoozedUntil: { date: d, time } }); return 'Snoozed until ' + timeShort(time); }),
    // import and restore
    importCSV: (text, o = {}) => change(async () => {
      const r = X.importCSV(text, o); if (!r.ok) { c.api._why = r.message; return false; }
      const ids = {}; for (const n of r.lists) { let l = S.lists.find((x) => x.name.toLowerCase() === n.toLowerCase()); if (!l) { const id = newId('l'); await store.create('taskLists', { name: n.slice(0, 40), color: null }, { id }); l = { id, name: n.slice(0, 40), color: null, owner: me() }; S.lists.push(l); } ids[n] = l.id; }
      let n = 0; for (const x of r.tasks) { const p = { title: x.title, due: x.due, time: x.dueTime, pri: x.priority, tags: x.tags, repeat: x.repeat ? 'x' : 'none' }; const t = newTask(p, { today: today(), me: me(), listId: x.listName ? ids[x.listName] : null }); t.notes = x.notes || ''; if (x.est) t.est = x.est; if (x.link) t.link = x.link; if (x.repeat) t.repeat = x.repeat; if (x.subtasks) t.subtasks = x.subtasks; if (x.done) { t.done = true; t.completedOn = today(); t.doneAt = isoOf(nowMs()); }
        await add(t); n++; }
      c.api._import = { format: r.format, count: n, skipped: r.skipped }; return n ? 'Imported ' + n + ' task' + (n === 1 ? '' : 's') + ' from ' + (r.label || r.format) + (r.skipped ? ' (' + r.skipped + ' skipped)' : '') : false;
    }),
    // nightly copy (T-31): once a day, when the app is open, the open tasks and the last 90 days are saved as one JSON text in `settings/todoBackup`. Skipped when it would be over 900 KB (the file export is the full copy).
    backupIfDue: async (o = {}) => {
      const st = S.settings; if (!st.nightlyBackup && !o.force) return { ok: false, why: 'off' }; if (st.lastBackup === today() && !o.force) return { ok: false, why: 'done' };
      const json = X.exportJSON({ tasks: live().map(clean), lists: S.lists, templates: S.templates }, today()); if (json.length > 900000) return { ok: false, why: 'big' };
      try { await store.create('settings', { date: today(), count: live().length, json }, { id: 'todoBackup' }); await settingsSave({ lastBackup: today() }); return { ok: true, date: today(), count: live().length }; } catch { return { ok: false, why: 'error' }; }
    },
    savedBackup: async () => { const r = await store.get({ kind: 'settings', id: 'todoBackup' }).catch(() => null); return r && r.json ? { date: r.date, count: r.count, json: r.json } : null; },
    restoreSaved: async () => { const b = await writes.savedBackup(); if (!b) { c.api._why = 'There is no saved copy yet.'; return null; } return writes.restoreBackup(b.json); },
    restoreBackup: (text) => change(async () => {
      const r = X.readJSON(text); if (!r.ok) { c.api._why = r.message; return false; }
      const have = new Set(live().map((t) => t.id)); let n = 0; for (const t of r.tasks) { const { id, owner, createdAt, createdBy, updatedAt, updatedBy, v, deleted, lastChangeId, ...rest } = t; if (id && have.has(id)) continue; await add(rest, { id: id || undefined }); n++; }
      for (const l of r.lists) if (!S.lists.some((x) => x.id === l.id)) { await store.create('taskLists', { name: l.name, color: l.color || null }, { id: l.id }); S.lists.push({ ...l, owner: me() }); }
      return 'Restored ' + n + ' task' + (n === 1 ? '' : 's');
    }),
    emptyBin: () => change(async () => { const gone = S.tasks.filter((t) => t.deleted); for (const t of gone) { await store.hardDelete({ kind: 'tasks', id: t.id, owner: t.owner }); } S.tasks = S.tasks.filter((t) => !t.deleted); return gone.length ? 'Emptied the bin' : false; }),
  };
  void del; void normalize;
  return { reads, writes, settingsSave };
}
