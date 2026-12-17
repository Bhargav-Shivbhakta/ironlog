// The widget bodies for S, M, L, Wide and Tall, drawn the way design/widgets/notes.html draws them (same classes), from the view model.
import { ic, esc, btn } from './html.js';
import { noteLines } from '../../engines/notes/text.js';
import { colOf, counts, mixed, summary, nextUndone, kidsOf } from './model.js';

const av = (V, id, cls) => `<span class="avatar ${V.people[1] && id === V.people[1].id ? 'avatar--2 ' : ''}${cls || ''}" role="img" aria-label="${esc(V.nameOf(id))}">${esc(V.initial(id))}</span>`;
export const tick = (V, L, x) => { const mx = mixed(L, x); return `<button type="button" class="tick" data-act="nt.tick|${L.id}|${x.id}" aria-pressed="${mx ? 'mixed' : !!x.done}" aria-label="${x.done ? 'Untick ' : 'Tick '}${esc(x.t)}"${L.canWrite ? '' : ' disabled'}><span>${ic(mx ? 'minus' : 'check')}</span></button>`; };
export function wrow(V, L, x, o = {}) {
  const who = L.share === 'both' && x.assignee && !o.noav ? av(V, x.assignee) : '';
  return `<div class="wl nw-it${x.done ? ' done' : ''}${x.parent && o.indent ? ' sub' : ''}${o.xr ? ' xr' : ''}">${tick(V, L, x)}<button type="button" class="t nw-txt" data-act="nt.item|${L.id}|${x.id}" aria-label="${esc(x.t)}: edit in the note sheet"><span class="tt">${esc(x.t)}</span></button>${who}</div>`;
}
export const titleBtn = (V, L) => `<button type="button" class="nw-title" data-act="nt.open|${L.id}" aria-label="Open ${esc(L.n || 'Untitled')}: ${esc(summary(L, V.today))}"><b>${esc(L.n || 'Untitled')}</b><small>${esc(summary(L, V.today))}</small></button>`;
export function notePrev(V, L, n, grow) {
  if (L.locked) return lockedBox(V, L, grow); const ln = noteLines(L.html), c = colOf(L);
  return `<button type="button" class="nw-note${grow ? ' grow' : ''}" data-act="nt.open|${L.id}" style="--nb:${c[2]}" aria-label="Open the note ${esc(L.n)}">${ln.length ? ln.slice(0, n).map((x) => `<span class="ln${x.b ? ' b' : ''}">${esc(x.t)}</span>`).join('') : '<span class="ln">Empty note. Tap to write.</span>'}</button>`;
}
const lockedBox = (V, L, grow) => `<button type="button" class="nw-note${grow ? ' grow' : ''}" data-act="${L.sealed ? 'nt.unlock|' : 'nt.open|'}${L.id}" aria-label="${L.sealed ? 'Unlock ' : 'Open '}${esc(L.n)}"><span class="ln">${ic('lock', 'icon--s')} ${L.sealed ? 'Locked. Tap to unlock.' : 'Unlocked for now.'}</span></button>`;
export const doneBlock = (V, L, big) => { const c = counts(L); return `<div class="nw-done">${ic('circle-check')}<span><b>All ${c.n} ticked</b>${big ? '<small>Reuse it or put it away</small>' : ''}</span></div><div class="wrow2">${btn('untick|' + L.id, 'Untick all', 'btn--secondary', 'refresh-cw')}${big ? btn('archive|' + L.id, 'Archive it', 'btn--neutral', 'archive') : ''}</div>`; };
export const chips = (V, L) => `<div class="nw-chips" role="group" aria-label="Lists">${V.lists.filter((l) => !l.hidden).slice(0, 30).map((l) => `<button type="button" class="chip" data-act="nt.chip|${l.id}" aria-pressed="${l.id === L.id}">${l.kind === 'note' ? ic('notebook-pen') : l.locked ? ic('lock') : ''}${esc(l.n || 'Untitled')}</button>`).join('')}<button type="button" class="chip nw-new" data-act="nt.new" aria-label="New list or note">${ic('plus', 'icon--s')}</button></div>`;
export const jot = (L) => `<form class="nw-jot" data-form="nt.jot|${L.id}"><div class="input-wrap">${ic('plus', 'icon--s lead')}<input class="input mini-input" name="q" data-key="jot-${L.id}" autocomplete="off" enterkeyhint="done" aria-label="${L.kind === 'note' ? 'Add a line to ' : 'Add an item to '}${esc(L.n)}. Start with [ ] for a new list" placeholder="Add to ${esc(L.n || 'Untitled')}, or [ ] new list"${L.canWrite && !L.sealed ? '' : ' disabled'}></div></form>`;
function listBody(V, L, size) {
  let h = chips(V, L) + jot(L); const c = L.kind === 'check' && !L.sealed ? counts(L) : null;
  if (L.sealed) h += lockedBox(V, L, true); else if (L.kind === 'note') h += notePrev(V, L, size === 'T' ? 12 : 8, true);
  else if (!L.items.length) h += '<p class="nw-empty">No items yet. Add the first one above.</p>';
  else if (!c.left) h += doneBlock(V, L, true);
  else h += rowsHTML(V, L);
  const foot = `<div class="wfoot">${c && c.ticked && c.left ? btn('clear|' + L.id, 'Clear ticked', 'btn--neutral') : ''}${L.sealed ? '' : btn('task|' + L.id, 'Make a task', 'btn--neutral', 'square-check-big')}</div>`;
  return { body: h, foot };
}
// the items as the list wants them: sections when it is sorted by shelf, ticked ones sunk/hidden by its setting
export function rowsHTML(V, L) {
  const rows = V.engine.rowsOf(L.id); let n = 0, h = '';
  for (const r of rows) { if (r.kind === 'section') h += `<p class="nw-sec xr${n < 3 ? ' xr-on' : ''}">${esc(r.name)}</p>`; else { const x = r.item || r.it; h += wrow(V, L, x, { indent: 1, xr: n >= 3 }); n++; } }
  const hid = V.engine.hiddenCount(L.id); return h + (hid ? `<p class="nw-empty">${hid} ticked ${hid === 1 ? 'item is' : 'items are'} hidden.</p>` : '');
}
const empty = () => `<p class="nw-empty">No notes or lists yet.</p><div class="wfoot">${btn('new', 'New list', 'btn--secondary', 'plus')}</div>`;
const preview = (V, x, n) => (x.kind === 'note' ? notePrev(V, x, n) : x.locked ? lockedBox(V, x) : nextUndone(x).slice(0, n).map((i, k) => wrow(V, x, i, { noav: 1, xr: k > 0 })).join(''));
export const NW = {
  S(V) { const L = V.cur; if (!L) return empty(); const c = L.kind === 'check' && !L.sealed ? counts(L) : null;
    return titleBtn(V, L) + (L.sealed ? lockedBox(V, L) : L.kind === 'note' ? notePrev(V, L, 2) : !L.items.length ? '' : !c.left ? `<div class="wrow2" style="margin-top:2px">${btn('untick|' + L.id, 'Untick all', 'btn--secondary', 'refresh-cw')}</div>` : nextUndone(L).slice(0, 2).map((i, k) => wrow(V, L, i, { noav: 1, xr: k > 0 })).join('')); },
  M(V) { const L = V.cur; if (!L) return empty(); const c = L.kind === 'check' && !L.sealed ? counts(L) : null;
    return `<div class="nw-top">${titleBtn(V, L)}<button type="button" class="icon-btn icon-btn--tinted" data-act="nt.add|${L.id}" aria-label="Add to ${esc(L.n)}"${L.canWrite && !L.sealed ? '' : ' disabled'}>${ic('plus')}</button></div>` + (L.sealed ? lockedBox(V, L) : L.kind === 'note' ? notePrev(V, L, 2) : c && !c.left && c.n ? doneBlock(V, L, false) : nextUndone(L).slice(0, 3).map((i, k) => wrow(V, L, i, { xr: k > 1 })).join('') || '<p class="nw-empty">No items yet.</p>'); },
  L(V) { const L = V.cur; if (!L) return empty(); const b = listBody(V, L, 'L'); return b.body + b.foot; },
  T(V) { const L = V.cur; if (!L) return empty(); const b = listBody(V, L, 'T'), o = V.lists.filter((x) => x.id !== L.id);
    return b.body + (o.length ? '<p class="nw-sec xr">Other lists</p>' + o.map((x) => `<div class="nw-orow xr">${titleBtn(V, x)}${ic('chevron-right', 'icon--s chev')}</div>`).join('') : '') + b.foot; },
  W(V) { const L = V.cur; if (!L) return empty(); const b = listBody(V, L, 'W'), o = V.lists.filter((x) => x.id !== L.id);
    return `<div class="nw-wide"><div class="nw-col fillbox">${b.body + b.foot}</div><div class="nw-col nw-others fillbox"><p class="nw-sec"><span>Other lists</span>${btn('all', 'See all', 'btn--plain')}</p>${o.map((x, k) => `<div class="nw-card xr">${titleBtn(V, x)}${preview(V, x, 2)}</div>`).join('')}</div></div>`; },
};
export const toolsFor = (size) => (size === 'S' || size === 'M' ? '' : `<button type="button" class="icon-btn" data-act="nt.search" aria-label="Search notes, lists and tasks">${ic('search')}</button><button type="button" class="icon-btn" data-act="nt.menu|more|${size}" aria-label="More Notes actions" aria-haspopup="menu">${ic('ellipsis')}</button>`);
export const metaFor = (V) => { const n = V.due.length; return n ? n + ' due' : ''; };
void kidsOf;
