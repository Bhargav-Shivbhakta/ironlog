// The widget bodies S, M, L, Wide, Tall: ported from design/widgets/chores.html (wS ... wT) onto the model (model.js).
// Same markup, same controls; the two people of the mockup become "you" and the other people of the household (any number).
import { ic, esc, btn, tk, ibtn, chip, seg, av } from './html.js';

const FITS = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']];
const row = (m, r, o = {}) => {
  const d = m.doneEntry(r.id), t = m.sub(r, { who: o.who });
  return `<div class="wl${d ? ' done' : ''}${o.fit ? ' fitrow' : ''}">${tk('done|' + r.id, !!d, (d ? 'Undo ' : 'Done: ') + r.name)}<button type="button" class="rowbtn" data-act="c.open|${r.id}" aria-label="${esc(r.name)}. Open chore"><span class="t"><span class="tt" title="${esc(r.name)}">${esc(r.name)}</span><small>${t.join(' · ')}</small></span></button>` +
    (o.av && r.who && r.who !== m.me() ? av(m.real(r.who), m.idx(r.who)) : '') +
    (o.later && !d ? `<button type="button" class="icon-btn lk" data-act="c.menu|later~${r.id}" aria-haspopup="menu" aria-label="Later: move ${esc(r.name)}">${ic('clock')}</button>` : '') + '</div>';
};
const rows = (m, list, o, n) => list.map((r, k) => row(m, r, { ...o, fit: n != null && k >= n })).join('');
// done-today rows come from the log: a row-like line with a ticked circle
const doneRow = (m, h) => { const r = m.rowOf(h.choreId) || { id: h.choreId, name: (h.chore && h.chore.name) || h.task || 'Chore', room: '', minutes: 0, status: 'done', pill: { text: '' } };
  return `<div class="wl done">${tk('done|' + h.choreId, true, 'Undo ' + r.name)}<button type="button" class="rowbtn" data-act="c.open|${r.id}" aria-label="${esc(r.name)}. Open chore"><span class="t"><span class="tt" title="${esc(r.name)}">${esc(r.name)}</span><small>${esc(m.doneTxt(h))}</small></span></button></div>`; };
const countLine = (m) => { const k = m.counts(); return `<p class="cline">${k.late ? `<span class="late"><b>${k.late}</b> late</span> · ` : ''}<b>${k.today}</b> due today · <b>${k.done}</b> done</p>`; };
const fitRow = (m) => `<div class="fitchips" role="group" aria-label="Plan my time: I have"><span class="wsub">I have</span>${FITS.map(([v, t]) => `<button type="button" class="chip" data-act="c.fit|${v}" aria-pressed="${m.ui.fit === v}">${t}</button>`).join('')}</div>`;
const planHead = (m) => { if (!m.ui.fit) return ''; const p = m.b.plan, n = p ? p.rows.length : 0;
  return `<p class="planline">${n ? `Your plan: ${n} ${n > 1 ? 'chores' : 'chore'}, ${p.used} min` : `Nothing of yours fits in ${m.ui.fit} min`}<button type="button" class="lnk lnk--quiet" data-act="c.fit|${m.ui.fit}">Clear</button></p>`; };
const footLine = (m) => { const d = m.doneRows(), mv = m.b.moved, f = d[0];
  return `<button type="button" class="sumline" data-act="c.lists.open"><span><b>${d.length}</b> done today${f ? ' · ' + esc(m.doneBy(f).map((p) => (p === m.me() ? 'you' : m.name(p))).join(' & ')) + ': ' + esc((f.chore && f.chore.name) || f.task || '') : ''}${mv.length ? ` · <b>${mv.length}</b> moved` : ''}</span>${ic('chevron-right')}</button>`; };
const otherLeft = (m) => m.b.others.length;
const listFor = (m) => (m.ui.fit ? m.mine() : m.mine().concat(m.b.others));

export function headTools(m, size) { return size === 'S' || size === 'M' ? '' : ibtn('all.open', 'search', 'Find any chore') + ibtn('menu|more', 'ellipsis', 'More Chores options', 'aria-haspopup="menu"'); }
export function headMeta(m, size) { if (size !== 'M') return ''; const k = m.counts(); return (k.late ? `${k.late} late · ` : '') + `${k.today} due today`; }
export const headTitle = (m, size) => (size === 'W' ? 'Chores for the home' : 'Chores');

export function bodyS(m) {
  const l = m.mine(), c = l[0], o = otherLeft(m);
  if (!c) return `<p class="nowk">You are clear</p><p class="nown nown--plain"><span>Nothing due</span></p><p class="wsub">${o ? (m.others().length === 1 ? esc(m.name(m.others()[0])) + ' has ' : 'Others have ') + o + ' left today' : 'All done for today'}</p>`;
  return `<p class="nowk">${c.status === 'overdue' ? `<span class="late">${esc(c.pill.text)}</span>` : 'Next for you'} · ${l.length} left</p><button type="button" class="nown" data-act="c.open|${c.id}" aria-label="${esc(c.name)}. Open chore"><span>${esc(c.name)}</span></button><div class="wfoot">${btn('done|' + c.id, 'Done', 'btn--secondary')}</div>`;
}
export function bodyM(m) { const l = m.b.mine; return l.length ? rows(m, l.slice(0, 2), { later: 1 }) : `<p class="empty-s">You are clear.${otherLeft(m) ? (m.others().length === 1 ? ' ' + esc(m.name(m.others()[0])) + ' has ' : ' Others have ') + otherLeft(m) + ' left.' : ''}</p>`; }
export function bodyL(m) { const l = listFor(m);
  return countLine(m) + fitRow(m) + planHead(m) + (l.length ? rows(m, l, { later: 1, av: !m.ui.fit }, 3) : '<p class="empty-s">Nothing due. You are clear.</p>') + footLine(m); }
export function bodyW(m) {
  const ppl = [m.me(), ...m.others()].slice(0, 3);
  const col = (p) => { const l = p === m.me() ? (m.ui.fit ? m.mine() : m.b.mine) : m.forPerson(p), d = m.doneRows().filter((h) => m.doneBy(h).indexOf(p) !== -1), wk = m.b.week[p] || 0;
    return `<div class="pcol"><p class="phead">${av(m.real(p), m.idx(p), p === m.me())}<b>${esc(m.name(p))}</b><small>${l.length} left · ${wk} this week</small></p>` +
      (l.length ? rows(m, l, { later: p === m.me() }, 0) : `<p class="empty-s">${p === m.me() ? 'You are clear' : 'Nothing due for ' + esc(m.name(p)) + ' right now'}</p>`) + d.map((h) => doneRow(m, h)).join('') + '</div>'; };
  return `<div class="wtop">${countLine(m)}${fitRow(m)}</div>${planHead(m)}<div class="pcols" style="grid-template-columns:repeat(${ppl.length},minmax(0,1fr))">${ppl.map(col).join('')}</div>${footLine(m)}`;
}
export const filtChips = (m) => `<div class="chips" role="radiogroup" aria-label="Whose chores">${chip('filt|all', 'All', m.ui.filt === 'all', 'radio')}${chip('filt|mine', 'Mine', m.ui.filt === 'mine', 'radio')}${m.others().map((p) => chip('filt|' + esc(p), esc(m.name(p)) + '’s', m.ui.filt === p, 'radio')).join('')}</div>`;
export function allListHTML(m, q, f) { const l = m.allList(q, f);
  if (!l.length) return `<p class="empty-s">${(q || '').trim() ? 'No chore matches “' + esc(q) + '”.' : 'No chores here yet.'}</p>`;
  return `<ul class="shl" role="list">${l.map((r) => { const d = m.doneEntry(r.id);
    return `<li class="${d ? 'done' : ''}"><button type="button" class="rowbtn" data-act="c.open|${r.id}">${av(m.real(r.who), m.idx(r.who), r.who === m.me())}<span class="t"><span>${esc(r.name)}</span><small>${esc(r.room)} · ${r.minutes} min · ${d ? 'Done today' : r.status === 'overdue' ? `<span class="late">${esc(r.pill.text)}</span>` : esc(r.pill.text)}</small></span>${ic('chevron-right', 'chev')}</button></li>`; }).join('')}</ul>`; }
export function bodyT(m) {
  const body = `<div class="vrow">${seg('tab', [['today', 'Today'], ['all', 'All chores']], m.ui.tab, 'Show', true)}</div>`;
  if (m.ui.tab === 'all') return body + `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input mini-input" id="tall-q" data-in="tall.q" placeholder="Search chores or rooms" aria-label="Search chores or rooms" autocomplete="off" value="${esc(m.ui.q)}"></div>${filtChips(m)}<div class="wbody-scroll" data-k="tall" id="tall-res">${allListHTML(m, m.ui.q, m.ui.filt)}</div>`;
  const mine = m.mine(), oth = m.b.others, d = m.doneRows(), mv = m.b.moved, who = m.others();
  return body + countLine(m) + fitRow(m) + planHead(m) + `<div class="wbody-scroll" data-k="tall"><p class="tsec">${m.ui.fit ? 'Your plan' : 'Yours'} <small>${mine.length}</small></p>${mine.length ? rows(m, mine, { later: 1 }) : '<p class="empty-s">You are clear.</p>'}` +
    `<p class="tsec">Due for ${who.length === 1 ? esc(m.name(who[0])) : 'others'} <small>${oth.length}</small></p>${oth.length ? rows(m, oth, { who: who.length > 1 }) : `<p class="empty-s">Nothing due for ${who.length === 1 ? esc(m.name(who[0])) : 'others'} right now.</p>`}` +
    `<p class="tsec">Done today <small>${d.length}</small></p>${d.map((h) => doneRow(m, h)).join('')}` +
    (mv.length ? `<p class="tsec">Moved to later <small>${mv.length}</small></p>${mv.map((r) => `<div class="wl"><span class="mk" aria-hidden="true">${ic('clock')}</span><button type="button" class="rowbtn" data-act="c.open|${r.id}"><span class="t"><span class="tt" title="${esc(r.name)}">${esc(r.name)}</span><small>${esc(r.pill.text)}</small></span></button><button type="button" class="lnk" data-act="c.back|${r.id}">Bring back</button></div>`).join('')}` : '') + '</div>';
}
export function widgetBody(m, size) {
  if (!m.b) return '';
  if (!m.b.all.length) return emptyBody(m, size);
  return { S: bodyS, M: bodyM, L: bodyL, W: bodyW, T: bodyT }[size](m);
}
// no chores yet: one tap to the room setup (the starter library)
export const emptyBody = (m, size) => `<div class="empty-s" style="display:grid;gap:10px"><p>No chores yet.</p>${btn('setup.open', 'Pick your rooms', 'btn--primary', 'spray-can')}${size === 'S' ? '' : btn('add.open', 'Add a chore', 'btn--secondary', 'plus')}</div>`;
