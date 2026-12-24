// The Wide and Tall bodies and the chore list (laptop only; the phone's first paint never loads this file).
import { ic, esc, btn, tk, ibtn, chip, seg, av } from './html.js';
import { row, rows, doneRow, countLine, fitRow, planHead, footLine, otherLeft, listFor, FITS } from './widget-views-core.js';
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
    return `<li class="${d ? 'done' : ''}"><button type="button" class="rowbtn" data-act="c.open|${r.id}">${av(m.real(r.who), m.idx(r.who), r.who === m.me())}<span class="t"><span>${esc(r.name)}</span><small>${esc(r.room)} · ${r.minutes} min · ${d ? 'Done today' : r.status === 'overdue' ? `<span class="late">${esc(m.pillText(r))}</span>` : esc(m.pillText(r))}</small></span>${ic('chevron-right', 'chev')}</button></li>`; }).join('')}</ul>`; }
export function bodyT(m) {
  const body = `<div class="vrow">${seg('tab', [['today', 'Today'], ['all', 'All chores']], m.ui.tab, 'Show', true)}</div>`;
  if (m.ui.tab === 'all') return body + `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input mini-input" id="tall-q" data-in="tall.q" placeholder="Search chores or rooms" aria-label="Search chores or rooms" autocomplete="off" value="${esc(m.ui.q)}"></div>${filtChips(m)}<div class="wbody-scroll" data-k="tall" id="tall-res">${allListHTML(m, m.ui.q, m.ui.filt)}</div>`;
  const mine = m.mine(), oth = m.b.others, d = m.doneRows(), mv = m.b.moved, who = m.others();
  return body + countLine(m) + fitRow(m) + planHead(m) + `<div class="wbody-scroll" data-k="tall"><p class="tsec">${m.ui.fit ? 'Your plan' : 'Yours'} <small>${mine.length}</small></p>${mine.length ? rows(m, mine, { later: 1 }) : '<p class="empty-s">You are clear.</p>'}` +
    `<p class="tsec">Due for ${who.length === 1 ? esc(m.name(who[0])) : 'others'} <small>${oth.length}</small></p>${oth.length ? rows(m, oth, { who: who.length > 1 }) : `<p class="empty-s">Nothing due for ${who.length === 1 ? esc(m.name(who[0])) : 'others'} right now.</p>`}` +
    `<p class="tsec">Done today <small>${d.length}</small></p>${d.map((h) => doneRow(m, h)).join('')}` +
    (mv.length ? `<p class="tsec">Moved to later <small>${mv.length}</small></p>${mv.map((r) => `<div class="wl"><span class="mk" aria-hidden="true">${ic('clock')}</span><button type="button" class="rowbtn" data-act="c.open|${r.id}"><span class="t"><span class="tt" title="${esc(r.name)}">${esc(r.name)}</span><small>${esc(m.pillText(r))}</small></span></button><button type="button" class="lnk" data-act="c.back|${r.id}">Bring back</button></div>`).join('')}` : '') + '</div>';
}
export const BODIES_WIDE = { W: bodyW, T: bodyT };
