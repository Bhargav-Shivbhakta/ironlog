// Items: add, tick, edit, delete, indent, move, assign, section. Every change builds the new ordered array with the pure rules in list.js, then `persist` writes only what differs.
import * as LST from './list.js';
import * as M from './model.js';
import { place } from './rank.js';
import { parseLines, jotChecklist, esc } from './text.js';
import { LIM } from './config.js';
import { SEC } from './lazies.js';
import { nextAssignee } from './list.js';
import { parseCommand } from './capture.js';

export function createItems(c, api) {
  const { S, change, putMany, addMany, delMany, why, ids, me, itemsOf, head, emit, nowMs } = c;
  const nowIso = () => nowMs();
  const quote = (t) => '"' + (String(t).length > 40 ? String(t).slice(0, 38) + '…' : t) + '"';
  const canWrite = (h) => !!h && (!h.space || !String(h.space).startsWith('circle:') || ['owner', 'editor'].includes((S.circles.find((x) => 'circle:' + x.cid === h.space) || {}).role));
  const guard = (h) => (!h ? why('That list is gone.') : !canWrite(h) ? why('You can look at this list but not change it. Ask the owner for edit access.') : h.archived && false ? false : true);
  // write the difference between the old and the new ordered arrays
  async function persist(h, old, next, o = {}) {
    if (h.locked) return c.lockedItems(h, next);
    const { items, changed } = place(old, next), oldBy = new Map(old.map((x) => [x.id, x])), ord = new Map(changed.map((x) => [x.id, x.order])), creates = [], ups = [];
    for (const x of items) {
      const was = oldBy.get(x.id);
      if (!was) { creates.push(M.normalizeItem({ ...x, id: x.id, type: 'item', listId: h.id, space: h.space })); continue; }
      const f = {}; for (const k of ['t', 'done', 'doneAt', 'doneBy', 'parent', 'assignee', 'section', 'stocked']) if ((x[k] === undefined ? null : x[k]) !== (was[k] === undefined ? null : was[k]) && !(x[k] == null && was[k] == null)) f[k] = x[k] === undefined ? null : x[k];
      if (ord.has(x.id) && ord.get(x.id) !== was.order) f.order = ord.get(x.id); if (Object.keys(f).length) ups.push([was, f]);
    }
    const keep = new Set(items.map((y) => y.id)), gone = old.filter((x) => !keep.has(x.id)); if (creates.length) await addMany(creates); if (ups.length) await putMany(ups); if (gone.length) await c.delMany(gone); if (o.touch !== false && h.type === 'list') await c.touchHead(h);
    return true;
  }
  const newOne = (h, t, o = {}) => ({ id: ids('i'), t: String(t).trim().slice(0, LIM.item), done: false, parent: o.parent || null, assignee: o.assignee || null, section: o.section || null, doneAt: null, doneBy: null, listId: h.id });
  const sectionFor = (h, t) => { if (!h.autoSort || c.auto.mode('NOTES-SORT') === 'off') return null; const m = SEC.sync(); if (!m) return null; const r = m.sectionOf(t, S.settings.learnedSections || {}); return r.how === 'unknown' || r.how === 'none' ? null : r.section; };
  const run = (id, log, fn) => change(async () => { const h = head(id); if (!guard(h)) return false; const old = c.itemsForEdit(h), r = await fn(h, old); if (r === false || r == null) return false; return r; }, { log: { listId: id, k: log } });
  const oneItem = (old, id) => old.find((x) => x.id === id);
  const noteAdd = async (h, text) => { const lines = String(text).split(/\r?\n/).map((s) => s.replace(/^\s*([-*•]|\d+[.)]|\[ ?\])\s*/, '').trim()).filter(Boolean); if (!lines.length) return false;
      if (h.locked) return c.lockedNote(h, (p) => ({ ...p, html: lines.map((s) => '<div>' + esc(s) + '</div>').join('') + (p.html || '') })); await c.put(h, { html: lines.map((s) => '<div>' + esc(s) + '</div>').join('') + (h.html || '') }); await c.touchHead(h); return lines.length > 1 ? 'Added ' + lines.length + ' lines to ' + h.title : 'Added to the note ' + h.title; };
  const A = {
    // add typed or pasted text: several lines become several items; after = an item id to insert below; text may start with "[ ]" in jot()
    addItems: (id, text, o = {}) => run(id, 'add', async (h, old) => {
      if (h.type === 'note') return noteAdd(h, text); if (h.autoSort) await SEC.get();
      const pasted = String(text).includes('\n') ? parseLines(text, () => ids('i'), LIM.item) : [{ ...newOne(h, String(text).replace(/^\s*(?:[-*•▪◦☐☑✔✓]|\d+[.)]|\[[ xX]?\])\s*/, ''), o), parent: o.parent || null }];
      const room = Math.max(0, LIM.items - old.length); const add = pasted.filter((x) => x.t).slice(0, room); if (!add.length) return why(room ? 'There was nothing to add.' : 'This list is full (' + LIM.items + ' items).');
      const who = !o.assignee && add.length === 1 && h.space !== 'me' && c.auto.mode('NOTES-WHO') === 'do' ? (api.suggestWho(id, add[0].t) || {}).who : null;
      const made = add.map((x) => ({ ...newOne(h, x.t, { assignee: o.assignee || who, section: sectionFor(h, x.t) }), id: x.id || ids('i'), parent: x.parent || o.parent || null }));
      let next; if (o.after) { next = old.slice(); const at = next.findIndex((x) => x.id === o.after); let first = LST.insertAfter(old, o.after, made[0]); if (!first) first = old.concat(made[0]); next = first; for (const m of made.slice(1)) { const prev = next.findIndex((x) => x.id === made[made.indexOf(m) - 1].id); next.splice(prev + 1, 0, m); } void at; } else next = LST.regroup(old.concat(made));
      await persist(h, old, next); return add.length > 1 ? 'Added ' + add.length + ' items to ' + h.title : 'Added ' + quote(made[0].t) + ' to ' + h.title;
    }),
    tick: (id, itemId) => run(id, 'tick', async (h, old) => {
      const r = LST.toggle(old, itemId); if (!r) return false; const was = new Map(old.map((x) => [x.id, x.done])), t = nowIso();
      const next = r.items.map((x) => (!!x.done !== !!was.get(x.id) ? { ...x, doneAt: x.done ? t : null, doneBy: x.done ? me() : null } : x)); await persist(h, old, next, { touch: false });
      const it = oneItem(old, itemId); if (r.finished) { emit('checklist.changed', { ref: id }); await c.auto.onFinished(h).catch(() => {}); } return (r.done ? 'Ticked ' : 'Unticked ') + quote(it.t) + (r.finished ? ' · all done' : '');
    }),
    untickAll: (id) => run(id, 'reset', async (h, old) => { if (!old.some((x) => x.done)) return why('Nothing is ticked.'); await persist(h, old, LST.reset(old), { touch: false }); return 'Unticked everything on ' + h.title; }),
    clearTicked: (id) => run(id, 'clear', async (h, old) => { const r = LST.clearTicked(old); if (!r) return why('Nothing is ticked.'); await persist(h, old, r.items); return 'Cleared ' + r.n + ' ticked ' + (r.n === 1 ? 'item' : 'items'); }),
    editItem: (id, itemId, text) => run(id, 'edit', async (h, old) => { const n = LST.editText(old, itemId, text); if (!n) return false; await persist(h, old, n, { touch: false }); return 'Saved ' + quote(String(text).trim()); }),
    deleteItem: (id, itemId) => run(id, 'delete', async (h, old) => { const it = oneItem(old, itemId), n = LST.delItem(old, itemId); if (!n) return false; await persist(h, old, LST.regroup(LST.resync(n))); return 'Deleted ' + quote(it.t); }),
    indent: (id, itemId) => run(id, 'indent', async (h, old) => { const n = LST.indent(old, itemId); if (!n) return why('This item cannot go under the one above.'); await persist(h, old, n, { touch: false }); return 'Made a sub-item'; }),
    outdent: (id, itemId) => run(id, 'outdent', async (h, old) => { const n = LST.outdent(old, itemId); if (!n) return false; await persist(h, old, n, { touch: false }); return 'Moved out of its group'; }),
    // earlier / later: the menu action that replaces the drag handle and the arrow buttons (usable with a screen reader)
    moveItem: (id, itemId, dir) => run(id, 'move', async (h, old) => { const n = LST.move(old, itemId, dir); if (!n) return why(dir < 0 ? 'It is already first.' : 'It is already last.'); await persist(h, old, n, { touch: false }); return dir < 0 ? 'Moved up one' : 'Moved down one'; }),
    dropOn: (id, fromId, toId) => run(id, 'move', async (h, old) => { const n = LST.dropOn(old, fromId, toId); if (!n) return false; await persist(h, old, n, { touch: false }); return 'Moved'; }),
    assign: (id, itemId, who) => run(id, 'assign', async (h, old) => { const it = oneItem(old, itemId); if (!it) return false; if (h.space === 'me') return why('Only a shared list can give items to someone.'); const w = who === undefined ? nextAssignee(it.assignee, c.people().map((p) => p.id)) : who; await persist(h, old, old.map((x) => (x.id === itemId ? { ...x, assignee: w || null } : x)), { touch: false }); return w ? quote(it.t) + ' is for ' + ((c.people().find((p) => p.id === w) || {}).name || 'them') : 'No one is assigned to ' + quote(it.t); }),
    // a person fixes an item's section; it is remembered, so next time it is right
    setSection: (id, itemId, section) => run(id, 'section', async (h, old) => { const it = oneItem(old, itemId); if (!it) return false; await persist(h, old, old.map((x) => (x.id === itemId ? { ...x, section: section || null } : x)), { touch: false });
      if (S.settings.learn && section) await c.settingsSave({ learnedSections: (await SEC.get()).learnFrom(S.settings.learnedSections || {}, it.t, section) }); return quote(it.t) + ' goes in ' + (section || 'Other'); }),
    // put every item with no section into its section by the word table (and the learned fixes); returns what stays unknown
    sortNow: (id) => run(id, 'sort', async (h, old) => { const SM = await SEC.get(), next = old.map((x) => { if (x.section) return x; const r = SM.sectionOf(x.t, S.settings.learnedSections || {}); return r.how === 'unknown' || r.how === 'none' ? x : { ...x, section: r.section }; }); const n = next.filter((x, i) => x.section !== old[i].section).length; if (!n) return why('Everything already has a section.'); await persist(h, old, next, { touch: false }); return 'Sorted ' + n + ' ' + (n === 1 ? 'item' : 'items') + ' into sections'; }),
    // the one field under every widget: "[ ] name" makes a checklist, several lines become several items, a sentence like "add milk to the shopping list" is understood
    jot: async (id, text) => {
      const t = String(text || '').trim(); if (!t) return null; const j = jotChecklist(t); if (j) return api.newList({ title: j.title, items: j.items });
      const h = head(id), cmd = !String(t).includes('\n') ? parseCommand(t, c.liveHeads()) : null;
      if (cmd && cmd.action === 'add' && cmd.items.length && (cmd.list || (cmd.create && !(h && h.type === 'note')))) return api.runCommand(t); return A.addItems(id, t);
    },
    // a note's lines go on top as new lines (the live behaviour of the Jot field on a note)
    addToNote: (id, text) => change(async () => { const h = head(id); if (!guard(h)) return false; return noteAdd(h, text); }, { log: { listId: id, k: 'add' } }),
  };
  c.persist = persist; c.canWrite = canWrite; c.guard = guard;
  return A;
}
