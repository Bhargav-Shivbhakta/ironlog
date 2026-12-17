// App screens, part B: History and performance (CHR-035, 090..095): per-person stats, the consistency chart, household pulse and room health, the 9-week heat map,
// the completion log with search, person, From and To, edit one record, delete one or several (each with Undo).
import { sec, list, li, t2, note, err, empty, field, input, ic, esc, btn, chip, seg, av, shortDay } from './app-html.js';
import { bar } from './html.js';
import { filterLog } from '../../engines/chores/history.js';

const PAGE = 30;
const KIND = { issue: 'Could not do it', reassigned: 'Passed on', snoozed: 'Moved' };
const who = (m, h) => { const l = Array.isArray(h.doers) && h.doers.length ? h.doers : [h.by]; return l.filter(Boolean).map((p) => (m.people().includes(p) ? (p === m.me() ? 'You' : m.real(p)) : String(p))).join(' & '); };
const when = (h) => shortDay(h.date) + (h.at ? ' · ' + h.at : '');

function perf(m, D) {
  const ps = m.people(), ST = m.b.people_stats, mx = Math.max(1, ...D.weekly.map((w) => Math.max(...ps.map((p) => w.counts[p] || 0))));
  const tiles = `<div class="tiles2">${ps.slice(0, 6).map((p) => `<div><b>${m.b.week[p] || 0}</b><small>${p === m.me() ? 'You' : esc(m.name(p))} this week</small></div>`).join('')}</div>`;
  const per = list(ps.map((p, i) => { const s = ST[p] || {}, good = s.ratedCount ? Math.round((s.ratingCounts.good / s.ratedCount) * 100) : null;
    return li(`${av(m.real(p), i, p === m.me())}${t2(m.name(p), `${s.last30 || 0} done in 30 days · ${s.streak || 0} ${s.streak === 1 ? 'day' : 'days'} in a row · ${s.assignedCount || 0} assigned` + (good != null ? ` · ${good}% rated good` : ''))}`); }));
  const chart = `<div class="cons" role="img" aria-label="Chores done each week, by person">${D.weekly.map((w) => `<div class="cons-r"><span class="cons-l">${esc(shortDay(w.from))}</span><span class="cons-b">${ps.map((p, i) => `<span class="cons-s cons-c${i % 3}" style="--v:${Math.round(((w.counts[p] || 0) / mx) * 100)}%"></span>`).join('')}</span><span class="cons-n">${w.total}</span></div>`).join('')}</div>` +
    `<p class="legend">${ps.map((p, i) => `<span><i class="cons-k cons-c${i % 3}"></i>${esc(p === m.me() ? 'You' : m.name(p))}</span>`).join('')}</p>`;
  const tot = D.weekly.length ? D.weekly[D.weekly.length - 1].total : 0, prev = D.weekly.length > 1 ? D.weekly[D.weekly.length - 2].total : 0;
  const pulse = `<p class="cline"><b>${tot}</b> chores done this week${prev ? `, <b>${prev}</b> last week` : ''}.${D.rooms.doNext ? ` ${esc(D.rooms.doNext.name)} needs a visit next.` : ''}</p>` +
    (D.rooms.rooms.length ? list(D.rooms.rooms.map((r) => li(`${t2(r.name, r.label + ' · ' + r.count + (r.count === 1 ? ' chore' : ' chores'))}<span class="v"><span class="rbar" aria-hidden="true">${bar(r.level)}</span></span>`))) : empty('Rooms show after chores have been done.'));
  const heat = `<div class="heat" role="img" aria-label="Chores done each day, the last ${D.heat.weeks} weeks">${D.heat.cells.map((c) => `<span class="hc hc${c.level}" title="${esc(c.title)}"></span>`).join('')}</div><p class="legend"><span>Less</span>${[0, 1, 2, 3, 4].map((l) => `<i class="hc hc${l}"></i>`).join('')}<span>More</span></p>` +
    (D.best ? `<p class="note">${ic('info', 'icon--s')}Best day: ${esc(shortDay(D.best.date))}, ${D.best.count} completed.</p>` : '');
  return sec('chart-column', 'This week', '', tiles) + sec('users', 'Performance', '30 days', per) + sec('chart-column', 'Consistency', D.weeks + ' weeks', `<div class="chips" role="radiogroup" aria-label="How many weeks">${[4, 8, 12].map((n) => chip('hist.weeks|' + n, n + ' weeks', D.weeks === n, 'radio')).join('')}</div>` + chart) +
    sec('house', 'Household pulse and room health', '', pulse) + sec('calendar-days', 'Activity', '', heat);
}
function editPanel(m, D) {
  const e = D.edit;
  return sec('pencil', 'Edit this record', e.task, `<div class="chips" role="group" aria-label="Who did it">${m.people().map((p) => chip('hist.ewho|' + esc(p), esc(m.name(p)), e.by.includes(p))).join('')}</div>` +
    `<div class="datef">${field('he-d', 'Date', input('he-d', 'hist.edate', e.date, '', ' type="date"'))}${field('he-t', 'Time', input('he-t', 'hist.etime', e.at, '', ' type="time"'))}</div>` +
    field('he-n', 'Note', input('he-n', 'hist.enote', e.notes, 'Add a note', ' maxlength="200"')) + err(D.err) + `<div class="btnrow">${btn('hist.esave', 'Save changes', 'btn--primary', 'check')}${btn('hist.ecancel', 'Cancel', 'btn--secondary', 'x')}</div>`);
}
function log(m, D) {
  const L = D.log, rows = D.entries.slice(0, L.shown), me = m.me();
  const filt = `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="hl-q" data-in="hist.q" value="${esc(L.q)}" placeholder="Search chores, notes, people" autocomplete="off" aria-label="Search the completion log"></div>` +
    `<div class="chips" role="radiogroup" aria-label="Whose">${chip('hist.person|all', 'Everyone', L.person === 'all', 'radio')}${m.people().map((p) => chip('hist.person|' + esc(p), esc(p === me ? 'You' : m.name(p)), L.person === p, 'radio')).join('')}</div>` +
    `<div class="datef">${field('hl-f', 'From', input('hl-f', 'hist.from', L.from, '', ' type="date"'))}${field('hl-t', 'To', input('hl-t', 'hist.to', L.to, '', ' type="date"'))}</div>`;
  const item = (h) => { const sel = D.sel.has(h.id), title = h.kind ? (KIND[h.kind] || 'Event') + ': ' + (h.task || '') : h.task || 'Chore', sub = `${when(h)} · ${who(m, h)}` + (h.reason ? ' · ' + h.reason : '') + (h.notes ? ' · “' + h.notes + '”' : '');
    if (D.select) return `<li><button type="button" class="rowbtn pick" data-act="c.hist.pick|${esc(h.id)}" role="checkbox" aria-checked="${sel}"><span class="pickbox" aria-hidden="true">${sel ? ic('check', 'icon--s') : ''}</span>${t2(title, sub)}</button></li>`;
    return li(`${t2(title, sub)}` + (h.kind ? '' : `<button type="button" class="icon-btn" data-act="c.hist.edit|${esc(h.id)}" aria-label="Edit ${esc(h.task || 'record')}">${ic('pencil')}</button>`) + `<button type="button" class="icon-btn" data-act="c.hist.del|${esc(h.id)}" aria-label="Delete ${esc(h.task || 'record')}">${ic('trash-2')}</button>`); };
  const bar2 = D.select ? `<div class="btnrow">${btn('hist.all', 'Select all shown', 'btn--secondary', 'list-checks')}${btn('hist.delsel', 'Delete selected' + (D.sel.size ? ' (' + D.sel.size + ')' : ''), 'btn--secondary', 'trash-2', D.sel.size ? '' : ' disabled')}${btn('hist.cancel', 'Cancel', 'btn--plain', 'x')}</div><p class="note">${ic('info', 'icon--s')}Tap records to select them.</p>`
    : `<div class="btnrow">${btn('hist.select', 'Select several', 'btn--secondary', 'list-checks')}</div>`;
  return (D.edit ? editPanel(m, D) : '') + sec('search', 'Completion log', D.entries.length, filt + bar2 + (rows.length ? list(rows.map(item)) : empty('Nothing matches. Clear the search or the dates.')) +
    (D.entries.length > rows.length ? `<div class="btnrow">${btn('hist.more', 'Show more (' + (D.entries.length - rows.length) + ')', 'btn--secondary', 'plus')}</div>` : ''));
}
export const views = { history: (m, D) => ({ t: 'History and performance', sub: 'Who did what, and when', b: seg('hist.tab', [['perf', 'Performance'], ['log', 'Log']], D.tab, 'Show', true) + (D.tab === 'perf' ? perf(m, D) : log(m, D)) }) };

// the search covers the chore, the note, the reason and the NAMES of the people (the log keeps their ids)
export function filterRows(m, all, L) {
  const q = (L.q || '').trim().toLowerCase(), rows = filterLog(all, { ...L, q: '' });
  return (q ? rows.filter((h) => (String(h.task || '') + ' ' + who(m, h) + ' ' + (h.notes || '') + ' ' + (h.reason || '')).toLowerCase().includes(q)) : rows).sort((a, b) => b.date.localeCompare(a.date) || String(b.at || '').localeCompare(String(a.at || '')));
}
export function prepare({ m, eng }) {
  return { history: async (arg, D) => {
    const keep = D && D.log ? D : null, weeks = keep ? keep.weeks : 8, L = keep ? keep.log : { q: '', person: 'all', from: '', to: '', shown: PAGE };
    const [weekly, heat, rooms, all] = await Promise.all([eng.log.weekly(weeks), eng.log.heatmap(), eng.day.rooms(), eng.log.list({ days: 400 })]);
    const best = heat.cells.reduce((a, c) => (c.count > (a ? a.count : 0) ? c : a), null);
    return { tab: keep ? keep.tab : 'perf', weeks, weekly, heat, rooms, best, all, log: L, entries: filterRows(m, all, L), select: false, sel: new Set(), edit: null, err: '' };
  } };
}
export { PAGE };
