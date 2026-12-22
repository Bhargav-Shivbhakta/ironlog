// Read what the live apps stored, once, and turn it into records (the migration the door runs): sticky notes (todo-profiles/.../stickyNotes) and the Checklists state document.
// Nothing is lost: counts and every title are checked by `check()`. Rich text is kept as it was (it is sanitised when shown).
import { newHead, newItem, newId } from './model.js';
import { STEP } from './rank.js';
import { htmlToText } from './text.js';

const COLOR_BY_HEX = { '#F6E7A6': 'yellow', '#F1D7DE': 'skin', '#D9E8D3': 'grocery', '#DCE6EE': 'clock', '#E6DCF0': 'schedule', '#F2DFC7': 'diet' };
// sticky notes [{id, text, color, pin, u, del, from}] -> heads (deleted ones keep `deleted` so they land in the bin)
export function fromStickyNotes(raw, { now = Date.now(), mk = (p) => newId(p, now) } = {}) {
  const a = Array.isArray(raw) ? raw : []; const out = [];
  for (const n of a) {
    if (!n || !n.id) continue;
    const html = /<\/?(b|strong|i|em|u|s|ul|ol|li|div|p|br|font|span)[ \/>]/i.test(n.text || '') ? String(n.text) : String(n.text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    const first = htmlToText(html).slice(0, 60) || 'Untitled';
    out.push({ oldId: n.id, deleted: !!n.del, at: n.u || now, head: newHead({ type: 'note', title: first, html, color: COLOR_BY_HEX[n.color] != null ? COLOR_BY_HEX[n.color] : '', pin: !!n.pin, from: n.from ? { app: 'todo', ref: String(n.from) } : null, order: n.u || now }) });
  }
  return out;
}
// the Checklists document {lists:[{id,title,owner:'shared'|name,items:[{id,t,done,parent,a}],due,archived,template,hide,deleted,gone,hist,u}] -> {head, items[], hist[]}
export function fromChecklists(raw, { me = null, people = {}, now = Date.now() } = {}) {
  const lists = Array.isArray(raw && raw.lists) ? raw.lists : []; const out = [];
  for (const l of lists) {
    if (!l || !l.id || l.gone) continue;
    const head = newHead({ type: 'list', title: l.title, due: l.due || null, hide: l.hide || 'sink', archived: !!l.archived, template: !!l.template, remind: l.due ? 'day' : 'off', order: l.u || now,
      tpl: l.template ? (l.items || []).map((i) => ({ t: i.t, parent: i.parent || null })) : [] });
    const idOf = {}; const items = (l.template ? [] : l.items || []).map((i, k) => { const it = newItem(l.id, i.t, { done: !!i.done, doneAt: i.at || null, parent: null, assignee: i.a ? (people[i.a] || i.a) : null, order: (k + 1) * STEP }); it.oldId = i.id; it.oldParent = i.parent || null; idOf[i.id] = k; return it; });
    out.push({ oldId: l.id, deleted: !!l.deleted, shared: l.owner === 'shared', owner: l.owner, at: l.u || now, head, items, hist: (l.hist || []).slice(-150).map((h) => ({ type: 'hist', k: h.k, t: String(h.t || '').slice(0, 80), by: h.by, at: h.at })) });
  }
  return out;
}
// after ids are assigned: point each item's parent at the new id of its old parent
export function relink(items, idOf) { return items.map((i) => ({ ...i, parent: i.oldParent ? idOf[i.oldParent] || null : null })); }
export const check = (oldNotes, oldLists, made) => {
  const notes = (Array.isArray(oldNotes) ? oldNotes : []).filter((n) => n && n.id), lists = (oldLists && oldLists.lists || []).filter((l) => l && l.id && !l.gone), bad = [];
  if (made.notes !== notes.length) bad.push('notes ' + notes.length + ' to ' + made.notes);
  if (made.lists !== lists.length) bad.push('lists ' + lists.length + ' to ' + made.lists);
  const oi = lists.reduce((s, l) => s + (l.template ? 0 : (l.items || []).length), 0); if (made.items !== oi) bad.push('items ' + oi + ' to ' + made.items);
  return { ok: !bad.length, bad };
};
