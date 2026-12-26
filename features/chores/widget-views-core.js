// The widget bodies S, M and L and what every size shares (the Today peek loads this file; Wide and Tall are widget-views-wide.js): ported from design/widgets/chores.html (wS ... wT) onto the model (model.js).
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
  const sc = m.ui.sc, run = sc && sc.end > Date.now();      // the speed-clean timer (rating gap 7, Tody): the time you said you have, counting down
  const timer = !n ? '' : run ? `<span class="sc-left" role="timer" aria-live="off" data-sc-end="${sc.end}">${mmss(sc.end - Date.now())} left</span><button type="button" class="lnk lnk--quiet" data-act="c.sc|stop">Stop</button>` : `<button type="button" class="lnk" data-act="c.sc|start">Start a ${m.ui.fit} min timer</button>`;
  return `<p class="planline">${n ? `Your plan: ${n} ${n > 1 ? 'chores' : 'chore'}, ${p.used} min` : `Nothing of yours fits in ${m.ui.fit} min`}${timer}<button type="button" class="lnk lnk--quiet" data-act="c.fit|${m.ui.fit}">Clear</button></p>`; };
export const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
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
  return `<p class="nowk">${c.status === 'overdue' ? `<span class="late">${esc(m.pillText(c))}</span>` : 'Next for you'} · ${l.length} left</p><button type="button" class="nown" data-act="c.open|${c.id}" aria-label="${esc(c.name)}. Open chore"><span>${esc(c.name)}</span></button><div class="wfoot">${btn('done|' + c.id, 'Done', 'btn--secondary')}</div>`;
}
export function bodyM(m) { const l = m.b.mine; return l.length ? rows(m, l.slice(0, 2), { later: 1 }) : `<p class="empty-s">You are clear.${otherLeft(m) ? (m.others().length === 1 ? ' ' + esc(m.name(m.others()[0])) + ' has ' : ' Others have ') + otherLeft(m) + ' left.' : ''}</p>`; }
// parent approval: a helper's tick (a child or a cleaner on a link) waits for a yes or no (features/integration/helper-ticks.js); the oldest first, and how many more
export function okCard(m) { const w = m.waiting || []; if (!w.length) return ''; const t = w[0], more = w.length - 1;
  return `<div class="ch-ok" role="group" aria-label="Waiting for your OK"><span class="ch-ok-ic" aria-hidden="true">${ic('circle-check')}</span><span class="t"><span class="tt">${esc(t.label)} did <b>${esc(t.chore)}</b></span><small>Needs your OK${more > 0 ? ' · ' + more + ' more' : ''}</small></span>` +
    `<span class="ch-ok-b">${btn('hno|' + t.id, 'Not done', 'btn--plain', '', ` aria-label="${esc(t.chore)} was not done"`)}${btn('hok|' + t.id, 'Approve', 'btn--primary', '', ` aria-label="Approve ${esc(t.chore)}, done by ${esc(t.label)}"`)}</span></div>`; }
// Coming up (CEO 2026-12-25): the chores due in the next four days, under today's list. Each row shows only while it fits (.fitrow, fit.js), so the Today card
// keeps its size and the phone page fills its room; a row opens the chore.
const WDN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const plusDays = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export function comingUp(m) {
  const t = m.b.today, last = plusDays(t, 4), on = new Set((m.b.mine || []).concat(m.b.others || []).map((r) => r.id));
  const up = (m.b.all || []).filter((r) => r.nd && r.nd > t && r.nd <= last && !on.has(r.id) && r.status !== 'resting').sort((a, b) => a.nd.localeCompare(b.nd) || a.name.localeCompare(b.name)).slice(0, 6);
  if (!up.length) return '';
  const when = (k) => (k === plusDays(t, 1) ? 'Tomorrow' : WDN[new Date(k + 'T00:00:00Z').getUTCDay()]);
  return `<p class="ch-up-h fitrow">Coming up</p>` + up.map((r) => `<div class="wl ch-up fitrow"><span class="ch-up-ic" aria-hidden="true">${ic('calendar-days')}</span><button type="button" class="rowbtn" data-act="c.open|${r.id}" aria-label="${esc(r.name)}, ${when(r.nd)}. Open chore"><span class="t"><span class="tt">${esc(r.name)}</span><small>${[when(r.nd), r.room, r.minutes ? r.minutes + ' min' : ''].filter(Boolean).map(esc).join(' · ')}</small></span></button></div>`).join('');
}
export function bodyL(m) { const l = listFor(m);
  return okCard(m) + countLine(m) + fitRow(m) + planHead(m) + (l.length ? rows(m, l, { later: 1, av: !m.ui.fit }, 3) : '<p class="empty-s">Nothing due. You are clear.</p>') + comingUp(m) + footLine(m); }
// no chores yet: one tap to the room setup (the starter library)
export const emptyBody = (m, size) => `<div class="empty-s" style="display:grid;gap:10px"><p>No chores yet.</p>${btn('setup.open', 'Pick your rooms', 'btn--primary', 'spray-can')}${size === 'S' ? '' : btn('add.open', 'Add a chore', 'btn--secondary', 'plus')}</div>`;
export const BODIES_CORE = { S: bodyS, M: bodyM, L: bodyL };
export { row, rows, doneRow, countLine, fitRow, planHead, footLine, otherLeft, listFor, FITS };
