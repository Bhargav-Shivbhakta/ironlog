// Lists and notes as a whole: make, rename, change kind, colour, pin, due, reminder, tags, template, archive, delete, restore (the Bin), reset.
import * as M from './model.js';
import * as LST from './list.js';
import { STARTERS, expand, toTemplate, fromTemplate } from './starters.js';
import { STEP } from './rank.js';
import { LIM, DEFAULTS } from './config.js';
import { binRows, binDaysLeft } from './bin.js';
import { addTag, removeTag, learnTag, suggestTags } from './tags.js';
import { htmlToText, noteLines, esc } from './text.js';
import { resetDue, resetFields } from './reset.js';
import { fireDate } from './reminders.js';
import { msOf, parseKey, weekday } from './dates.js';
import { merge3 } from './merge3.js';
import { SEC } from './lazies.js';

export function createLife(c, api) {
  const VERSION_GAP = 10;          // minutes between two kept versions of a note's text
  const versionDue = (id) => { const h = c.head(id); if (!h || h.type !== 'note' || h.locked || c.S.settings.history === false || String(h.html || '').length > 200000) return false;
    const last = [...c.S.recs.values()].filter((r) => r.type === 'hist' && r.listId === id && r.k === 'text').reduce((m, r) => Math.max(m, r.at || 0), 0); return c.nowMs() - last >= VERSION_GAP * 60000; };
  const { S, change, put, putMany, addMany, delMany, undelMany, why, ids, me, head, itemsOf, today, nowMin, nowMs, liveHeads } = c;
  const mk = () => ids('i'), secOf = (t) => { const r = SEC.sync().sectionOf(t, S.settings.learnedSections || {}); return r.how === 'unknown' || r.how === 'none' ? null : r.section; };
  const guard = (id) => { const h = head(id); return c.guard(h) ? h : null; };
  const edit = (id, fields, msg, k = 'edit') => change(async () => { const h = guard(id); if (!h) return false; if (h.locked && !['pin', 'color', 'archived'].some((f) => f in fields) && !c.vaultOpen()) return why('Unlock it first.'); await put(h, fields); return typeof msg === 'function' ? msg(h) : msg; }, { log: { listId: id, k } });
  const A = {
    // make a list or a note. o: {title, type:'list'|'note', items:[text|{t,parent}], html, space, shopping, from, tags, due, reset, template}
    newList: (o = {}) => change(async () => {
      const type = o.type === 'note' ? 'note' : 'list', sortOn = o.autoSort != null ? !!o.autoSort : !!o.shopping, space = o.space || (S.settings.defaultSpace || 'me'), title = String(o.title || '').trim().slice(0, LIM.title) || (type === 'note' ? 'Untitled' : 'New checklist');
      if (liveHeads().filter((h) => !h.template).length >= LIM.lists) return why('You have the most lists allowed (' + LIM.lists + '). Delete or archive some first.');
      const h = M.newHead({ type, title, html: type === 'note' ? o.html || '' : null, space, shopping: !!o.shopping, autoSort: sortOn, from: o.from || null, tags: o.tags || [], due: o.due || null, remind: o.remind || (o.due ? DEFAULTS.remind : 'off'), reset: o.reset || null, hide: o.hide, template: !!o.template, color: o.color || '', tpl: o.tpl || [] }, nowMs());
      if (sortOn) await SEC.get(); h.id = ids(type === 'note' ? 'nt' : 'cl'); h.space = space; if (h.reset) h.reset = { ...h.reset, since: today() };
      await c.addMany([h]); const lines = (o.items || []).map((x) => (typeof x === 'string' ? { t: x } : x)).filter((x) => x.t && String(x.t).trim()).slice(0, LIM.items);
      if (type === 'list' && lines.length && !o.template) { const arr = lines.map((x, i) => ({ id: x.id || mk(), t: String(x.t).trim().slice(0, LIM.item), done: !!x.done, parent: x.parent || null, ...(x.pic && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.pic) ? { pic: x.pic } : {}), assignee: null, section: x.section || (sortOn && c.auto.mode('NOTES-SORT') !== 'off' ? secOf(x.t) : null), order: (i + 1) * STEP, doneAt: null, doneBy: null, listId: h.id })); await addMany(arr.map((x) => ({ ...M.normalizeItem(x), id: x.id, space }))); }
      emit_('note.saved', h.id); S.settings.recents = [h.id, ...(S.settings.recents || []).filter((x) => x !== h.id)].slice(0, LIM.recents); return (type === 'note' ? 'New note ' : 'New checklist ') + '"' + h.title + '"';
    }, { log: null }),
    fromStarter: (i, o = {}) => { const s = STARTERS[i]; if (!s) return Promise.resolve(null); return api.newList({ title: s.title, items: expand(s, mk).map((x) => ({ id: x.id, t: x.t, parent: x.parent })), shopping: !!s.shopping, reset: s.reset ? { ...s.reset } : null, remind: s.remind || 'off', due: null, ...o }); },
    saveTemplate: (id) => change(async () => { const h = head(id); if (!h || h.type !== 'list') return why('Only a checklist can be a template.'); if (S.settings.tplCount >= LIM.templates) return why('You have the most templates allowed.'); const items = itemsOf(id); const t = M.newHead({ type: 'list', title: h.title, template: true, hide: 'keep', space: 'me', tpl: toTemplate(items), shopping: h.shopping }); t.id = ids('cl'); t.space = 'me'; await c.addMany([t]); return 'Saved as a template'; }),
    // a separate copy in the household space, so the other person has their own to change; the original stays as it is
    sendCopy: (id) => { const h = head(id); if (!h || h.locked || h.space !== 'me') { S.why = h && h.locked ? 'Unlock it first.' : 'They already see this one.'; return Promise.resolve(null); }
      const its = itemsOf(id), ids2 = new Map(its.map((x) => [x.id, mk()]));
      return api.newList({ title: h.title, type: h.type, html: h.html || '', space: 'household', color: h.color, tags: [...h.tags], shopping: h.shopping, hide: h.hide, items: its.map((x) => ({ id: ids2.get(x.id), t: x.t, done: x.done, parent: x.parent ? ids2.get(x.parent) : null })) }).then((r) => (r ? { ...r, msg: 'Sent a copy of "' + h.title + '"' } : r)); },
    templates: () => liveHeads().filter((h) => h.template).sort((a, b) => a.title.localeCompare(b.title)),
    useTemplate: (id, o = {}) => { const t = head(id); if (!t || !t.template) return Promise.resolve(null); return api.newList({ title: t.title, items: fromTemplate(t.tpl, mk).map((x) => ({ id: x.id, t: x.t, parent: x.parent, section: x.section })), shopping: t.shopping, ...o }); },
    deleteTemplate: (id) => change(async () => { const t = head(id); if (!t || !t.template) return false; await delMany([t]); return 'Template deleted'; }),
    rename: (id, title) => { const t = String(title || '').trim().slice(0, LIM.title); return t ? edit(id, { title: t }, 'Renamed to "' + t + '"', 'rename') : Promise.resolve(null); },
    // o.base: the text this edit started from. When the note changed on another device since then, the two edits are joined block by block (merge3.js, gap 8)
    setHtml: (id, html, o = {}) => change(async () => { const h = guard(id); if (!h || h.type !== 'note') return false; if (h.locked) return c.lockedNote(h, (p) => ({ ...p, html }));
      let out = html; if (o.base != null && h.html != null && h.html !== o.base && h.html !== html) { const m = merge3(o.base, html, h.html); out = m.html; S.joined = { id, html: out, conflicts: m.conflicts }; }
      if (String(out).length > LIM.noteChars) return why('This note is too long (' + LIM.noteChars.toLocaleString('en') + ' characters at most).'); await put(h, { html: out }); return 'Saved'; }, versionDue(id) ? { log: { listId: id, k: 'text', t: 'Edited the text' } } : {}),
    // after a save: the joined text when another device's change was folded in (the editor shows it), once
    takeJoined: (id) => { const j = S.joined; if (!j || j.id !== id) return null; S.joined = null; return j; },
    // version history of a note's text (gap 12, 2026-12-23): the text as it was before an edit, kept at most every VERSION_GAP minutes in the
    // History records (30 days, like every other history row). Locked notes keep none. Bring one back with Undo.
    versions: (id) => { const h = head(id); if (!h || h.type !== 'note' || h.locked) return [];
      return [...S.recs.values()].filter((r) => r.type === 'hist' && r.listId === id && r.k === 'text').sort((a, b) => b.at - a.at).map((r) => { const e = (r.u || []).find((x) => x.op === 'update' && x.id === id && x.old && typeof x.old.html === 'string');
        return e ? { id: r.id, at: r.at, by: r.by, html: e.old.html, text: htmlToText(e.old.html).slice(0, 120) } : null; }).filter((v) => v && v.html !== h.html); },
    // the daily note (gap 10, 2026-12-23): one note a day, made the first time it is opened, titled with the date ("Wed 23 Dec 2026")
    dailyNote: async () => { const day = today(), have = liveHeads().find((h) => h.type === 'note' && h.daily === day); if (have) return { id: have.id, made: null };
      const { y, m, d } = parseKey(day), title = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekday(day)] + ' ' + d + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] + ' ' + y;
      const r = await api.newList({ title, type: 'note', html: '' }); if (!r) return null; const id = r.ids.find((x) => head(x)), r2 = await change(async () => { await put(head(id), { daily: day }); return 'x'; });
      return { id, made: { msg: 'Made today\'s note', ids: r.ids, undo: async () => { if (r2) await r2.undo(); await r.undo(); } } }; },
    restoreVersion: async (id, vid) => { const v = api.versions(id).find((x) => x.id === vid); if (!v) { S.why = 'That version is gone.'; return null; } const r = await api.setHtml(id, v.html); if (r) r.msg = 'Brought back the earlier text'; return r; },
    setColor: (id, color) => edit(id, { color: color || '' }, 'Colour changed', 'color'),
    setPin: (id, on) => edit(id, { pin: !!on }, (h) => (on ? 'Pinned ' : 'Unpinned ') + '"' + h.title + '"', 'pin'),
    setDue: (id, due) => edit(id, { due: due || null, ...(due ? {} : { remind: 'off' }) }, due ? 'Due date set' : 'Due date removed', 'due'),
    // the reminder's own time ("18:30"); '' or null goes back to 09:00. Undo like every edit.
    setRemindAt: (id, at) => { const h = head(id), t = at ? String(at).slice(0, 5) : null; if (!h) return Promise.resolve(null); if (t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) { S.why = 'Type a time like 18:30.'; return Promise.resolve(null); }
      if ((h.remindAt || null) === t) return Promise.resolve(null); return edit(id, { remindAt: t }, t ? 'Reminder at ' + t : 'Reminder at 9:00', 'remind'); },
    setRemind: (id, remind) => { const h = head(id); if (!h) return Promise.resolve(null); if (remind !== 'off' && !h.due) { S.why = 'Pick a due date to set a reminder.'; return Promise.resolve(null); } return edit(id, { remind }, remind === 'off' ? 'Reminder off' : remind === 'day' ? 'Reminder at 9:00 on the day' : 'Reminder at 9:00 the day before', 'remind'); },
    setHide: (id, hide) => edit(id, { hide }, 'Ticked items ' + ({ keep: 'stay where they are', sink: 'sink to the bottom', hide: 'are hidden' })[hide], 'hide'),
    setShopping: (id, on) => edit(id, { shopping: !!on, autoSort: !!on }, on ? 'Marked as a shopping list' : 'No longer a shopping list', 'shopping'),
    setAutoSort: (id, on) => edit(id, { autoSort: !!on }, on ? 'Items go into sections' : 'One plain list again', 'sort'),
    setReset: (id, rule) => edit(id, { reset: rule ? { ...rule, since: today() } : null, lastReset: null }, rule ? 'This list will untick itself' : 'This list no longer resets', 'reset'),
    addTag: (id, tag) => { const h = head(id); const t = h && addTag(h.tags, tag); return t ? edit(id, { tags: t }, 'Tagged #' + t[t.length - 1], 'tag').then(async (r) => { if (r) await c.settingsSave({ tagPrefs: learnTag(S.settings.tagPrefs || {}, h.title, t[t.length - 1]) }); return r; }) : Promise.resolve(null); },
    removeTag: (id, tag) => { const h = head(id), t = h && removeTag(h.tags, tag); return t ? edit(id, { tags: t }, 'Removed #' + tag, 'tag') : Promise.resolve(null); },
    suggestTags: (id) => { const h = head(id); if (!h || h.locked || (c.auto && c.auto.mode('NOTES-TAG') === 'off')) return []; const text = h.type === 'note' ? htmlToText(h.html) : itemsOf(id).map((i) => i.t).join(' '); return suggestTags({ title: h.title, text, tags: h.tags }, { known: [...new Set(liveHeads().flatMap((x) => x.tags))], prefs: S.settings.tagPrefs || {} }); },
    archive: (id, on = true) => change(async () => { const h = guard(id); if (!h) return false; await put(h, { archived: !!on }); return on ? 'Archived "' + h.title + '"' : 'Restored "' + h.title + '"'; }, { log: { listId: id, k: on ? 'archive' : 'restore' } }),
    // the other kind: a checklist becomes a note (its items as lines) and a note becomes a checklist (its lines as items). Nothing is lost: the old text stays in the Bin of the record's history through Undo.
    setKind: (id, kind) => change(async () => {
      const h = guard(id); if (!h || h.type === kind) return false; if (h.locked) return why('Unlock it first.');
      if (kind === 'note') { const items = itemsOf(id), html = '<ul>' + LST.tops(items).map((t) => '<li>' + (t.done ? '<s>' + esc(t.t) + '</s>' : esc(t.t)) + (LST.kids(items, t.id).length ? '<ul>' + LST.kids(items, t.id).map((k) => '<li>' + (k.done ? '<s>' + esc(k.t) + '</s>' : esc(k.t)) + '</li>').join('') + '</ul>' : '') + '</li>').join('') + '</ul>'; await put(h, { type: 'note', html }); await c.delMany(items); return 'Now a note'; }
      const lines = noteLines(h.html).map((l) => l.t.replace(/^(• |\d+\. |\[[ x]\] )/, '')).filter(Boolean).slice(0, LIM.items); await put(h, { type: 'list', html: null }); await addMany(lines.map((t, i) => ({ ...M.normalizeItem({ id: mk(), t, done: false, listId: id, order: (i + 1) * STEP }), id: mk(), type: 'item', space: h.space }))); return 'Now a checklist'; }, { log: { listId: id, k: 'kind' } }),
    // delete (soft: 30 days in the Bin), restore, delete for good
    remove: (id) => change(async () => { const h = guard(id); if (!h) return false; const its = itemsOf(id); await delMany([h, ...its]); c.idxRemoveIf(h, true); return '"' + h.title + '" deleted'; }),
    restore: (id) => change(async () => { const h = S.recs.get(id); if (!h || !h.deleted) return false; const its = [...S.recs.values()].filter((r) => r.type === 'item' && r.listId === id && r.deleted && msOf(r.updatedAt || 0) >= msOf(h.updatedAt || 0) - 5000); await undelMany([h, ...its]); return '"' + h.title + '" is back'; }),
    purge: (id) => change(async () => { const h = S.recs.get(id); if (!h || !h.deleted) return false; const its = [...S.recs.values()].filter((r) => r.type === 'item' && r.listId === id); await c.io.run([h, ...its].map((rec) => ({ op: 'hardDelete', rec }))); for (const r of [h, ...its]) S.recs.delete(r.id); c.reindex(); return 'Deleted for good'; }),
    // held: on the way out (the 7 s Undo after Delete forever), so no list or count shows it
    hold: (ids, on) => { for (const id of ids) if (on) S.held.add(id); else S.held.delete(id); },
    bin: () => binRows([...S.recs.values()], nowMs()).filter((h) => !S.held.has(h.id)).map((h) => ({ ...h, left: binDaysLeft(h, nowMs()), items: [...S.recs.values()].filter((r) => r.type === 'item' && r.listId === h.id).length })),
    archived: () => liveHeads().filter((h) => h.archived && !h.template),
    // weekly reset and its catch-up: every list with a repeat whose time has passed is unticked (once), and gets its next due date
    applyResets: () => change(async () => {
      let n = 0; for (const h of liveHeads()) { const f = resetFields(h, today(), nowMin()); if (!f || h.locked) continue; const its = itemsOf(h.id).filter((x) => x.done);
        await putMany([[h, f], ...its.map((x) => [x, { done: false, doneAt: null, doneBy: null }])]); n++; c.emitOnce('notes.reset', h.id, its.length); }
      return n ? 'Reset ' + n + (n === 1 ? ' list' : ' lists') : false; }, { log: null }),
    resetsDue: () => liveHeads().filter((h) => resetDue(h, today(), nowMin())).map((h) => h.id),
    fireDate,
  };
  const emit_ = (t, id) => c.emit(t, { ref: id });
  c.emitOnce = (t, id, count) => { try { c.emit('lists.reset', { ref: String(id), count }); c.emit('automation.ran', { ruleId: 'NOTES-RESET', ref: String(id) }); } catch { /* a listener failed; the reset itself is done */ } void t; };
  c.itemsForEdit = (h) => (h.locked ? c.lockedItemsOf(h) : itemsOf(h.id).slice());
  c.idxRemoveIf = (h, gone) => { if (gone) c.idx.remove(h.id); };
  c.lastEdit = (h) => { let at = h._at || 0, by = h._by; for (const i of itemsOf(h.id)) if ((i._at || 0) > at) { at = i._at; by = i._by; } return { at, by }; };
  return A;
}
