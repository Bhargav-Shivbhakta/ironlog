// The records of Notes and lists (DATA-MODEL kind `lists`, personal or household): ONE RECORD PER LIST OR NOTE and ONE PER ITEM, so two phones never overwrite each other.
//   head   {type:'list'|'note', title, html, color, pin, tags[], due, remind, hide, shopping, autoSort, reset, lastReset, archived, template, tpl[], attachments[], locked, enc, from, order}
//   item   {type:'item', listId, t, done, doneAt, doneBy, parent, assignee, section, order}
//   hist   {type:'hist', listId, k, t, by, at}   (kept 30 days; "who changed what")
import { cleanFolder } from './folders.js';
import { LIM, DEFAULTS } from './config.js';

const arr = (x) => (Array.isArray(x) ? x : []);
const str = (x, n) => String(x == null ? '' : x).slice(0, n);
let seq = 0;
export const newId = (p, now = Date.now()) => p + now.toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
export const isHead = (r) => r.type === 'list' || r.type === 'note' || (r.type == null && !r.listId);
export const isItem = (r) => r.type === 'item';
export const isHist = (r) => r.type === 'hist';
const slug = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, LIM.tag);
export const cleanTags = (t) => [...new Set(arr(t).map(slug).filter(Boolean))].slice(0, LIM.tags);
// whatever is stored -> the shape the rules work on
export function normalizeHead(r) {
  const h = { ...r }; h.type = r.type === 'note' ? 'note' : 'list'; h.title = str(r.title, LIM.title);
  h.html = r.type === 'note' ? str(r.html, LIM.noteChars) : null; h.color = r.color || ''; h.pin = !!r.pin; h.tags = cleanTags(r.tags);
  h.due = r.due || null; h.remind = ['day', 'before'].includes(r.remind) ? r.remind : 'off'; h.hide = ['keep', 'sink', 'hide'].includes(r.hide) ? r.hide : DEFAULTS.hide;
  h.shopping = !!r.shopping; h.autoSort = r.autoSort != null ? !!r.autoSort : !!r.shopping; h.reset = r.reset && r.reset.freq ? r.reset : null; h.lastReset = r.lastReset || null;
  h.archived = !!r.archived; h.template = !!r.template; h.tpl = arr(r.tpl); h.attachments = arr(r.attachments).slice(0, LIM.attachments); h.locked = !!r.locked; h.enc = r.enc || null;
  h.sections = arr(r.sections); h.order = Number(r.order) || 0; h.circle = r.circle || null; h.from = r.from || null; if (r.remindAt != null) h.remindAt = /^([01]\d|2[0-3]):[0-5]\d$/.test(r.remindAt) ? r.remindAt : null;   // a chosen reminder time (gap 4); only on records that have one
  if (r.folder != null) h.folder = cleanFolder(r.folder);   // only on records that were filed (gap 3): an old record keeps its exact fields
  return h;
}
export function normalizeItem(r) {
  return { ...r, type: 'item', t: str(r.t, LIM.item), done: !!r.done, doneAt: r.doneAt || null, doneBy: r.doneBy || null, parent: r.parent || null, assignee: r.assignee || null, section: r.section || null, order: Number(r.order) || 0 };
}
export const newHead = (o = {}, now = Date.now()) => normalizeHead({ type: 'list', title: 'New checklist', hide: DEFAULTS.hide, ...o, ...(o.title != null ? { title: str(o.title, LIM.title).trim() || (o.type === 'note' ? 'Untitled' : 'New checklist') } : {}), order: o.order != null ? o.order : now });
export const newItem = (listId, t, o = {}) => normalizeItem({ listId, t: String(t).trim(), done: false, ...o });
// what is written to the store for a head or an item (no ids, stamps or private fields)
const STAMPS = new Set(['id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'v', 'owner', 'deleted', 'lastChangeId', 'before', 'space']);
export const clean = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (!STAMPS.has(k) && k[0] !== '_') r[k] = v === undefined ? null : v; return r; };
const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
export const toFields = (old, nw) => { const out = {}; for (const k of new Set([...Object.keys(old), ...Object.keys(nw)])) { if (STAMPS.has(k) || k[0] === '_') continue; if (!same(old[k], nw[k])) out[k] = nw[k] === undefined ? null : nw[k]; } return out; };
// one-line summary of a list or note, as the widget shows it
export function summary(head, items, today, dueShort) {
  const due = head.due && dueShort ? ' · due ' + dueShort(head.due, today) : '';
  if (head.locked) return 'Locked';
  if (head.type === 'note') return (head.space === 'household' || head.shared ? 'Shared note' : 'Note') + due;
  const n = items.filter((i) => !i.parent || !items.some((x) => x.id === i.parent)), u = [];
  n.forEach((t) => { const k = items.filter((x) => x.parent === t.id); if (k.length) u.push(...k); else u.push(t); });
  const left = u.filter((x) => !x.done).length;
  return (!u.length ? 'No items yet' : left ? left + ' left' : 'All ticked') + due;
}
// the sample of a copy that lost nothing (T-30 style): counts and every title equal
export function migrationCheck(oldHeads, newHeads) {
  const bad = []; if (oldHeads.length !== newHeads.length) bad.push('count ' + oldHeads.length + ' to ' + newHeads.length);
  const by = new Map(newHeads.map((h) => [h.title, h])); for (const o of oldHeads) { const n = by.get(o.title); if (!n) { bad.push('missing ' + o.title); continue; } if ((o.items || 0) !== (n.items || 0)) bad.push('items of ' + o.title); }
  return { ok: !bad.length, bad };
}
