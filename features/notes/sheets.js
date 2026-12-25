// The three approved sheets: the note sheet (checklist and note), All notes and lists, and New. Markup follows design/widgets/notes.html; every control carries data-act="nt.<name>|…".
import { ic, esc, btn, seg, chip } from './html2.js';
import { colOf, COLS, counts, kidsOf, summary } from './model.js';
import { dueShort } from '../../engines/notes/dates.js';
import { STARTERS, describeStarter } from '../../engines/notes/starters.js';
import { REMIND } from '../../engines/notes/config.js';
import { tick } from './views.js';
import { sanitize } from './dom.js';
import { drawingSvg, money } from './sheets4.js';

const close = '<button type="button" class="icon-btn" data-act="nt.close" aria-label="Close">' + ic('x') + '</button>';
const shareLine = (V, L) => (L.locked ? ic('lock') + 'Locked, only you' : L.share === 'both' ? ic('users') + (L.space === 'household' ? (V.partner ? 'Shared with ' + esc(V.partner.name) : 'Shared with your household') : 'Shared in a group') : ic('lock') + 'Only you');
const draftRow = (L, x) => `<li class="nt-it editing${x.parent ? ' sub' : ''}" data-i="draft"><div class="nt-row nt-draft"><div class="nt-edit-wrap"><input class="input nt-edit" data-chg="nt.draft|${L.id}|${x.id}" data-in="nt.typing" data-key="draft" aria-label="New item" placeholder="New item" autocomplete="off" enterkeyhint="next" maxlength="400"></div></div></li>`;
// a small photo and the price of an item, after its words
const extras = (x) => (x.pic ? `<img class="nt-pic" src="${esc(x.pic)}" alt="" loading="lazy" width="36" height="36">` : '') + (x.price != null ? `<span class="nt-price">${money(x.price)}</span>` : '');
const sum = (L) => { const t = L.kind === 'check' ? L.engineTotals : null; return t ? `Total ${money(t.total)}, ${money(t.left)} left to buy` : ''; };
// a sub-item can go inside the sub-item above it (a third level, gap 10) when it has none inside it
const deeper = (L, x, hasK) => { if (hasK) return false; const up = L.items.find((y) => y.id === x.parent); if (!up || up.parent) return false; const k = L.items.indexOf(x); return L.items.slice(0, k).some((y) => y.parent === x.parent); };
const level = (L, x) => { if (!x.parent) return ''; const up = L.items.find((y) => y.id === x.parent); return up && up.parent ? ' sub sub2' : ' sub'; };
function item(V, L, x, S) {
  const ed = S.edit === x.id, hasK = L.kidSet ? L.kidSet.has(x.id) : kidsOf(L, x.id).length, sh = L.share === 'both', i = x._i != null ? x._i : L.items.indexOf(x), w = L.canWrite;
  if (S.theirs) return `<li class="nt-it${level(L, x)}${x.done ? ' done' : ''}"><div class="nt-row">${tick(V, L, x)}<span class="nt-txt"><span class="tt">${esc(x.t)}</span></span></div></li>`;
  const who = sh && x.assignee && !ed ? `<button type="button" class="nt-who" data-act="nt.who|${L.id}|${x.id}" aria-label="${esc(x.t)} is for ${esc(V.nameOf(x.assignee))}. Change"><span class="avatar ${V.people[1] && x.assignee === V.people[1].id ? 'avatar--2' : ''}">${esc(V.initial(x.assignee))}</span></button>` : '';
  const txt = ed ? `<div class="nt-edit-wrap"><input class="input nt-edit" data-chg="nt.item|${L.id}|${x.id}" data-in="nt.typing" data-key="edit" value="${esc(x.t)}" aria-label="Edit item" autocomplete="off" enterkeyhint="done" maxlength="400"></div><button type="button" class="icon-btn icon-btn--filled nt-ok" data-act="nt.idone" aria-label="Done editing">${ic('check')}</button>` : `<button type="button" class="nt-txt" data-act="nt.edit|${L.id}|${x.id}" aria-label="Edit ${esc(x.t)}"><span class="tt">${esc(x.t)}</span></button>${extras(x)}`;
  const bar = ed ? `<div class="nt-bar">${sh ? `<div class="nt-for" role="radiogroup" aria-label="Who it is for">${[{ id: '', name: 'No one' }, ...V.people].map((p) => chip(`whoset|${L.id}|${x.id}|${p.id}`, (p.id ? `<span class="avatar nw-av ${V.people[1] && p.id === V.people[1].id ? 'avatar--2' : ''}">${esc(V.initial(p.id))}</span>` : '') + esc(p.name), (x.assignee || '') === p.id)).join('')}</div>` : ''}<div class="wrow2">${x.parent ? btn(`outdent|${L.id}|${x.id}`, 'Outdent', 'btn--neutral', 'outdent') + (deeper(L, x, hasK) ? btn(`indent|${L.id}|${x.id}`, 'Indent', 'btn--neutral', 'indent') : '') : btn(`indent|${L.id}|${x.id}`, 'Indent', 'btn--neutral', 'indent', i === 0 || hasK ? ' disabled' : '')}${btn(`move|${L.id}|${x.id}|-1`, 'Move earlier', 'btn--neutral', '', i === 0 ? ' disabled' : '')}${btn(`move|${L.id}|${x.id}|1`, 'Move later', 'btn--neutral', '', i === L.items.length - 1 ? ' disabled' : '')}${btn(`itask|${L.id}|${x.id}`, 'Make a task', 'btn--neutral', 'square-check-big')}${btn(`ipic|${L.id}|${x.id}`, 'Price and photo', 'btn--neutral', 'camera')}${L.shopping || L.autoSort ? btn(`section|${L.id}|${x.id}`, esc(x.section || 'Section'), 'btn--neutral', 'layers') : ''}<button type="button" class="icon-btn nt-delb" data-act="nt.idel|${L.id}|${x.id}" aria-label="Delete ${esc(x.t)}">${ic('trash-2')}</button></div></div>` : '';
  return `<li class="nt-it${level(L, x)}${x.done ? ' done' : ''}${ed ? ' editing' : ''}" data-i="${i}"><div class="nt-del" aria-hidden="true">${ic('trash-2')}Delete</div><div class="nt-row" data-swipe="${L.id}|${x.id}"><button type="button" class="nt-grip" data-act="nt.edit|${L.id}|${x.id}" aria-label="Reorder or change ${esc(x.t)}">${ic('grip-vertical')}</button>${tick(V, L, x)}${txt}${who}</div>${bar}</li>`;
  void w;
}
// The rows of a long list are not part of the sheet's HTML: live.js draws them into the empty <ul> a slice at a time (no long task, every row ends up in the page).
// A row's icons point at symbols that are in the sheet itself: hundreds of rows pointing at the sprite file made the phone read that file again and again (a long task per slice).
const DOTS = [[9, 12], [9, 5], [9, 19], [15, 12], [15, 5], [15, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1"/>`).join('');
const SYM = { minus: '<path d="M5 12h14"/>', check: '<path d="M5.5 12.5l4 4L18.5 7.5"/>', 'grip-vertical': DOTS, 'trash-2': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>' };
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(SYM).map(([n, d]) => `<symbol id="nts-${n}" viewBox="0 0 24 24">${d}</symbol>`).join('')}</svg>`;
const local = (html) => html.replace(/href="[^"]*#i-(check|minus|grip-vertical|trash-2)"/g, 'href="#nts-$1"');
export const UL = (id) => `${DEFS}<ul class="nt-items" role="list" data-list="${id}"></ul>`;
function keyed(list, V, L, S) {
  const out = [], seen = new Map();
  for (const x of list) {
    if (x.sec) { const n = (seen.get(x.sec) || 0) + 1; seen.set(x.sec, n); out.push({ k: 'sec:' + x.sec + ':' + n, html: () => `<li class="nt-shelf"><p class="nw-sec">${esc(x.sec)}</p></li>` }); continue; }
    out.push({ k: x.id, html: () => local(item(V, L, x, S)) }); if (S.draft === x.id) out.push({ k: 'draft', html: () => draftRow(L, x) });
  }
  return out;
}
// the rows in the order the person chose for ticked items (Stay, Sink, Hide), with shelf names on a sorted shopping list
function rowsFor(V, L, S) {
  const at = new Map(L.items.map((y) => [y.id, y])), rows = [];
  for (const r of V.engine.rowsOf(L.id)) { if (r.kind === 'section') rows.push({ sec: r.name }); else { const y = at.get((r.item || r.it).id); if (y) rows.push(y); } }
  if (S.showHidden || S.edit) { const have = new Set(rows.map((y) => y.id)); for (const y of L.items) if (!have.has(y.id) && (S.showHidden || y.id === S.edit)) rows.push(y); }
  return rows;
}
const hiddenLine = (n, S) => `<div class="wrow2 nt-hid"><span class="nt-empty">${n} ticked hidden</span>${btn('showhid', S.showHidden ? 'Hide' : 'Show', 'btn--plain')}</div>`;
export const rowKeys = (V, L, S) => keyed(rowsFor(V, L, S), V, L, S);
export { hiddenLine };
export function lookBlock(L, S, isC) {
  let h = '';
  h += `<p class="sh-sub">Colour</p>${colours(L.col, 'col|' + L.id, isC ? 'List colour' : 'Note colour')}`;
  h += `<p class="sh-sub">Tags</p><div class="chips">${L.tags.map((t) => `<button type="button" class="chip" data-act="nt.untag|${L.id}|${esc(t)}" aria-label="Remove tag ${esc(t)}">#${esc(t)} ${ic('x', 'icon--s')}</button>`).join('')}<form class="nt-tagf" data-form="nt.tag|${L.id}"><input class="input mini-input" name="q" data-key="tag" placeholder="Add a tag" aria-label="Add a tag" autocomplete="off" maxlength="24"></form>${(S.sug || []).map((t) => `<button type="button" class="chip" data-act="nt.tagsug|${L.id}|${esc(t)}">+ #${esc(t)}</button>`).join('')}</div>`;
  return h;
}
export function dueBlock(V, L) {
  let h = '';
  const pre = V.engine.duePresets(), custom = L.due && !pre.some((p) => p[0] === L.due);
  h += `<p class="sh-sub">Due</p><div class="chips nt-due" role="radiogroup" aria-label="Due date">${pre.map((p) => chip(`due|${L.id}|${p[0]}`, esc(p[1]), L.due === p[0])).join('')}${chip('pickdate|' + L.id, ic('calendar-days', 'icon--s') + (custom ? esc(dueShort(L.due, V.today)) : 'Pick a date'), !!custom)}<input type="date" class="nt-date" tabindex="-1" aria-hidden="true" data-chg="nt.duedate|${L.id}" value="${esc(L.due || '')}"></div>`;
  h += `<p class="sh-sub">Remind me</p><div class="chips" role="radiogroup" aria-label="Reminder">${REMIND.map((p) => chip(`rem|${L.id}|${p[0]}`, esc(p[1]), (L.due ? L.rem : 'off') === p[0], !L.due && p[0] !== 'off' ? ' disabled' : '')).join('')}</div>`
    + (L.due && L.rem !== 'off' ? `<div class="field"><label class="field-label" for="nt-rat-${esc(L.id)}">At</label><input class="input" id="nt-rat-${esc(L.id)}" type="time" value="${esc((L.rec && L.rec.remindAt) || '09:00')}" data-chg="nt.remat|${esc(L.id)}"${L.canWrite === false ? ' disabled' : ''}></div>` : '');
  return h;
}
export function noteSheet(V, S) {
  const L = V.by.get(S.id); if (!L) return { t: 'Note', b: '<p class="nt-empty">That list is gone.</p>' };
  const isC = L.kind === 'check', c = isC ? counts(L) : null, ro = !L.canWrite;
  // the other person's list (Switch person), or a group list you may only look at: to read (and to tick when they gave edit access); nothing that changes it is offered
  if (L.theirs || (!L.canWrite && !L.sealed)) return { rows: isC ? keyed(L.items, V, L, { theirs: true }) : null, t: L.theirs ? V.nameOf(L.theirs) + '’s ' + (isC ? 'list' : 'note') : isC ? 'Checklist' : 'Note', b: `<div class="sheet-body"><h4 class="nt-theirs">${esc(L.n)}</h4>${L.canTick ? '' : '<p class="nt-foot">View only</p>'}${isC ? (L.items.length ? UL(L.id) : '<p class="nt-empty">No items yet</p>') : `<div class="nt-ed" style="--nb:${colOf(L)[2]}">${sanitize(L.html)}</div>`}${L.theirs ? '' : btn('sheet|share|' + L.id, 'Who can see it', 'btn--neutral', 'users')}</div>` };
  if (L.sealed) return { t: 'Locked', head: '', b: `<div class="sheet-body"><p class="nt-empty">${ic('lock')} Locked</p>${btn('unlock|' + L.id, 'Unlock', 'btn--primary', 'lock')}${btn('sheet|share|' + L.id, 'Who can see it', 'btn--neutral', 'users')}<div class="wrow2 nt-end"><button type="button" class="btn btn--s btn--danger" data-act="nt.del|${L.id}">${ic('trash-2', 'icon--s')}Delete</button></div></div>` };
  let h = `<div class="sheet-body" style="padding-bottom:0"><input class="input nt-title" data-in="nt.title|${L.id}" data-key="title" value="${esc(L.n)}" placeholder="Untitled" aria-label="Name of this ${isC ? 'list' : 'note'}" autocomplete="off" enterkeyhint="done" maxlength="120"${ro ? ' disabled' : ''}></div><p class="nt-meta"><span class="m">${shareLine(V, L)}</span>${L.due ? ` · <span class="m">${ic('bell')}Due ${esc(dueShort(L.due, V.today))}${L.rem !== 'off' ? ', reminder on' : ''}</span>` : ''}${L.ago ? ` · <span class="m">${esc(L.ago)}</span>` : ''}${L.archived ? ' · <span class="m">Archived</span>' : ''}${ro ? ' · <span class="m">View only</span>' : ''}</p><div class="sheet-body">`;
  h += seg('Kind', [['check', 'Checklist', 'list-checks'], ['note', 'Note', 'notebook-pen']], L.kind, 'kind|' + L.id);
  let list = null;
  if (isC) {
    L.engineTotals = V.engine.totals(L.id);
    h += c.n ? `<div class="nt-prog"><div class="bar"><span style="--v:${c.pct}%"></span></div><span>${c.d} of ${c.n} ticked</span></div>` : '';
    h += `<p class="nt-foot nt-total"${L.engineTotals ? '' : ' hidden'}>${sum(L)}</p>`;
    if (!L.kidSet) L.kidSet = new Set(L.items.filter((y) => y.parent).map((y) => y.parent)); L.items.forEach((y, k) => { y._i = k; });
    const mode = L.hide || 'sink';
    list = keyed(rowsFor(V, L, S), V, L, S);
    h += UL(L.id) + (L.items.length ? '' : '<p class="nt-empty">No items yet</p>');
    const hid = mode === 'hide' ? V.engine.hiddenCount(L.id) : 0; if (hid) h += hiddenLine(hid, S);
    h += `<form class="nt-add" data-form="nt.additem|${L.id}"><div class="input-wrap"><input class="input" name="q" data-key="add" data-in="nt.sug|${L.id}" autocomplete="off" enterkeyhint="done" placeholder="Add an item, or paste a list" aria-label="Add an item; paste a list to add many"${ro ? ' disabled' : ''}></div>${micBtn('Say an item', ro)}<button class="icon-btn icon-btn--filled" type="submit" aria-label="Add"${ro ? ' disabled' : ''}>${ic('plus')}</button></form><div class="nt-sugs" data-sug hidden></div>`;
    if (S.who) h += `<p class="nt-foot">${esc(S.who)}</p>`;
    if (S.whoSug) h += `<div class="chips" role="group" aria-label="Who does this?"><button type="button" class="chip" data-act="nt.whogive|${S.whoSug.list}|${S.whoSug.item}|${S.whoSug.who}">${ic('user', 'icon--s')}Give it to ${esc(S.whoSug.name)}</button><button type="button" class="chip" data-act="nt.whono">No</button></div>`;
    h += `<div class="wrow2">${btn('untick|' + L.id, 'Untick all', 'btn--neutral', 'refresh-cw', c.ticked ? '' : ' disabled')}${btn('clear|' + L.id, 'Clear ticked', 'btn--neutral', '', c.ticked ? '' : ' disabled')}${btn('sort|' + L.id, 'Sort by shelf', 'btn--neutral', 'layers')}${ro ? '' : btn('recipe|' + L.id, 'Add from a recipe', 'btn--neutral', 'copy-plus')}${L.shopping && c.ticked ? btn('stock|' + L.id, 'Add ticked to Grocery stock', 'btn--neutral', 'package') : ''}</div>`;
    h += `<p class="sh-sub">Ticked items</p>${seg('Ticked items', [['keep', 'Stay'], ['sink', 'Sink'], ['hide', 'Hide']], L.hide || 'sink', 'hide|' + L.id)}`;
  } else {
    h += `<div class="nt-edbox"><div class="nt-fmtbar"><div class="nt-tools" role="toolbar" aria-label="Formatting">${[['bold', 'Bold', 'bold'], ['italic', 'Italic', 'italic'], ['underline', 'Underline', 'underline'], ['sep'], ['insertUnorderedList', 'Bulleted list', 'list'], ['insertOrderedList', 'Numbered list', 'list-ordered'], ['checklist', 'Checklist', 'list-checks']].map((b) => (b[0] === 'sep' ? '<span class="sep" aria-hidden="true"></span>' : `<button type="button" class="icon-btn" data-fmt="${b[0]}" aria-label="${b[1]}">${ic(b[2])}</button>`)).join('')}</div>`;
    h += `<div class="wrow2"><div class="select-wrap input-wrap"><select class="input select" data-chg="nt.textstyle" aria-label="Text style">${[['', 'Text style'], ['h1', 'Title'], ['h2', 'Heading'], ['h3', 'Subheading'], ['div', 'Body']].map((o) => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>${ic('chevron-down', 'icon--s chev')}</div><div class="select-wrap input-wrap"><select class="input select" data-chg="nt.table" aria-label="Table">${[['', 'Table'], ['insert', 'Insert a table'], ['row', 'Add a row'], ['col', 'Add a column'], ['delrow', 'Delete this row'], ['delcol', 'Delete this column']].map((o) => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>${ic('chevron-down', 'icon--s chev')}</div><div class="select-wrap input-wrap"><select class="input select" data-chg="nt.font" aria-label="Font">${[['', 'Font'], ['Georgia, serif', 'Serif'], ["'Courier New', monospace", 'Mono'], ["'Caveat', cursive", 'Handwritten'], ["'Comic Sans MS', cursive", 'Casual']].map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('')}</select>${ic('chevron-down', 'icon--s chev')}</div><div class="select-wrap input-wrap"><select class="input select" data-chg="nt.liststyle" aria-label="List style">${[['', 'List style'], ['decimal', '1, 2, 3'], ['lower-alpha', 'a, b, c'], ['upper-roman', 'I, II, III'], ['disc', '• Bullet'], ['circle', '○ Circle'], ['square', '▪ Square']].map((o) => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select>${ic('chevron-down', 'icon--s chev')}</div></div></div>`;
    h += `<div class="nt-ed" contenteditable="${ro ? 'false' : 'true'}" data-ed="${L.id}" data-key="ed" role="textbox" aria-multiline="true" aria-label="Note text" data-note="${colOf(L)[4]}" style="--nb:${colOf(L)[2]}">${L.html}</div></div>`;
  }
  const rec = L.rec || {};
  if (rec.drawing) h += `<button type="button" class="nt-drawbtn" data-act="nt.draw|${L.id}" aria-label="Change the drawing">${drawingSvg(rec.drawing, 'Drawing on ' + L.n)}</button>`;
  h += `<div class="nt-actions">${ro ? '' : btn('draw|' + L.id, rec.drawing ? 'Edit drawing' : 'Draw', 'btn--neutral', 'pencil')}${ro || L.locked ? '' : btn('sheet|voice|' + L.id, rec.voice && rec.voice.length ? 'Voice notes (' + rec.voice.length + ')' : 'Voice note', 'btn--neutral', 'mic')}${ro ? '' : btn('sheet|place|' + L.id, rec.place ? 'At ' + esc(rec.place.name) : 'Remind at a place', 'btn--neutral', 'map-pin')}</div>`;
  if (!L.locked && L.kind === 'note') { const part = (label, l) => (l.length ? `<p class="sh-sub">${label}</p><ul class="list nt-list" role="list">${l.slice(0, 20).map((b) => `<li><button type="button" class="row" data-act="nt.pick|${b.id}"><span class="row-lead">${ic('notebook-pen', 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(b.title || 'Untitled')}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`).join('')}</ul>` : ''); h += part('Linked from', V.engine.backlinks(L.id)) + part('Mentioned in', V.engine.mentions(L.id)); }
  h += lookBlock(L, S, isC);
  h += `<p class="sh-sub">Sharing</p>${L.locked ? '' : seg('Sharing', [['me', 'Only me', 'lock'], ['household', V.partner ? 'Shared with ' + V.partner.name : 'Shared with the household', 'users']], L.space === 'me' || L.space === 'household' ? L.space : '', 'shareset|' + L.id)}<ul class="list nt-list" role="list"><li><button type="button" class="row" data-act="nt.sheet|share|${L.id}"><span class="row-lead">${ic('users', 'icon--s')}</span><span class="row-text"><span class="row-title">${L.space === 'me' || L.space === 'household' ? 'Groups and invites' : 'Shared in a group'}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li></ul>`;
  h += dueBlock(V, L);
  h += `<ul class="list nt-list" role="list"><li><label class="row"><span class="row-text"><span class="row-title">Pin to the top</span></span><input type="checkbox" class="toggle" role="switch" data-act="nt.pin|${L.id}"${L.pin ? ' checked' : ''}></label></li></ul>`;
  h += `<div class="wrow2 nt-end">${btn('task|' + L.id, 'Make a task', 'btn--neutral', 'square-check-big')}${btn('sheet|more|' + L.id, 'More', 'btn--neutral', 'ellipsis')}${L.archived ? btn('unarchive|' + L.id, 'Restore', 'btn--neutral', 'rotate-ccw') : btn('archive|' + L.id, 'Archive', 'btn--neutral', 'archive')}<button type="button" class="btn btn--s btn--danger" data-act="nt.del|${L.id}">${ic('trash-2', 'icon--s')}Delete</button></div></div>`;
  return { t: isC ? 'Checklist' : 'Note', b: h, rows: list };
}
// the first rows are part of the sheet; live.js appends the others in slices (S.rest), so a long history never makes one long task
const FIRST_ROWS = 16;
const later = (S, rows, draw) => { S.rest = rows.length > FIRST_ROWS ? rows.slice(FIRST_ROWS).map((r) => () => draw(r)) : null; return rows.slice(0, FIRST_ROWS).map(draw).join(''); };
function resultRows(V, S) {
  S.rest = null;
  const q = (S.q || '').trim(), tab = S.tab || 'lists'; let rows = [];
  if (tab === 'lists') { if (q) rows = V.engine.search(q).map((r) => ({ id: r.id, n: r.title, kind: r.kind, hit: r.hit, sub: r.kind === 'task' ? 'Task' : null })); else rows = V.lists.map((L) => ({ id: L.id, n: L.n, kind: L.kind === 'note' ? 'note' : 'list', L })); }
  else if (tab === 'arch') rows = V.engine.archived().map((h) => ({ id: h.id, n: h.title, kind: h.type })).filter((r) => !q || r.n.toLowerCase().includes(q.toLowerCase()));
  else rows = V.engine.bin().map((h) => ({ id: h.id, n: h.title, kind: h.type, left: h.left })).filter((r) => !q || (r.n || '').toLowerCase().includes(q.toLowerCase()));
  if (!rows.length) return `<p class="nt-empty">${q ? 'Nothing matches “' + esc(q) + '”.' : tab === 'arch' ? 'Nothing archived.' : tab === 'deleted' ? 'Nothing deleted.' : 'No notes or lists yet.'}</p>`;
  const lead = (r) => `<span class="row-lead">${ic(tab === 'arch' ? 'archive' : tab === 'deleted' ? 'trash-2' : r.kind === 'task' ? 'square-check-big' : r.kind === 'note' ? 'notebook-pen' : 'list-checks', 'icon--s')}</span>`;
  const text = (r) => `<span class="row-text"><span class="row-title">${esc(r.n || 'Untitled')}</span><span class="row-sub">${r.hit ? (r.kind === 'note' ? 'Note: ' : r.kind === 'task' ? 'Task: ' : 'Item: ') + esc(r.hit) : tab === 'lists' ? (r.L ? esc(summary(r.L, V.today)) + ' · ' + (r.L.share === 'both' ? 'Shared' : 'Only you') : r.sub || '') : tab === 'arch' ? 'Archived' : 'Deleted · ' + r.left + ' ' + (r.left === 1 ? 'day' : 'days') + ' left'}</span></span>`;
  if (tab === 'lists') return `<ul class="list" role="list">${later(S, rows, (r) => `<li><button type="button" class="row" data-act="${r.kind === 'task' ? 'nt.gotask|' : 'nt.pick|'}${r.id}">${lead(r)}${text(r)}${r.L && r.L.pin ? `<span class="row-trail" role="img" aria-label="Pinned">${ic('pin')}</span>` : ''}${ic('chevron-right', 'icon--s chev')}</button></li>`)}</ul>`;
  if (tab === 'arch') return `<ul class="list" role="list">${rows.map((r) => `<li><div class="row nt-r2">${lead(r)}${text(r)}<div class="wrow2">${btn('pick|' + r.id, 'Open', 'btn--secondary', '', ` aria-label="Open ${esc(r.n || 'Untitled')}"`)}${btn('unarchive|' + r.id, 'Restore', 'btn--neutral', 'rotate-ccw')}${btn('del|' + r.id, 'Delete', 'btn--plain')}</div></div></li>`).join('')}</ul>`;
  return `<ul class="list" role="list">${rows.map((r) => { const sure = S.confirm === r.id; return `<li><div class="row nt-r2">${lead(r)}${text(r)}<div class="wrow2">${btn('restore|' + r.id, 'Restore', 'btn--secondary', 'rotate-ccw')}${sure ? `<button type="button" class="btn btn--s btn--danger" data-act="nt.forever|${r.id}">${ic('trash-2', 'icon--s')}Delete for good</button>${btn('unconfirm', 'Keep', 'btn--plain')}` : btn('forever|' + r.id, 'Delete forever', 'btn--plain')}</div></div></li>`; }).join('')}</ul>`;
}
export function allSheet(V, S) {
  const n = V.counts, tab = S.tab || 'lists';
  return { t: 'Notes and lists', b: `<div class="sheet-body"><div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" type="search" data-in="nt.q" data-key="q" autocomplete="off" placeholder="Search notes, lists, tasks" aria-label="Search notes, lists, items and tasks" value="${esc(S.q || '')}"></div>${V.switchOn ? seg('Person', V.people.map((p) => [p.id, p.name]), V.who || V.me, 'person') : ''}${seg('Show', [['lists', 'Lists'], ['arch', 'Archive' + (n.archived ? ' ' + n.archived : '')], ['deleted', 'Deleted' + (n.bin ? ' ' + n.bin : '')]], tab, 'tab')}${V.counts.lists + V.counts.notes ? tagBar(V, S) : ''}<div class="nt-res" data-res>${resultRows(V, S)}</div>${tab === 'lists' && !V.who ? `<div class="wrow2">${btn('new', 'New list', 'btn--primary', 'plus')}${btn('new|tpl', 'From a template', 'btn--neutral', 'copy-plus')}</div>` : ''}</div>` };
}
const tagBar = (V, S) => { const ts = V.engine.tags(); return ts.length && (S.tab || 'lists') === 'lists' ? `<div class="chips" role="group" aria-label="Tags">${ts.slice(0, 12).map((t) => `<button type="button" class="chip" aria-pressed="${S.tag === t.tag}" data-act="nt.bytag|${esc(t.tag)}">#${esc(t.tag)} ${t.n}</button>`).join('')}</div>` : ''; };
export function newSheet(V, S) {
  const k = S.kind || 'check', tpl = V.engine.templates();
  return { t: 'New', b: `<div class="sheet-body nt-new"><form class="nt-add" data-form="nt.quick"><div class="input-wrap"><input class="input" name="q" data-key="quick" autocomplete="off" enterkeyhint="done" maxlength="2000" placeholder="Jot a note" aria-label="Jot a new note; start with [ ] for a new checklist"></div>${micBtn('Say a note')}<button class="icon-btn icon-btn--filled" type="submit" aria-label="Save the note">${ic('check')}</button></form>${colours(V.UI.jotCol, 'jcol', 'Colour for the jotted note')}<form data-form="nt.create" class="nt-res">${seg('Kind', [['check', 'Checklist', 'list-checks'], ['note', 'Note', 'notebook-pen']], k, 'nkind')}<div class="field"><label class="field-label" for="nn-name">Name</label><input class="input" id="nn-name" name="q" data-key="newname" autocomplete="off" enterkeyhint="done" maxlength="120" placeholder="${k === 'note' ? 'For example: Recipe ideas' : 'For example: Camping trip'}" value="${esc(S.name || '')}"></div>${seg('Sharing', [['me', 'Only me', 'lock'], ['household', V.partner ? 'Shared with ' + V.partner.name : 'Shared with the household', 'users']], S.share || V.engine.settings().defaultSpace || 'me', 'nshare')}<button class="btn btn--primary btn--block" type="submit">${ic('plus', 'icon--s')}Create ${k === 'note' ? 'note' : 'checklist'}</button></form><div class="wrow2">${btn('trips', 'Pack for a trip', 'btn--neutral', 'calendar-days')}</div><p class="sh-sub" data-tpl>Start from a template</p><ul class="list nt-tpl" role="list">${STARTERS.map((t, i) => tplRow(t.title, 's|' + i, 'Starter', describeStarter(t, 'Starter'))).join('')}${tpl.map((t) => tplRow(t.title, 'y|' + t.id, 'Your template', describeStarter(t, 'Your template'), t.id)).join('')}</ul></div>` };
}
export const micBtn = (label, off) => `<button type="button" class="icon-btn nt-mic" data-act="nt.mic" aria-pressed="false" aria-label="${label}"${off ? ' disabled' : ''}>${ic('mic')}</button>`;
const colours = (cur, act, label) => `<div class="nt-cols" role="radiogroup" aria-label="${label}">${COLS.map((x) => `<button type="button" class="nt-col" role="radio" aria-checked="${(cur || '') === x[0]}" data-act="nt.${act}|${x[0]}" aria-label="${x[1]}" style="--c:${x[2]};--cr:${x[3]}"><span></span></button>`).join('')}</div>`;
const tplRow = (title, a, kind, sub, del) => `<li><div class="row"><span class="row-lead">${ic('copy-plus', 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(title)}</span><span class="row-sub">${esc(sub)}</span></span>${del ? btn('tpldel|' + del, 'Delete', 'btn--plain', '', ` aria-label="Delete the template ${esc(title)}"`) : ''}${btn('tpl|' + a, 'Use', 'btn--secondary', '', ` aria-label="Use ${esc(title)}"`)}</div></li>`;
// Make a task: what, when, how important, whose, notes (what the Hub widget asked)
export function taskSheet(V, S) {
  const L = V.by.get(S.id); if (!L) return { t: 'Make a task', b: '' };
  const today = V.today, pre = V.engine.duePresets().filter((p) => p[0] === today || p[1] === 'Tomorrow'), due = S.due || '', custom = due && !pre.some((p) => p[0] === due);
  const radios = (label, key, opts, cur) => `<p class="sh-sub">${label}</p><div class="chips" role="radiogroup" aria-label="${label}">${opts.map((o) => chip(`tk|${key}|${o[0]}`, esc(o[1]), String(cur) === String(o[0]))).join('')}</div>`;
  const others = V.people.filter((p) => p.id !== V.me);
  const whose = others.length ? radios('Whose', 'who', [['me', 'Just me'], ['both', others.length > 1 ? 'Everyone' : 'Both of us'], ...others.map((p) => [p.id, 'For ' + p.name])], S.who || 'me') : '';
  return { t: 'Make a task', b: `<div class="sheet-body"><form data-form="nt.taskgo" class="nt-res"><div class="field"><label class="field-label" for="tk-t">What</label><input class="input" id="tk-t" name="title" data-in="nt.tktext|title" value="${esc(S.title)}" maxlength="120" autocomplete="off"></div>
    <p class="sh-sub">When</p><div class="chips" role="radiogroup" aria-label="When">${[['', 'No date'], ...pre].map((p) => chip('tk|due|' + p[0], esc(p[1]), due === p[0])).join('')}${chip('pickdate|' + L.id, ic('calendar-days', 'icon--s') + (custom ? esc(dueShort(due, today)) : 'Pick a date'), !!custom)}<input type="date" class="nt-date" tabindex="-1" aria-hidden="true" data-chg="nt.tkdate" value="${esc(due)}"></div>
    ${radios('How important', 'pri', [[0, 'Normal'], [1, 'Low'], [2, 'Important'], [3, 'Urgent']], S.pri || 0)}${whose}
    <div class="field"><label class="field-label" for="tk-n">Notes</label><textarea class="input nt-area" id="tk-n" name="notes" rows="3" maxlength="2000" data-in="nt.tktext|notes">${esc(S.notes)}</textarea></div><button class="btn btn--primary btn--block" type="submit">${ic('plus', 'icon--s')}Add task</button></form></div>` };
}
export { close };
