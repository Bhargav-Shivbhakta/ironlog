// The widget bodies S (all / one), M, L, Wide, Tall: ported from design/widgets/pledge.html (body, prow, stamps, moments, ticketMini, prize) onto the model.
// Same markup and controls; the pledges come from the engine, so any number of pledges and people work.
import { ic, esc, btn, tk, ibtn, meter } from './html.js';
import { plural } from './model.js';
import { SRC } from '../../engines/pledge/sources.js';
import { clock } from '../../engines/pledge/stats.js';

// the source of a self-ticking pledge as a coloured tag: its app's icon and name (Water wears Today's colour, as in design/pledge-10.html)
const APPS = { schedule: ['Schedule', 'schedule'], training: ['Training', 'training'], diet: ['Diet', 'diet'], skin: ['Skin', 'skin'], chores: ['Chores', 'chores'], todo: ['To-Do', 'todo'], water: ['Water', 'today'], clock: ['Clock', 'clock'], today: ['Today', 'today'] };
export function srcTag(type) {
  const d = SRC[type]; if (!d) return ''; const [name, col] = APPS[d.app] || [d.g, 'pledge'];
  return `<span class="d-src" data-app="${col}">${ic(d.icon, 'icon--s')}${esc(name)}</span>`;
}
export function srcLine(m, r, short) {
  const d = r.linked && r.dueToday && r.p.src && SRC[r.p.src.type]; if (!d) return esc(m.sub(r, short));
  const [name, col] = APPS[d.app] || [d.g, 'pledge'], at = r.p.at && r.p.at[m.b.today];
  return `<span class="d-src" data-app="${col}">${ic(d.icon, 'icon--s')}${esc(name)}</span><span class="d-srct">${r.today ? 'Ticked itself' + (at != null ? ' at ' + clock(at) : '') : 'Ticks itself'}</span>`;
}

const tileNum = (big, small) => `<div class="t-big">${big}<small>${small}</small></div>`;
const checkBtn = (r, cls) => r.today
  ? `<button type="button" class="btn btn--neutral btn--s${cls ? ' ' + cls : ''}" data-act="p.check|${r.id}" aria-label="Checked in today for ${esc(r.p.title)}. Tap to undo">${ic('check', 'icon--s')}<span>Checked in</span></button>`
  : btn('check|' + r.id, 'Check in', 'btn--primary' + (cls ? ' ' + cls : ''), 'check', ` aria-label="Check in today: ${esc(r.p.title)}"`);
export const summary = (m) => { const d = m.due(), k = m.kept(); return `<div class="sumline"><span class="grow">${k.length === d.length && d.length ? '<b>Every pledge kept today</b>' : `<b>${k.length} of ${d.length}</b> kept today`}</span><span class="pill" aria-label="Best streak ${m.best()} days">${ic('flame')}${m.best()}</span></div>`; };
const sumBtn = (m) => `<button type="button" class="linkline sumbtn" data-act="p.sheet|all" aria-label="All pledges">${summary(m).replace('<div class="sumline">', '<span class="sumline grow">').replace(/<\/div>$/, '</span>')}${ic('chevron-right', 'chev')}</button>`;

export function stamps(m, r, drop, big) {
  const h = m.week(r).map((s) => `<button type="button" class="stamp ${s.cls}" data-act="p.day|${r.id}~${s.date}"${s.ok ? '' : ' disabled'} aria-label="${esc(s.label)}${/today/.test(s.cls) ? ', today' : ''}: ${s.state}${s.ok ? '. Tap to ' + (/\bon\b/.test(s.cls) ? 'untick' : 'tick') : ''}"><span>${/^on/.test(s.cls) ? ic('check') : /^miss/.test(s.cls) ? ic('x') : s.label.charAt(0)}</span></button>`).join('');
  return `<div class="stamps2${big ? ' stamps2--big' : ''}" role="group" aria-label="This week for ${esc(r.p.title)}"${drop ? ` data-drop="${drop}"` : ''}>${h}</div>`;
}
// one pledge row: the check-in tick (or the "ticks itself" mark), the name and its line (tap for the ticket)
export function prow(m, r, o = {}) {
  const lead = r.linked || r.quit
    ? `<span class="ico-auto" role="img" aria-label="${r.today ? 'Kept today' : r.linked ? 'Ticks itself' : 'Kept unless you slip'}">${ic(r.linked ? (r.today ? 'circle-check' : 'zap') : 'shield-check')}</span>`
    : tk('check|' + r.id, r.today, (r.today ? 'Undo check-in: ' : 'Check in: ') + r.p.title, !r.dueToday);
  return `<div class="wl${r.today ? ' done-ok' : ''}${r.dueToday ? '' : ' off'}"${o.drop ? ` data-drop="${o.drop}"` : ''}>${lead}<button type="button" class="tn" data-act="${o.sel ? 'p.sel|' : 'p.sheet|ticket~'}${r.id}"${o.sel && m.ui.sel === r.id ? ' aria-current="true"' : ''}><span class="tt" title="${esc(r.p.title)}">${esc(r.p.title)}</span><small>${o.tag ? srcLine(m, r, o.short) : esc(m.sub(r, o.short))}</small></button>${o.stamps ? '' : o.chev ? ic('chevron-right', 'icon--s chev') : ''}</div>${o.stamps ? stamps(m, r, o.drop) : ''}`;
}
export function prize(m, r) {
  const pz = m.prizeOf(r), c = r.c; if (!pz) return '';
  const img = r.p.prize && r.p.prize.image ? `<img class="prize-img" src="${esc(r.p.prize.image)}" alt="" loading="lazy">` : ic('gift');
  return `<div class="prize">${img}<div class="grow"><div class="meter-top"><b>${esc(pz)}</b><span>${c.need ? plural(c.need, 'more tick') : 'Earned'}</span></div>${meter(c.done / Math.max(1, c.totalDue - c.allowed))}</div></div>`;
}
// kept pledges (Claim) and failed ones (Start over), as lines inside the widget
export function moments(m, dropBase) {
  return m.finished().map((r) => r.st === 'kept'
    ? `<div class="moment"${dropBase ? ` data-drop="${dropBase + 2}"` : ''}>${ic('gift')}<button type="button" class="mt mt-btn" data-act="p.sheet|ticket~${r.id}"><b>${esc(r.p.title)} is kept</b><small>${m.prizeOf(r) ? 'Your prize: ' + esc(m.prizeOf(r)) : 'Every tick you needed'}</small></button>${btn('claim|' + r.id, 'Claim', 'btn--primary')}</div>`
    : `<div class="moment moment--plain"${dropBase ? ` data-drop="${dropBase}"` : ''}>${ic('rotate-ccw')}<button type="button" class="mt mt-btn" data-act="p.sheet|ticket~${r.id}"><b>${esc(r.p.title)} · ${r.c.missed} missed</b><small>${plural(r.c.allowed, 'miss', 'misses')} ${r.c.allowed === 1 ? 'was' : 'were'} allowed</small></button>${btn('restart|' + r.id, 'Start over', 'btn--secondary')}</div>`).join('');
}
export function ticketMini(m, r) {
  if (!r) return '';
  return `<div class="tk-mini"><div class="wrow"><div class="grow"><p class="tk-t">${esc(r.p.title)}</p><p class="wsub">Day ${dayNo(m, r)} of ${r.p.length} · ${r.linked ? 'ticks itself from ' + esc(m.srcName(r.p)) : 'I tick it'}</p></div>${!r.linked && !r.quit && r.dueToday ? checkBtn(r) : ''}</div>${stamps(m, r, 0, true)}` +
    `<div class="kv" style="--n:3"><div><small>Streak</small><b>${r.c.streak}</b></div><div><small>Missed</small><b>${r.c.missed} of ${r.c.allowed}</b></div><div><small>Days left</small><b>${r.c.daysLeft}</b></div></div>${prize(m, r)}</div>`;
}
export const dayNo = (m, r) => Math.max(1, Math.min(r.p.length, Math.round((Date.parse(m.b.today) - Date.parse(r.p.start)) / 864e5) + 1));
const empty = (m) => { const last = (m && m.rows ? m.rows() : []).filter((r) => r.st !== 'active').pop(); return `<div class="wempty"><p class="wq">${last ? 'Last: ' + (last.st === 'kept' ? 'kept' : last.st) : 'No pledges yet'}</p><p class="wsub">${last ? esc(last.p.title) : 'Make one promise you can keep.'}</p><div class="wfoot">${btn('new', last ? 'Start a new pledge' : 'New pledge', 'btn--primary', 'plus')}</div></div>`; };

export function bodyOne(m) {
  const r = m.row(m.ui.sel) || m.active()[0] || m.finished()[0]; if (!r) return empty(m);
  if (r.st !== 'active') return tileNum(r.st === 'kept' ? 'Kept' : '—', '') + `<p class="wsub">${esc(r.p.title)}</p><div class="wfoot">${btn('sheet|ticket~' + r.id, 'Open', 'btn--secondary')}</div>`;
  return tileNum(r.c.streak, 'day streak') + `<p class="wsub" data-drop="1">${esc(r.p.title)}</p><div class="wfoot">${!r.linked && !r.quit && r.dueToday ? checkBtn(r) : btn('sheet|ticket~' + r.id, 'Open', 'btn--secondary')}</div>`;
}
export function body(m, size) {
  if (!m.b || (!m.active().length && !m.finished().length)) return empty(m);
  const d = m.due(), k = m.kept(), nx = m.nextSelf(), rows = m.order();
  if (size === 'S') return tileNum(k.length + ' of ' + d.length, 'kept') + `<div class="t-segs" aria-hidden="true" data-drop="2">${d.map((r) => `<i class="${r.today ? 'f' : ''}"></i>`).join('')}</div><p class="wsub" data-drop="1">${nx ? 'Next: ' + esc(nx.p.title) : 'All kept today'}</p><div class="wfoot">${nx ? btn('check|' + nx.id, 'Check in', 'btn--primary', 'check', ` aria-label="Check in today: ${esc(nx.p.title)}"`) : btn('sheet|all', 'All pledges', 'btn--secondary')}</div>`;
  if (size === 'M') { const still = rows.filter((r) => r.dueToday && !r.today && !r.linked && !r.quit); return sumBtn(m) + (still.length ? still : rows).slice(0, 2).map((r, i) => prow(m, r, { short: true, drop: i ? 1 : null })).join(''); }
  if (size === 'L') return sumBtn(m) + rows.map((r) => prow(m, r, { short: true, drop: r.dueToday ? null : 2 })).join('') + `<div class="wfoot wfoot--col">${moments(m, 1)}</div>`;
  if (size === 'W') { const sel = m.row(m.ui.sel) || rows[0]; return `<div class="wcols"><div class="wcol">${sumBtn(m)}${rows.map((r, i) => prow(m, r, { short: true, sel: true, drop: i >= 2 ? 100 - i : null })).join('')}<div class="wcol-foot">${moments(m, 0)}</div></div><div class="wcol wcol--side">${ticketMini(m, sel)}</div></div>`; }
  return sumBtn(m) + rows.map((r) => `<div class="tp">${prow(m, r, { short: true, stamps: true })}</div>`).join('') + `<div class="wfoot wfoot--col">${moments(m, 1)}</div>`;
}
export const headTools = (m, size) => (size === 'S' || size === 'M' ? '' : ibtn('new', 'plus', 'New pledge') + ibtn('sheet|more', 'ellipsis', 'More Pledge options'));
export const headMeta = (m, size) => { if (size !== 'M' || !m.b) return ''; return `${m.kept().length} of ${m.due().length} kept today`; };
