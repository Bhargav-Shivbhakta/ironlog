// The Notes laptop page (design/laptop-pages-a.html, the notes-* screens): tabs, a list beside the open checklist or note, grids for notes, templates,
// archive and Recently deleted. It draws from the same model and engine as the phone sheets; the open list or note is live.js's "pane", so ticking, editing,
// dragging, pasting and Undo are the same code. Loaded when #notes is opened at 701 px or wider (laptop-hook.js).
import { ic, esc, btn, seg } from './html2.js';
import { colOf, COLS, counts, summary } from './model.js';
import { noteSheet, rowKeys, hiddenLine, UL, micBtn } from './sheets.js';
import { drawingSvg, money } from './sheets4.js';
import { sanitize } from './dom.js';
import { dueShort } from '../../engines/notes/dates.js';
import { STARTERS, describeStarter } from '../../engines/notes/starters.js';
import { REMIND } from '../../engines/notes/config.js';
import { htmlToText } from '../../engines/notes/text.js';
import { yieldToMain } from '../../core/ui/yield.js';
import { watchEdges } from '../../core/ui/scroll-edges.js';

const TABS = [['all', 'All'], ['lists', 'Checklists'], ['notes', 'Notes'], '|', ['templates', 'Templates'], '|', ['archive', 'Archive'], ['deleted', 'Recently deleted'], '|', ['settings', ic('settings') + '<span class="sr-only">Settings</span>']];     // the gear: Notes settings (Settings v2)
const PANES = ['all', 'lists', 'notes'];
const act = (a, label, icon, cls = '', extra = '') => `<button type="button" class="${cls}" data-act="nt.${a}"${extra}>${icon ? ic(icon, 'icon--s') : ''}${label}</button>`;
const ib = (a, icon, label, extra = '') => `<button type="button" class="icon-btn" data-act="nt.${a}" aria-label="${esc(label)}" title="${esc(label)}"${extra}>${ic(icon)}</button>`;
const empty = (icon, head, text, actions = '') => `<div class="nl-empty"><span class="nl-eic">${ic(icon)}</span><h2>${head}</h2><p>${text}</p>${actions ? `<div class="nl-eacts">${actions}</div>` : ''}</div>`;
const row = (icon, title, sub, actions) => `<li class="nl-row"><span class="nl-ci">${ic(icon, 'icon--s')}</span><span class="nl-tx"><b>${esc(title)}</b><span>${esc(sub)}</span></span><span class="nl-acts">${actions}</span></li>`;

const styles = () => { const rel = 'features/notes/notes-lap.css', built = window.__assets && window.__assets[rel];
  const url = built ? new URL(built, new URL('../../', import.meta.url)).href : new URL('./notes-lap.css', import.meta.url).href;
  let l = document.querySelector(`link[href="${url}"]`);
  if (l && (l.sheet || l.dataset.ready)) return Promise.resolve();
  return new Promise((ok) => { if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.append(l); } const done = () => { l.dataset.ready = '1'; ok(); }; l.addEventListener('load', done); l.addEventListener('error', done); setTimeout(done, 3000); });
};

export function createLaptop(ctx, live) {
  const E = ctx.engine, UI = ctx.UI, L$ = live.ctx;
  const st = { tab: 'all', sel: null, q: '', sure: null };
  let el = null, watchers = [], opening = false;
  const V = () => ctx.V();
  const on = () => !!el;
  const phone = () => typeof window !== 'undefined' && window.innerWidth < 701;          // the phone page: one column, the open note over the list

  // ---- what is listed ----
  const listsFor = (v, tab) => (tab === 'lists' ? v.lists.filter((x) => x.kind === 'check') : tab === 'notes' ? v.lists.filter((x) => x.kind === 'note') : v.lists);
  const archived = () => E.archived();
  const none = (v) => !v.lists.length && !archived().length && !E.bin().length;
  function selected(v) {
    if (st.tab === 'archive') return st.sel && v.by.get(st.sel) && v.by.get(st.sel).archived ? v.by.get(st.sel) : null;
    if (!PANES.includes(st.tab)) return null;
    const list = listsFor(v, st.tab), cur = st.sel && v.by.get(st.sel);
    if (cur && !cur.archived && (st.q || list.some((x) => x.id === cur.id))) return cur;
    if (st.tab === 'notes' && !st.q) return null;
    if (phone()) return null;                                              // a phone opens nothing until a row is tapped
    return list[0] || null;
  }

  // ---- the header and tabs ----
  function chrome(v = V()) {
    if (!el || !v) return;
    const bare = none(v), n = { all: v.lists.length, lists: listsFor(v, 'lists').length, notes: listsFor(v, 'notes').length };
    el.querySelector('.nl-tabs').innerHTML = TABS.map((t) => (t === '|' ? '<span class="nl-dv" aria-hidden="true"></span>' : `<button type="button" role="tab" aria-selected="${t[0] === st.tab}" data-act="nt.laptab|${t[0]}">${t[1]}${!bare && t[0] in n ? ` <span class="n">${n[t[0]]}</span>` : ''}</button>`)).join('');
    watchEdges(el.querySelector('.nl-tabs'), '[aria-selected="true"]', 'notes-tabs');          // the phone row scrolls: fade the end with more, keep the open tab in view
    el.querySelector('.nl-search').hidden = bare;
    el.querySelector('.nl-tools > [data-act="nt.new"]').style.display = v.who ? 'none' : '';   // on the partner's screen nothing that makes a list is offered
    const who = el.querySelector('.nl-who'); who.innerHTML = v.switchOn ? seg('Person', v.people.map((p) => [p.id, p.name]), v.who || v.me, 'person') : '';
  }
  // a change that keeps the editor as it is (a tick, the name being typed): the header, the list and, when another one is now open, the rest
  function side(v) {
    if (!el) return; chrome(v);
    const body = el.querySelector('.nl-body'), P = L$.paneState();
    if (body.dataset.mode !== 'panes' || none(v) || (P && (selected(v) || {}).id !== P.id)) { draw(false, v); return; }
    column(v);
  }
  // ---- the list column ----
  const nli = (v, x, sel) => { const c = colOf(x); return `<li><button type="button" class="nli" data-act="nt.pick|${x.id}" aria-current="${x.id === sel}"><span class="nk"${x.col ? ` style="background:${c[2]}"` : ''}>${ic(x.locked ? 'lock' : x.kind === 'note' ? 'notebook-pen' : 'list-checks', 'icon--s')}</span><span class="tx"><b>${esc(x.n || 'Untitled')}</b><span>${x.ago ? `<time>${esc(x.ago.split(' · ').pop())}</time> ` : ''}${esc(x.archived ? 'Archived' : summary(x, v.today))}</span></span><span class="nf">${x.pin ? `<span role="img" aria-label="Pinned">${ic('pin', 'icon--s')}</span>` : ''}${x.share === 'both' ? `<span role="img" aria-label="Shared">${ic('users', 'icon--s')}</span>` : ''}</span></button></li>`; };
  function results(v, sel) {
    const found = E.search(st.q);
    return found.length ? found.map((r) => `<li><button type="button" class="nli" data-act="nt.${r.kind === 'task' ? 'gotask' : 'pick'}|${r.id}" aria-current="${r.id === sel}"><span class="nk">${ic(r.kind === 'task' ? 'circle-check-big' : r.kind === 'note' ? 'notebook-pen' : 'list-checks', 'icon--s')}</span><span class="tx"><b>${esc(r.title || 'Untitled')}</b><span>${r.hit ? esc((r.kind === 'task' ? 'Task: ' : r.kind === 'note' ? 'Note: ' : 'Item: ') + r.hit) : r.kind === 'task' ? 'Task' : ''}</span></span></button></li>`).join('') : `<li class="nl-none">Nothing matches “${esc(st.q)}”.</li>`;
  }
  function column(v) {
    const col = el.querySelector('.nl-col'); if (!col) return;
    const sel = (selected(v) || {}).id, y = col.scrollTop, f = col.contains(document.activeElement) && document.activeElement.dataset.act;
    let rows;
    if (st.tab === 'archive') rows = archived().map((h) => v.by.get(h.id) || { id: h.id, n: h.title, kind: h.type === 'note' ? 'note' : 'check', archived: true, items: [] }).map((x) => nli(v, x, sel)).join('');
    else if (st.q) rows = results(v, sel);
    else rows = listsFor(v, st.tab).map((x) => nli(v, x, sel)).join('') || '<li class="nl-none">Nothing here yet.</li>';
    const tags = st.tab === 'archive' ? [] : E.tags();
    const html = `<ul role="list">${rows}</ul>${st.q && st.q[0] === '#' && tags.length ? `<div class="chips nl-tags" role="group" aria-label="Tags">${tags.slice(0, 12).map((t) => `<button type="button" class="chip" aria-pressed="${st.q === '#' + t.tag}" data-act="nt.bytag|${esc(t.tag)}">#${esc(t.tag)} ${t.n}</button>`).join('')}</div>` : ''}`;
    if (col.__h !== html) { col.__h = html; col.innerHTML = html; col.scrollTop = y; if (f) { const x = col.querySelector(`[data-act="${CSS.escape(f)}"]`); if (x) x.focus({ preventScroll: true }); } }
  }

  // ---- the editor ----
  const chip = (a, icon, label, soft) => `<button type="button" class="nl-chip${soft ? ' soft' : ''}" data-act="nt.${a}">${ic(icon, 'icon--s')}${esc(label)}</button>`;
  const shareText = (v, L) => (L.locked ? 'Locked, only you' : L.share !== 'both' ? 'Only you' : L.space === 'household' ? (v.partner ? 'Shared with ' + v.partner.name : 'Shared with your household') : 'Shared in a group');
  const chips = (v, L) => { const rec = L.rec || {}; return (L.due ? chip('sheet|due|' + L.id, 'calendar-days', 'Due ' + dueShort(L.due, v.today), true) : chip('sheet|due|' + L.id, 'calendar-days', 'Add a date'))
    + (L.due && L.rem !== 'off' ? chip('sheet|due|' + L.id, 'bell', (REMIND.find((r) => r[0] === L.rem) || [0, 'Reminder on'])[1] + ', ' + ((L.rec && L.rec.remindAt) || '09:00')) : '')
    + (rec.place ? chip('sheet|place|' + L.id, 'map-pin', 'At ' + rec.place.name) : '')
    + (rec.voice && rec.voice.length ? chip('sheet|voice|' + L.id, 'mic', rec.voice.length + (rec.voice.length === 1 ? ' voice note' : ' voice notes')) : '')
    + (L.att ? chip('sheet|attach|' + L.id, 'paperclip', L.att + (L.att === 1 ? ' file' : ' files')) : ''); };
  const drawing = (L) => (L.rec && L.rec.drawing ? `<button type="button" class="nt-drawbtn" data-act="nt.draw|${L.id}" aria-label="Change the drawing">${drawingSvg(L.rec.drawing, 'Drawing on ' + L.n)}</button>` : '');
  function paneHtml(v, L, S) {
    if (L.theirs || L.sealed || !L.canWrite) { const c = noteSheet(v, S); return { b: `<div class="ned-in">${c.b}</div>`, rows: c.rows }; }
    const ro = !L.canWrite, isC = L.kind === 'check', meta = `<p class="nmeta">${isC ? 'Checklist' : 'Note, ' + esc(shareText(v, L).replace(/^./, (x) => x.toLowerCase()))}${L.ago ? ', ' + esc(L.ago.replace(/^E/, 'e')) : ''}${L.archived ? ', archived' : ''}${ro ? ', view only' : ''}</p>`;
    const title = `<input class="ntitle" data-in="nt.title|${L.id}" data-key="title" value="${esc(L.n)}" placeholder="Untitled" aria-label="Name of this ${isC ? 'list' : 'note'}" autocomplete="off" enterkeyhint="done" maxlength="120"${ro ? ' disabled' : ''}>`;
    const tools = `<span class="nl-tb">${ib('lappin|' + L.id, 'pin', L.pin ? 'Unpin' : 'Pin', ` aria-pressed="${L.pin}"`)}${isC ? ib('task|' + L.id, 'circle-check-big', 'Make a task') : ''}${ib('menu|listact|' + L.id, 'ellipsis', isC ? 'List actions' : 'Note actions', ' aria-haspopup="menu"')}</span>`;
    if (isC) {
      const c = counts(L); L.items.forEach((y, k) => { y._i = k; }); if (!L.kidSet) L.kidSet = new Set(L.items.filter((y) => y.parent).map((y) => y.parent));
      const t = E.totals(L.id), hid = (L.hide || 'sink') === 'hide' ? E.hiddenCount(L.id) : 0;
      const h = `<div class="ned-in"><div class="nbar">${chips(v, L)}${chip('sheet|share|' + L.id, L.locked ? 'lock' : 'users', shareText(v, L))}<span class="sp"></span>${tools}</div>${title}${meta}`
        + `<div class="nt-prog"${c.n ? '' : ' hidden'}><div class="bar"><span style="--v:${c.pct}%"></span></div><span>${c.d} of ${c.n} ticked</span></div><p class="nt-foot nt-total"${t ? '' : ' hidden'}>${t ? `Total ${money(t.total)}, ${money(t.left)} left to buy` : ''}</p>`
        + UL(L.id) + (L.items.length ? '' : '<p class="nt-empty">No items yet</p>') + (hid ? hiddenLine(hid, S) : '')
        + `<form class="nt-add" data-form="nt.additem|${L.id}"><div class="input-wrap"><input class="input" name="q" data-key="add" data-in="nt.sug|${L.id}" autocomplete="off" enterkeyhint="done" placeholder="Add an item, or paste a list" aria-label="Add an item; paste a list to add many"${ro ? ' disabled' : ''}></div>${micBtn('Say an item', ro)}<button class="icon-btn icon-btn--filled" type="submit" aria-label="Add"${ro ? ' disabled' : ''}>${ic('plus')}</button></form><div class="nt-sugs" data-sug hidden></div>`
        + (S.who ? `<p class="nt-foot">${esc(S.who)}</p>` : '') + (S.whoSug ? `<div class="chips" role="group" aria-label="Who does this?">${act(`whogive|${S.whoSug.list}|${S.whoSug.item}|${S.whoSug.who}`, 'Give it to ' + esc(S.whoSug.name), 'user', 'chip')}${act('whono', 'No', '', 'chip')}</div>` : '')
        + drawing(L) + '</div>'
        + `<div class="nfoot"><span class="lab">Ticked items</span>${seg('Ticked items', [['keep', 'Stay'], ['sink', 'Sink'], ['hide', 'Hide']], L.hide || 'sink', 'hide|' + L.id)}<span class="sp"></span>${btn('untick|' + L.id, 'Untick all', 'btn--neutral', '', c.ticked ? '' : ' disabled')}${btn('clear|' + L.id, 'Clear ticked', 'btn--neutral', '', c.ticked ? '' : ' disabled')}</div>`;
      return { b: h, rows: rowKeys(v, L, S) };
    }
    const fmt = [['bold', 'Bold', 'bold'], ['italic', 'Italic', 'italic'], ['underline', 'Underline', 'underline'], ['|'], ['insertUnorderedList', 'Bulleted list', 'list'], ['insertOrderedList', 'Numbered list', 'list-ordered'], ['checklist', 'Checklist', 'list-checks']];
    const select = (k, label, opts) => `<span class="select-wrap input-wrap"><select class="input select nl-select" data-chg="nt.${k}" aria-label="${label}"${ro ? ' disabled' : ''}>${opts.map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('')}</select>${ic('chevron-down', 'icon--s chev')}</span>`;
    const links = (label, l) => (l.length ? `<p class="sh-sub">${label}</p><div class="chips">${l.slice(0, 20).map((b) => act('pick|' + b.id, esc(b.title || 'Untitled'), 'notebook-pen', 'chip')).join('')}</div>` : '');
    const partner = v.partner && L.space === 'me' && !L.locked ? btn('sendcopy|' + L.id, 'Send a copy to ' + esc(v.partner.name), 'btn--neutral', 'send') : '';
    const h = `<div class="ned-in ned-note"><div class="nbar"><div class="fmt" role="toolbar" aria-label="Format">${fmt.map((b) => (b[0] === '|' ? '<span class="nl-dv" aria-hidden="true"></span>' : `<button type="button" class="icon-btn" data-fmt="${b[0]}" aria-label="${b[1]}" title="${b[1]}"${ro ? ' disabled' : ''}>${ic(b[2])}</button>`)).join('')}<span class="nl-dv" aria-hidden="true"></span>`
      + select('textstyle', 'Text style', [['', 'Text style'], ['h1', 'Title'], ['h2', 'Heading'], ['h3', 'Subheading'], ['div', 'Body']])
      + select('table', 'Table', [['', 'Table'], ['insert', 'Insert a table'], ['row', 'Add a row'], ['col', 'Add a column'], ['delrow', 'Delete this row'], ['delcol', 'Delete this column']])
      + select('font', 'Font', [['', 'Font'], ['Georgia, serif', 'Serif'], ["'Courier New', monospace", 'Mono'], ["'Caveat', cursive", 'Handwritten'], ["'Comic Sans MS', cursive", 'Casual']])
      + select('liststyle', 'List style', [['', 'List style'], ['decimal', '1, 2, 3'], ['lower-alpha', 'a, b, c'], ['upper-roman', 'I, II, III'], ['disc', '• Bullet'], ['circle', '○ Circle'], ['square', '▪ Square']])
      + `<span class="nl-dv" aria-hidden="true"></span><span class="nl-sw" role="radiogroup" aria-label="Note colour">${COLS.map((x) => `<button type="button" role="radio" aria-checked="${(L.col || '') === x[0]}" data-act="nt.col|${L.id}|${x[0]}" aria-label="${x[1]}" title="${x[1]}" style="--c:${x[2]};--cr:${x[3]}"><span></span></button>`).join('')}</span></div><span class="sp"></span>${tools}</div>`
      + `<div class="paper" data-note="${colOf(L)[4]}"${L.col ? ` style="background:${colOf(L)[2]}"` : ''}>${title}${meta}<div class="nbar nl-chips">${chips(v, L)}</div><div class="nt-ed ntext" contenteditable="${ro ? 'false' : 'true'}" data-ed="${L.id}" data-key="ed" role="textbox" aria-multiline="true" aria-label="Note text">${sanitize(L.html)}</div>${drawing(L)}${L.locked ? '' : links('Linked from', E.backlinks(L.id)) + links('Mentioned in', E.mentions(L.id))}</div></div>`
      + `<div class="nfoot">${btn('task|' + L.id, 'Make a task', 'btn--neutral', 'circle-check-big')}${partner}${btn('sheet|look|' + L.id, 'Tags', 'btn--neutral', 'tag')}<span class="sp"></span>${L.archived ? btn('unarchive|' + L.id, 'Restore', 'btn--neutral', 'rotate-ccw') : btn('archive|' + L.id, 'Archive', 'btn--neutral', 'archive')}${btn('del|' + L.id, 'Delete', 'btn--plain nl-dng', 'trash-2')}</div>`;
    return { b: h, rows: null };
  }
  const busy = () => { const a = document.activeElement, p = el && el.querySelector('.ned-body'); return !!(p && a && p.contains(a) && a.matches('input[data-in],.nt-ed,[data-key="add"],[data-key="edit"],[data-key="draft"],[data-key="tag"]')); };
  async function pane(v, force) {
    const host = el && el.querySelector('.ned'); if (!host) return;
    const body = host.querySelector('.ned-body'), L = selected(v);
    el.toggleAttribute('data-open', !!L);
    if (!L) { L$.paneState(null); body.dataset.id = ''; body.innerHTML = empty(st.q ? 'search' : 'notebook-pen', st.q ? 'Nothing open' : 'Pick something on the left', st.q ? 'Choose a result to read it.' : 'Choose a note or a list to read it.'); return; }
    const fresh = body.dataset.id !== L.id; L$.pane(host, body);
    let S = L$.paneState(); if (!S || S.id !== L.id) S = L$.paneState({ id: L.id });
    host.setAttribute('aria-label', L.n || 'Untitled');
    if (!force && !fresh && busy()) return;
    if (fresh) { body.replaceChildren(); body.dataset.id = L.id; body.scrollTop = 0; }
    await L$.drawPane(v, paneHtml(v, L, S));
  }

  // ---- the body, by tab ----
  function preview(x) { if (x.locked) return `${ic('lock', 'icon--s')} Locked`; const t = x.kind === 'note' ? htmlToText(x.html || '') : x.items.map((i) => i.t).join(', '); return esc(t.replace(/\s+/g, ' ').trim().slice(0, 120) || 'Empty'); }
  function grid(v) { const notes = listsFor(v, 'notes'); return notes.length ? `<div class="ngrid">${notes.map((x) => `<button type="button" class="ncard" data-act="nt.pick|${x.id}" data-note="${colOf(x)[4]}"${x.col ? ` style="background:${colOf(x)[2]}"` : ''}><b>${esc(x.n || 'Untitled')}</b><p>${preview(x)}</p><span>${esc((x.ago || '').split(' · ').pop())}${x.share === 'both' ? ', shared' : ''}${x.pin ? ', pinned' : ''}</span></button>`).join('')}</div>` : empty('notebook-pen', 'No notes yet', 'A note keeps text, a drawing or a voice note.', v.who ? '' : act('new', 'New note', 'plus', 'btn btn--primary')); }
  function templates(v) {
    const mine = E.templates();
    return `<div class="nl-cols2"><section><h2 class="nl-hh">Your templates</h2>${mine.length ? `<ul role="list">${mine.map((t) => row('layers', t.title, describeStarter(t, 'Your template'), (v.who ? '' : btn('tpl|y|' + t.id, 'Use', 'btn--neutral', '', ` aria-label="Use ${esc(t.title)}"`)) + btn('laptpldel|' + t.id, 'Delete', 'btn--plain nl-dng', '', ` aria-label="Delete the template ${esc(t.title)}"`))).join('')}</ul>` : '<p class="nl-none">None yet. Save a checklist as a template from its menu.</p>'}</section>`
      + `<section><h2 class="nl-hh">Starters</h2><ul role="list">${STARTERS.map((t, i) => row('list-checks', t.title, describeStarter(t, 'Starter'), v.who ? '' : btn('tpl|s|' + i, 'Use', 'btn--neutral', '', ` aria-label="Use ${esc(t.title)}"`))).join('')}</ul></section></div>`;
  }
  const match = (title) => !st.q || String(title || '').toLowerCase().includes(st.q.toLowerCase());
  function archiveRows() {
    const a = archived().filter((h) => match(h.title));
    return a.length ? `<div class="nl-cols"><ul role="list">${a.map((h) => row('archive', h.title || 'Untitled', h.type === 'note' ? 'Note' : 'Checklist', btn('pick|' + h.id, 'Open', 'btn--neutral', '', ` aria-label="Open ${esc(h.title || 'Untitled')}"`) + btn('unarchive|' + h.id, 'Restore', 'btn--neutral') + btn('del|' + h.id, 'Delete', 'btn--plain nl-dng'))).join('')}</ul></div>` : empty('archive', st.q ? 'Nothing matches' : 'Nothing archived', 'Archived lists and notes wait here.');
  }
  function deletedRows() {
    const all = E.bin(), a = all.filter((h) => match(h.title));
    if (!all.length) return empty('trash-2', 'Nothing deleted', 'Deleted lists and notes are kept for 30 days.');
    return `<div class="nl-cols"><div><div class="nl-settle"><span class="nl-ci">${ic('trash-2', 'icon--s')}</span><span class="nl-tx"><b>Kept for 30 days</b><span>Then they are gone for good</span></span>${st.sure === '*' ? `${btn('lapempty', 'Delete all for good', 'btn--plain nl-dng')}${btn('lapkeep', 'Keep them', 'btn--neutral')}` : btn('lapempty', 'Empty now', 'btn--neutral')}</div>`
      + `<ul role="list">${a.map((h) => row(h.type === 'note' ? 'notebook-pen' : 'list-checks', h.title || 'Untitled', `${h.type === 'note' ? 'Note' : 'Checklist'}, ${h.left} ${h.left === 1 ? 'day' : 'days'} left`, btn('restore|' + h.id, 'Restore', 'btn--neutral') + (st.sure === h.id ? btn('lapforever|' + h.id, 'Delete for good', 'btn--plain nl-dng') + btn('lapkeep', 'Keep', 'btn--neutral') : btn('lapforever|' + h.id, 'Delete forever', 'btn--plain nl-dng')))).join('')}</ul></div></div>`;
  }
  async function draw(force = false, v = V()) {
    if (!el || !v) return;
    chrome(v);
    const body = el.querySelector('.nl-body');
    if (st.tab === 'settings') { if (body.dataset.mode !== 'settings') { body.dataset.mode = 'settings'; body.innerHTML = '<div data-sv-tab="notes"></div>'; } return; }          // Settings › Notes in the tab
    const mode = st.tab === 'templates' ? 'templates' : st.tab === 'deleted' ? 'deleted' : st.tab === 'archive' ? (selected(v) ? 'panes' : 'archive') : none(v) ? 'empty' : st.tab === 'notes' && !st.q && !selected(v) ? 'grid' : 'panes';
    if (mode === 'panes') {
      if (body.dataset.mode !== 'panes') { body.dataset.mode = 'panes'; body.innerHTML = '<div class="npanes"><nav class="nl-col" aria-label="Notes and lists"></nav><article class="ned" data-nt-host data-app="notes"><h3 class="sr-only">Editor</h3><button type="button" class="btn btn--plain btn--s nl-phback" data-act="nt.lapdesel">' + ic('chevron-left', 'icon--s') + 'All notes</button><div class="ned-body"></div></article></div>'; }
      column(v); await pane(v, force); return;
    }
    L$.paneState(null); el.removeAttribute('data-open');
    const html = mode === 'templates' ? templates(v) : mode === 'deleted' ? deletedRows() : mode === 'archive' ? archiveRows() : mode === 'grid' ? grid(v)
      : empty('notebook-pen', 'No notes or lists yet', 'Start a checklist for the shop or a trip, or write a note.', v.who ? '' : act('lapnew|check', 'New checklist', 'list-checks', 'btn btn--primary') + act('lapnew|note', 'New note', 'notebook-pen', 'btn btn--neutral') + act('new|tpl', 'From a template', 'layers', 'btn btn--neutral'));
    const f = body.contains(document.activeElement) && document.activeElement.dataset.act, same = body.dataset.mode === mode;
    body.dataset.mode = mode; const y = body.scrollTop; body.innerHTML = html; body.scrollTop = same ? y : 0;
    if (f) { const x = body.querySelector(`[data-act="${CSS.escape(f)}"]`); if (x) x.focus({ preventScroll: true }); }
  }
  const redraw = async (force = false) => draw(force, await ctx.rebuild());

  // ---- its own controls ----
  Object.assign(live.acts, {
    'nt.laptab': (v) => { st.tab = v; st.sure = null; if (v === 'notes' || v === 'archive') { st.sel = null; UI.peek = null; } return redraw(true); },
    'nt.lappin': async (v) => { await ctx.run(E.setPin(v, !(V().by.get(v) || {}).pin)); },
    'nt.laptpldel': async (v) => { await ctx.run(E.deleteTemplate(v), { noSheet: true }); await redraw(); },
    'nt.lapforever': async (v) => { if (st.sure !== v) { st.sure = v; return redraw(); } st.sure = null; await ctx.forever([v]); },
    'nt.lapempty': async () => { if (st.sure !== '*') { st.sure = '*'; return redraw(); } st.sure = null; await ctx.forever(E.bin().map((h) => h.id)); },
    'nt.lapkeep': () => { st.sure = null; return redraw(); },
    'nt.lapdesel': () => { const was = st.sel; st.sel = null; UI.peek = null; L$.paneState(null); return redraw(true).then(() => { const r = was && el && el.querySelector(`.nl-col [data-act="nt.pick|${CSS.escape(was)}"]`); if (r) r.focus({ preventScroll: true }); }); },
    'nt.lapnew': (v) => live.show('new', { kind: v, share: E.settings().defaultSpace || 'me' }),
    'nt.lapsuggest': async (v) => { const sug = E.suggestTags(v); await live.show('look', { id: v, sug }); if (!sug.length) ctx.say('No tag ideas for this one.'); },
  });

  function place() {
    if (!el) return; const nav = document.querySelector('#app-root .hn-side'), r = nav && nav.getBoundingClientRect(), left = r && r.width ? Math.round(r.right) : 0;
    if (el.__left !== left) { el.__left = left; el.style.insetInlineStart = left + 'px'; el.classList.toggle('nt-lap--alone', !left); }
    // the phone page stops above the tab bar, so the app's nav stays in reach
    const ph = phone(), bar = ph && document.querySelector('#app-root [data-tabbar]'), br = bar && bar.getBoundingClientRect(), bottom = br && br.height ? Math.max(0, Math.round(window.innerHeight - br.top)) : 0;
    el.classList.toggle('nt-ph', ph); if (el.__bottom !== bottom) { el.__bottom = bottom; el.style.insetBlockEnd = bottom + 'px'; }
    const sheetOpen = !!document.documentElement.dataset.sheet; if (el.inert !== sheetOpen) el.inert = sheetOpen;
  }
  const keys = (e) => { if (el && (e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); e.stopPropagation(); st.tab = 'settings'; redraw(true); } };          // Ctrl+, opens the gear tab (the shell's Ctrl+, is for all of Settings)
  function mount() {
    el = document.createElement('section'); el.className = 'nt-lap'; el.dataset.app = 'notes'; el.setAttribute('aria-label', 'Notes');
    el.innerHTML = `<header class="nl-hd">${ib('lapback', 'chevron-left', 'Back to Today')}<h1 tabindex="-1">Notes</h1><div class="nl-tools"><span class="nl-who"></span><label class="nl-search">${ic('search', 'icon--s')}<input type="search" placeholder="Search notes" aria-label="Search notes, lists, items and tasks" autocomplete="off"></label>${act('new', 'New', 'plus', 'btn btn--primary')}${ib('menu|lapmore|', 'ellipsis', 'More', ' aria-haspopup="menu"')}</div></header><nav class="nl-tabs" role="tablist" aria-label="Notes sections"></nav><div class="nl-body"></div>`;
    el.querySelector('.nl-search input').addEventListener('input', (e) => { st.q = e.target.value.trim(); if (st.q && st.tab === 'templates') st.tab = 'all'; st.sel = st.q ? st.sel : null; draw(); });
    const ar = document.getElementById('app-root');            // on a phone the page comes before the shell's tab bar in reading and Tab order
    if (phone() && ar) document.body.insertBefore(el, ar); else document.body.append(el); document.body.classList.add('nt-lap-on'); document.documentElement.dataset.ntLap = '';
    const mo = new MutationObserver(place); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sheet', 'data-text-size'] });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null; const nav = document.querySelector('#app-root .hn-side'); if (ro && nav) ro.observe(nav);
    const root = document.getElementById('app-root'), mr = new MutationObserver(() => { place(); const n = document.querySelector('#app-root .hn-side'); if (ro && n) ro.observe(n); }); if (root) mr.observe(root, { childList: true });
    window.addEventListener('resize', place); document.addEventListener('keydown', keys);
    watchers = [mo, ro, mr].filter(Boolean);
    place();
  }
  live.acts['nt.lapback'] = () => { location.hash = '#today'; };

  ctx.lap = {
      on,
      async note(S) {
        const id = S.id; UI.peek = UI.cur = id; st.sel = id;
        const v = await ctx.rebuild(), L = v.by.get(id), before = L$.paneState(), first = !before || before.id !== id;
        if (L) { if (L.archived) { st.tab = 'archive'; st.q = ''; } else if (!PANES.includes(st.tab) || (st.tab === 'lists' && L.kind !== 'check') || (st.tab === 'notes' && L.kind !== 'note')) st.tab = 'all'; }
        L$.paneState(S); await draw(true, v);
        if (first && L) setTimeout(() => L$.autoTag && L$.autoTag(id), 0);
      },
      async all(S = {}) {
        st.q = S.q || ''; st.tab = S.tab === 'arch' ? 'archive' : S.tab === 'deleted' ? 'deleted' : PANES.includes(st.tab) ? st.tab : 'all';
        el.querySelector('.nl-search input').value = st.q; await redraw(true);
      },
      redraw(v) { draw(false, v); },
      chrome: side,
      deselect() { st.sel = null; UI.peek = null; L$.paneState(null); redraw(true); },
  };
  return {
    async open() {
      if (opening || el) return; opening = true;
      try { await styles(); await ctx.ensure(); mount(); await yieldToMain(); await redraw(true); el.querySelector('h1').focus({ preventScroll: true }); } finally { opening = false; }          // the empty page paints first, its contents in the next task (A10: no task over 50 ms)
    },
    close() {
      if (!el) return; L$.paneState(null); for (const w of watchers) w.disconnect(); window.removeEventListener('resize', place); document.removeEventListener('keydown', keys);
      el.remove(); el = null; document.body.classList.remove('nt-lap-on'); delete document.documentElement.dataset.ntLap;
    },
  };
}
