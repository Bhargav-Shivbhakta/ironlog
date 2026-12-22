'use strict';
// Notes and lists: the old Hub's sticky notes (todo-profiles/{P}/data/stickyNotes, one person's) and the Checklists document
// (apps/checklist/data/state: personal and shared lists) -> kinds `lists` (the note or list) and `listItems` (one per item), shaped by the
// Notes engine's own one-time move (engines/notes/legacy.js, the code of migrateLegacy). Copy only. Ids come from the old ids, so a second run
// finds what it made. Deleted notes and lists arrive deleted (the Bin). The old list's colour and pin are carried too.
// E = { LG: legacy.js, M: model.js, STEP }.
const path = require('path');
const { pathToFileURL } = require('url');
const { payload, derivedId } = require('./util');
const ROOT = path.join(__dirname, '..', '..');
const esm = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const loadNotes = async () => ({ LG: await esm('engines/notes/legacy.js'), M: await esm('engines/notes/model.js') });

const STICKY = /^todo-profiles\/([^/]+)\/data\/stickyNotes$/, LISTS = 'apps/checklist/data/state';
const safe = (s) => String(s).replace(/[^\w-]/g, '_').slice(0, 60);
const HEX = { '#F6E7A6': 'yellow', '#F1D7DE': 'skin', '#D9E8D3': 'grocery', '#DCE6EE': 'clock', '#E6DCF0': 'schedule', '#F2DFC7': 'diet' };

function convertNotes(docs, ctx, s, E) {
  const H = 'households/' + ctx.hid;
  for (const p of Object.keys(docs)) {
    const m = STICKY.exec(p); if (!m) continue;
    const raw = payload(docs[p]); if (!Array.isArray(raw)) continue;
    const uid = ctx.uidOf(m[1]); if (!uid) { s.report('unknownProfile'); continue; }
    for (const n of raw) {
      if (!n || !n.id) { s.report('noteWithoutId'); continue; }
      const [x] = E.LG.fromStickyNotes([n], { now: 0 });
      s.put('users/' + uid + '/lists/nt-old-' + safe(n.id), uid, uid, Object.assign(E.M.clean(x.head), x.deleted ? { deleted: true } : {}), p + '#' + n.id);
    }
  }
  const doc = payload(docs[LISTS]); if (!doc || !Array.isArray(doc.lists)) return;
  const names = {}; for (const l of doc.lists) for (const i of (l && l.items) || []) if (i && i.a) { const u = ctx.uidOf(i.a); if (!u) s.report('noteAssigneeUnknown'); names[i.a] = u || ''; }
  for (const l of doc.lists) {
    if (!l || !l.id) { s.report('listWithoutId'); continue; }
    if (l.gone) { s.report('listsAlreadyPurged'); continue; }
    const shared = l.owner === 'shared', uid = shared ? null : ctx.uidOf(l.owner);
    if (!shared && !uid) { s.report('unknownProfile'); continue; }
    const items = (l.items || []).filter((i) => i && typeof i === 'object');
    const [x] = E.LG.fromChecklists({ lists: [Object.assign({}, l, { items })] }, { people: names, now: 0 });
    const base = shared ? H : 'users/' + uid, owner = shared ? null : uid, by = uid || ctx.pivot, headId = 'cl-old-' + safe(l.id);
    const head = Object.assign(E.M.clean(x.head), { color: HEX[l.color] || '', pin: !!l.pin }, x.deleted ? { deleted: true } : {});
    s.put(base + '/lists/' + headId, owner, by, head, LISTS + '#' + l.id);
    const taken = new Set(), ids = x.items.map((it, k) => { let id = 'i-old-' + safe(l.id) + '-' + (it.oldId ? safe(it.oldId) : derivedId(l.id, k)); while (taken.has(id)) id += '-' + k; taken.add(id); return id; });
    const idOf = {}; x.items.forEach((it, k) => { if (it.oldId) idOf[it.oldId] = ids[k]; });
    if (x.items.some((it) => it.oldParent && !idOf[it.oldParent])) s.report('listItemParentMissing');
    E.LG.relink(x.items, idOf).forEach((it, k) => {
      const { oldId, oldParent, ...f } = it;                                          // eslint-disable-line no-unused-vars
      const rec = E.M.clean(E.M.normalizeItem(Object.assign(f, { listId: headId, assignee: f.assignee || null })));
      s.put(base + '/listItems/' + ids[k], owner, by, Object.assign(rec, x.deleted ? { deleted: true } : {}), LISTS + '#' + l.id + '/' + k);
    });
  }
}

// Old-side numbers straight from the old documents
function notesOld(docs, ctx) {
  const o = { notes: 0, notesDeleted: 0, lists: 0, listsDeleted: 0, items: 0, ticked: 0 };
  for (const p of Object.keys(docs)) { const m = STICKY.exec(p); if (!m || !ctx.uidOf(m[1])) continue; for (const n of payload(docs[p]) || []) if (n && n.id) o[n.del ? 'notesDeleted' : 'notes']++; }
  for (const l of (payload(docs[LISTS]) || {}).lists || []) {
    if (!l || !l.id || l.gone || (l.owner !== 'shared' && !ctx.uidOf(l.owner))) continue;
    o[l.deleted ? 'listsDeleted' : 'lists']++; if (l.template) continue;
    for (const i of l.items || []) if (i && typeof i === 'object') { o.items++; if (i.done) o.ticked++; }
  }
  return o;
}
function notesNew(out) {
  const o = { notes: 0, notesDeleted: 0, lists: 0, listsDeleted: 0, items: 0, ticked: 0 };
  for (const [p, r] of Object.entries(out)) {
    const m = /^(?:users|households)\/[^/]+\/(lists|listItems)\//.exec(p); if (!m) continue;
    if (m[1] === 'listItems') { o.items++; if (r.done) o.ticked++; } else o[(r.type === 'note' ? 'notes' : 'lists') + (r.deleted ? 'Deleted' : '')]++;
  }
  return o;
}
module.exports = { convertNotes, loadNotes, notesOld, notesNew, STICKY, LISTS };
