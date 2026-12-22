// Chores on a laptop, as drawn in design/laptop-pages-a.html (chores-*): Today, All chores, Fair share, History, Points and rewards. Every control is the
// widget's own data-act="c.<name>"; a chore, Add, Edit, the menus and the other tools are the widget's sheets and pages.
import { mountPage, ic, esc, btn, ibtn, empty } from '../laptop/shell.js';
import { fmtShort } from '../../engines/chores/rules.js';
import { addDays } from '../../engines/time/civil.js';

const ROOM_ICON = [[/kitchen/i, 'utensils'], [/bath/i, 'droplet'], [/bed/i, 'bed'], [/outside|garden|balcon/i, 'leaf'], [/laundry/i, 'shirt'], [/living|home|hall/i, 'house']];
const roomIcon = (room) => (ROOM_ICON.find(([re]) => re.test(room || '')) || [0, 'house'])[1];
const av = (m, id) => (id ? `<span class="lp-av${id === m.me() ? '' : m.idx(id) % 2 ? ' p2' : ' px'}" role="img" aria-label="${esc(m.real(id))}">${esc(m.real(id).charAt(0))}</span>` : '');
const late = (r) => r.daysLate + (r.daysLate === 1 ? ' day late' : ' days late');
const line = (m, r) => [r.status === 'overdue' ? late(r) : r.status === 'today' && r.dueTime ? 'By ' + m.fmtT(r.dueTime) : r.status === 'upcoming' && r.nd ? fmtShort(r.nd) : '', r.room, (r.freq || '').toLowerCase()].filter(Boolean).join(', ');
const row = (m, r, later) => `<div class="lp-rw"><span class="lp-ci">${ic(roomIcon(r.room))}</span><button type="button" class="lp-tx" data-act="c.open|${r.id}"><b>${esc(r.name)}</b><span class="${r.status === 'overdue' ? 'lp-neg' : ''}">${esc(line(m, r))}</span></button>${av(m, r.who)}` +
  (later ? btn('c.open|' + r.id, 'Do it now') : btn('c.done|' + r.id, 'Mark done', 'out', '', ` aria-label="Mark done: ${esc(r.name)}"`) + ibtn('c.menu|later~' + r.id, 'ellipsis', 'Later or can’t do it: ' + r.name, ' aria-haspopup="menu"')) + '</div>';
const doneRow = (m, h) => { const r = m.rowOf(h.choreId), name = r ? r.name : h.task || 'Chore'; return `<div class="lp-rw dim"><span class="lp-ci">${ic(roomIcon(r && r.room))}</span><button type="button" class="lp-tx" data-act="c.open|${h.choreId}"><b>${esc(name)}</b><span>${esc('Done by ' + m.doneTxt(h))}</span></button>${av(m, m.doneBy(h)[0])}<span class="lp-pill">${ic('check')}Done</span>${btn('c.done|' + h.choreId, 'Undo', 'sec', '', ` aria-label="Undo: ${esc(name)}"`)}</div>`; };
const group = (title, rows, cls = '') => (rows.length ? `<h2 class="lp-tgh ${cls}">${title}</h2>${rows.join('')}` : '');
const who = (m, U) => (r) => U.who === 'all' || r.assignedTo.includes(U.who);

async function side(m, eng) {
  const v = (await eng.fair.view()) || {}, rows = v.hidden ? [] : v.rows || [];
  const week = rows.length ? `<div><div class="lp-blkh"><h2 class="lp-hh">Last 4 weeks</h2><button type="button" class="lp-btn lp-btn--ghost" data-lp="fair">Fair share</button></div>${rows.map((x) => `<div class="lp-rw">${av(m, x.id)}<div class="lp-tx"><b>${esc(m.real(x.id))}</b><span>${x.count} ${x.count === 1 ? 'chore' : 'chores'}, ${x.minutes} min</span></div><div class="lp-bar"><i style="width:${Math.round(x.share * 100)}%"></i></div><span style="width:44px;text-align:right">${Math.round(x.share * 100)}%</span></div>`).join('')}</div>` : '';
  const need = m.b.all.filter((r) => (r.status === 'overdue' || r.status === 'today') && r.supplies.length && !r.supplies.every((s) => m.ui.groc.has(s)));
  const sup = need.length ? `<div class="lp-card"><h2 class="lp-hh">Supplies to check</h2>${need.slice(0, 4).map((r) => `<div class="lp-rw"><div class="lp-tx"><b>${esc(r.supplies.join(', '))}</b><span>For ${esc(r.name)}</span></div>${btn('c.sup|' + r.id, 'Add to Grocery', 'sec', 'shopping-basket')}</div>`).join('')}</div>` : '';
  return `<div class="lp-stack">${week}${sup}</div>`;
}
const pages = {
  async today(m, eng, U) {
    const mine = who(m, U), open = m.b.all.filter((r) => !m.doneEntry(r.id) && !r.moved && mine(r)), wk = addDays(m.b.today, 7);
    const lateR = open.filter((r) => r.status === 'overdue'), todayR = open.filter((r) => r.status === 'today'), next = open.filter((r) => r.status === 'upcoming' && r.nd && r.nd <= wk).sort((a, b) => a.nd.localeCompare(b.nd));
    const done = m.doneRows().filter((h) => U.who === 'all' || m.doneBy(h).includes(U.who));
    const main = group('Late', lateR.map((r) => row(m, r)), 'lp-neg') + group('Today', todayR.map((r) => row(m, r))) + group('Done today', done.map((h) => doneRow(m, h))) + group('Later this week', next.map((r) => row(m, r, true)));
    return `<div class="lp-cols"><div>${main || '<p class="lp-lead">Nothing due this week.</p>'}</div>${await side(m, eng)}</div>`;
  },
  async all(m, eng, U) {
    const q = U.q.trim().toLowerCase(), rows = m.b.all.filter((r) => who(m, U)(r) && (!q || (r.name + ' ' + r.room).toLowerCase().includes(q))), rooms = [...new Set(rows.map((r) => r.room || 'Home'))];
    const body = rooms.map((room) => `<tr class="grp"><td colspan="5">${ic(roomIcon(room))} ${esc(room)}</td></tr>` + rows.filter((r) => (r.room || 'Home') === room).map((r) => `<tr><td><button type="button" data-act="c.open|${r.id}">${esc(r.name)}</button></td><td class="lite">${esc(r.freq || '')}</td><td><span class="lp-who">${av(m, r.who)}${r.who ? esc(m.real(r.who)) : 'Nobody'}</span></td><td class="${r.status === 'overdue' ? 'lp-neg' : 'lite'}">${r.status === 'overdue' ? late(r) : r.status === 'today' ? 'Today' : r.nd ? esc(fmtShort(r.nd)) : ''}</td><td class="n">${ibtn('c.open|' + r.id, 'chevron-right', 'Open ' + r.name)}</td></tr>`).join('')).join('');
    return `<div class="lp-row"><label class="lp-find">${ic('search')}<input id="lp-cq" data-lpq value="${esc(U.q)}" placeholder="Search chores" aria-label="Search chores" autocomplete="off"></label><span class="lp-sp"></span><span class="lp-lead">${rows.length} chores in ${rooms.length} rooms</span></div>` +
      (rows.length ? `<table class="lp-tbl"><thead><tr><th>Chore</th><th>How often</th><th>Whose turn</th><th>Next</th><th></th></tr></thead><tbody>${body}</tbody></table>` : '<p class="lp-lead">No chore matches.</p>');
  },
  async fair(m, eng) {
    const v = (await eng.fair.view()) || {}, rot = await eng.rotation.get(), me = m.me(), acc = rot.accepted || {};
    const rows = v.rows || [], weeks = v.weeks || [], col = (id) => (id === me ? 'var(--p1)' : 'var(--p2)');
    const left = v.hidden ? `<p class="lp-lead">The split is hidden for you. Others still see theirs.</p><p style="margin-top:12px">${btn('c.fair.hide|0', 'Show it again')}</p>`
      : `<h2 class="lp-hh">Who did how much</h2><div class="lp-kv">${rows.map((r) => `<div><b>${Math.round(r.share * 100)}%</b><span>${esc(m.real(r.id))}, ${r.count} chores, ${r.minutes} min</span></div>`).join('')}</div>` +
        `<div class="lp-bars" role="img" aria-label="Share by week">${weeks.map((w) => `<div><span class="g">${w.people.map((p) => `<i style="height:${Math.round(p.share * 100)}%;background:${col(p.id)}"></i>`).join('')}</span>${esc(fmtShort(w.from))}</div>`).join('')}</div>` +
        (v.line ? `<div class="lp-blk"><h2 class="lp-hh">Is the load fair?</h2><p class="lp-lead">${esc(v.line)}</p>${btn('c.ins.open', 'Why?', 'ghost')}</div>` : '');
    const state = rot.mode === 'fair' ? `<span class="lp-pill">${ic('check')}On, everyone agreed</span><p class="lp-lead" style="margin:10px 0">The next turn goes to whoever did less lately.</p>${btn('c.rot.back', 'Back to taking turns')}`
      : rot.proposedBy ? `<p class="lp-lead">${rot.proposedBy === me ? 'You suggested' : esc(m.name(rot.proposedBy)) + ' suggested'} a fair rotation. It starts once everyone agrees.</p>${m.people().map((p) => `<div class="lp-rw">${av(m, p)}<div class="lp-tx"><b>${esc(p === me ? 'You' : m.name(p))}</b></div><span class="lp-pill">${acc[p] ? ic('check') + 'Agreed' : 'Waiting'}</span></div>`).join('')}<div class="lp-row" style="margin-top:12px">${acc[me] ? '' : btn('c.rot.accept', 'Agree', 'pri')}${btn('c.rot.decline', 'Not yet')}</div>`
        : `<p class="lp-lead" style="margin-bottom:12px">Chores take turns. A fair rotation hands each job to whoever did less lately.</p>${m.people().length > 1 ? btn('c.rot.propose', 'Suggest a fair rotation') : ''}`;
    return `<div class="lp-cols"><div>${left}</div><div class="lp-stack"><div class="lp-card"><h2 class="lp-hh">Rotation</h2>${state}</div>${v.hidden ? '' : `<div>${btn('c.fair.hide|1', 'Hide this view for me')}</div>`}</div></div>`;
  },
  async history(m, eng, U) {
    const all = (await eng.log.list({ days: 28 })).filter((h) => !h.kind), q = U.hq.trim().toLowerCase(), name = (h) => (m.rowOf(h.choreId) || {}).name || h.task || 'Chore';
    const rows = all.filter((h) => (U.who === 'all' || m.doneBy(h).includes(U.who)) && (!q || (name(h) + ' ' + m.doneBy(h).map((p) => m.real(p)).join(' ') + ' ' + (h.notes || '')).toLowerCase().includes(q))).sort((a, b) => String(b.date + (b.at || '')).localeCompare(String(a.date + (a.at || ''))));
    return `<div class="lp-kv"><div><b>${all.length}</b><span>Chores done, last 4 weeks</span></div></div><div class="lp-row"><label class="lp-find">${ic('search')}<input id="lp-hq" data-lphq value="${esc(U.hq)}" placeholder="Search history" aria-label="Search history" autocomplete="off"></label><span class="lp-sp"></span>${btn('c.page|history', 'Edit and stats', 'sec', 'pencil')}${btn('c.page|backup', 'Export', 'sec', 'download')}</div>` +
      (rows.length ? `<table class="lp-tbl"><thead><tr><th>When</th><th>Chore</th><th>Who</th><th class="n">Took</th></tr></thead><tbody>${rows.slice(0, 80).map((h) => `<tr><td class="lite">${esc(h.date === m.b.today ? 'Today' : fmtShort(h.date))}${h.at ? ' ' + esc(m.fmtT(h.at)) : ''}</td><td>${esc(name(h))}</td><td><span class="lp-who">${av(m, m.doneBy(h)[0])}${esc(m.doneBy(h).map((p) => m.real(p)).join(' and '))}</span></td><td class="n lite">${h.took ? h.took + ' min' : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="lp-lead">Nothing matches.</p>');
  },
  async points(m, eng) {
    const s = await eng.points.get(), st = await eng.points.standings(), bal = await eng.points.balance();
    const onoff = `<div class="lp-row">${s.on ? btn('c.pts.on|0', 'Switch points off') : btn('c.pts.on|1', 'Switch points on', 'pri')}${btn('c.page|points', 'Points settings', 'sec', 'settings')}</div>`;
    if (!s.on) return `<p class="lp-lead" style="margin-bottom:12px">Points and rewards are off until you switch them on.</p>${onoff}`;
    const rw = s.rewards.map((r) => `<div class="lp-rw"><span class="lp-ci a">${ic('trophy')}</span><div class="lp-tx"><b>${esc(r.name)}</b><span>${r.cost} points</span></div>${btn('c.rw.redeem|' + r.id, 'Claim', 'sec', '', bal.left < r.cost ? ' disabled' : '')}</div>`).join('');
    return `<div class="lp-cols"><div><div class="lp-kv">${(st.rows || []).map((r) => `<div><b>${r.points}</b><span>${esc(m.real(r.id))}</span></div>`).join('')}</div><div class="lp-blkh"><h2 class="lp-hh">Rewards</h2>${btn('c.page|points', 'Add a reward', 'ghost', 'plus')}</div>${rw || '<p class="lp-lead">No rewards yet.</p>'}</div><div class="lp-stack"><div><h2 class="lp-hh">You have ${bal.left} points</h2><p class="lp-lead">A finished chore earns points by its effort.</p></div>${onoff}</div></div>`;
  },
};

export async function mountLaptop(el, { handle, tab }) {
  const { widget, model: m, engine: eng } = handle, U = { who: 'all', q: '', hq: '' };
  const page = mountPage(el, { app: 'chores', title: 'Chores', tab: tab || 'today',
    tabs: [['today', 'Today'], ['all', 'All chores'], ['fair', 'Fair share'], ['history', 'History'], ['points', 'Points and rewards']],
    draw: async (t) => {
      await widget.ensure();
      const seg = `<div class="lp-seg" role="group" aria-label="Whose chores">${[['all', 'Everyone'], ...m.people().map((p) => [p, m.real(p)])].map(([k, l]) => `<button type="button" data-lpwho="${esc(k)}" aria-pressed="${U.who === k}">${esc(l)}</button>`).join('')}</div>`;
      const tools = seg + btn('c.add.open', 'Add a chore', 'pri', 'plus');
      const more = [[['house', 'Set up your rooms', 'c.setup.open'], ['bell', 'Reminders', 'c.rem.open'], ['clock', 'Pause chores', 'c.hold.open'], ['leaf', 'Seasons and projects', 'c.page|season'], ['cloud-sun', 'Weather', 'c.page|weather']],
        [['user', 'People and you', 'c.page|people'], ['link', 'Helper links', 'c.page|helpers'], ['calendar-days', 'Link to Schedule', 'c.page|link']],
        [['zap', 'Automations', 'c.am.open'], ['sparkles', 'Insights', 'c.ins.open'], ['list-checks', 'Today’s plan', 'c.page|daily'], ['trophy', 'Allowance', 'c.page|allowance'], ...(m.schedule ? [['copy-plus', 'Merge old lists', 'c.merge.open']] : []), ['layout-grid', 'Connections', 'c.page|services'], ['download', 'Backup and restore', 'c.page|backup']]];
      if (!m.b.all.length && t === 'today') return { tools: btn('c.add.open', 'Add a chore', 'pri', 'plus'), more, body: empty('spray-can', 'Pick your rooms', 'Tick the rooms you have and the usual chores appear, shared fairly.', btn('c.setup.open', 'Set up your rooms', 'pri', 'house') + btn('c.add.open', 'Add a chore', 'sec', 'plus')) };
      const lateN = m.b.all.filter((r) => (r.status === 'overdue' || r.status === 'today') && !m.doneEntry(r.id) && !r.moved).length;
      return { tools, more, counts: { today: lateN }, body: await pages[t](m, eng, U) };
    } });
  el.addEventListener('click', (e) => { const w = e.target.closest('[data-lpwho]'); if (w) { U.who = w.dataset.lpwho; page.draw(); } });
  el.addEventListener('input', (e) => { const t = e.target; if (t.matches('[data-lpq]')) { U.q = t.value; page.draw(); } else if (t.matches('[data-lphq]')) { U.hq = t.value; page.draw(); } });
  widget.setHost({ refresh: () => (el.isConnected ? page.draw() : null) });
  await page.draw();
  return page;
}
