// The widget bodies (S, M, L, Wide, Tall) and the rows they share, translated one for one from the approved mockup design/widgets/schedule.html.
import { ic, esc, btn, tk, ibtn, chip, seg, bar, dur } from './html.js';
import { DAY_SHORT, DAY_LONG, LINK_LABEL, dom, longDate } from './model.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { timeText } from '../../core/ui/time-text.js';
import { stepAt } from '../../engines/schedule/remind.js';

export const bannerHTML = (m) => {
  const b = m.b && m.b.banner; if (!b) return '';
  return `<div class="scard scard--one banner" role="group" aria-label="Reminder"><span class="t"><b class="bt-row">${b.start ? `<span class="bt">${esc(timeText(b.start) || b.start)}</span>` : ''}<span class="bn">${esc(b.start ? String(b.title).replace(/\s+at\s+\d{1,2}:\d{2}\s*$/, '') : b.title)}</span></b></span><span class="sc-b">${b.canDone ? btn('bn.done', 'Done', 'btn--primary') : ''}${btn('bn.snooze', '10 min', 'btn--secondary')}${ibtn('bn.x', 'x', 'Dismiss this reminder')}</span></div>`;
};

export const ref = (x) => x.date + '~' + x.id;
const urlOf = (x) => x.link && x.link.app === 'url';
const linkName = (x) => (urlOf(x) ? 'the video call' : x.link ? LINK_LABEL[x.link.app] || x.link.label || '' : '');
const isEv = (x) => x.type === 'event' || x.type === 'travel' || x.type === 'source';

export function sub(m, x) {
  const s = x.state;
  if (x.type === 'travel') return `<small>${x.minutes} min travel</small>`;
  if (s === 'now' && x.type === 'block') { const st = x.steps && x.steps.length ? stepAt(x.steps, m.b.now - x.start) : null; return st && st.step ? `<small class="nowsub">Now · ${esc(st.step.title || 'Step ' + (st.index + 1))} · ${dur(st.left)} left</small>` : `<small class="nowsub">Now · ${dur(x.end - m.b.now)} left</small>`; }
  if (s === 'missed') return '<small class="miss">Time passed, not ticked</small>';
  const b = [];
  if (x.type === 'event') b.push(urlOf(x) ? 'Video call' : x.where || (x.shared ? 'Shared event' : 'Appointment'));
  else if (x.type === 'source') b.push((x.link && x.link.label) || x.appLabel || 'Other app');
  else {
    const L = m.linkedOf(x.date, x.id), t = (L.tasks || []).filter((q) => !q.done).length, c = (L.chores || []).filter((q) => !q.done).length, k = (L.skin || []).length, ml = (L.diet || [])[0];
    if (t) b.push(t + (t > 1 ? ' tasks' : ' task')); if (c) b.push(c + (c > 1 ? ' chores' : ' chore'));
    if (k) b.push((L.skin || []).filter((q) => q.done).length + ' of ' + k + ' steps');
    if (ml) b.push(ml.done ? 'Eaten' + (ml.kcal ? ' · ' + ml.kcal + ' kcal' : '') : ml.kcal ? ml.kcal + ' kcal planned' : 'Planned');
    if (x.moves && x.movedAt) b.push('Moved');
  }
  return b.length ? `<small>${esc(b.join(' · '))}</small>` : '';
}
export function row(m, x, o = {}) {
  const s = x.state, ev = isEv(x), when = timeText(x.startHM);
  // a chore from Chores on the day is ticked here like a block (rating gap 13: one kind of circle means "tick", not a link icon beside ticks)
  const chore = x.type === 'source' && /^chores:/.test(String(x.id)) && m.apps && m.apps.chores && m.apps.chores.tick;
  const lead = chore ? tk('lk.tick|chores~' + String(x.id).slice(7) + '~' + (x.done ? 0 : 1), !!x.done, (x.done ? 'Untick ' : 'Done: ') + x.title) : ev ? `<span class="mk" aria-hidden="true">${ic(x.type === 'travel' ? 'footprints' : x.type === 'source' ? 'link' : 'calendar-days')}</span>` : tk('b.tick|' + ref(x), x.done, (x.done ? 'Untick ' : 'Tick ') + x.title);
  const lk = o.link && ((urlOf(x) && s !== 'past') || (s === 'now' && x.link && x.link.app !== 'url'));
  const prog = s === 'now' && x.type === 'block' && x.end > x.start ? Math.min(1, Math.max(0, (m.b.now - x.start) / (x.end - x.start))) : null;
  return `<div class="wl ${({ done: 'done', now: 'now', missed: 'missed', past: 'past' })[s] || ''}${ev ? ' ev' : ''}${o.fit ? ' fitrow' : ''}${o.lead ? ' fitlead' : ''}${o.keep ? ' keep' : ''}${o.edge ? ' nowedge' : ''}${prog != null ? ' prog' : ''}${o.dtl ? ' dtl-it' : ''}"${prog != null || o.dtl ? ` style="${prog != null ? '--p:' + prog.toFixed(3) + ';' : ''}${o.dtl ? '--h:' + o.dtl.h + 'px;--c:' + o.dtl.c : ''}"` : ''}>${lead}<button type="button" class="rowbtn" data-act="s.b.open|${ref(x)}" ><span class="t"><span class="tt">${esc(x.title)}</span>${o.bare ? '' : sub(m, x)}</span><span class="v">${when}</span><span class="sr-only">${ev ? ', event. ' : '. '}Open</span></button>` +
    (lk ? `<button type="button" class="icon-btn lk" data-act="s.b.link|${ref(x)}" aria-label="Open ${esc(linkName(x))}">${ic(urlOf(x) ? 'video' : 'external-link')}</button>` : o.link ? '<span class="lk-sp" aria-hidden="true"></span>' : '') + '</div>';
}
export const focusPill = (m) => { const f = m.focus && m.focus(); if (!f) return ''; return `<div class="fpill" role="group" aria-label="Focus session">${ic('timer', 'icon--s')}<span class="ft"><b data-focus-left>${f.left}</b><small>${esc(f.label)}</small></span>${ibtn('f.pause', f.paused ? 'play' : 'pause', f.paused ? 'Resume focus' : 'Pause focus')}${ibtn('f.end', 'x', 'End focus')}</div>`; };
export function meterLine(m, i) {
  const d = m.b.days[i], c = d.progress, n = i === 0 ? m.nextUp() : null;
  return `<div class="meter"><div class="meter-top"><b>${c.done} of ${c.total} done</b><span>${n ? 'Next ' + timeText(n.startHM) : i === 0 ? 'Day done' : DAY_SHORT[weekday(d.date)] + ' ' + dom(d.date)}</span></div>${bar(c.total ? c.done / c.total : 0)}</div>`;
}
export function sumLine(m) {
  const k = m.counts(0), o = m.openMin(), f = m.b.focus.minutes || 0;
  return `<button type="button" class="sumline" data-act="s.day.open"><span><span class="sl1"><b>${k.tasks}</b> tasks · <b>${k.chores}</b> chores left</span><span class="sl2">${dur(o)} free · ${f} min focus</span></span>${ic('chevron-right')}</button>`;
}
export const viewSeg = (m) => seg('v', [['0', 'Today'], ['1', 'Tomorrow'], ['week', 'Week']], String(m.ui.view > 1 ? m.ui.view : m.ui.view), 'Day', true);
export function dayHead(m) { const v = m.ui.view; if (v === 'week' || v < 2) return ''; return `<div class="dayback"><span>${esc(longDate(m.b.days[v].date))}</span><button type="button" class="lnk" data-act="s.v|0">Back to today</button></div>`; }
export function weekTiles(m) {
  return '<div class="wtiles">' + m.b.days.map((d, i) => { const its = m.items(i), ev = its.filter((x) => x.type === 'event'), wd = weekday(d.date);
    return `<button type="button" class="wtile${i === 0 ? ' is-today' : ''}" data-act="s.v.day|${i}" aria-label="${esc(DAY_LONG[wd] + ' ' + dom(d.date) + ': ' + its.length + ' items. Show this day')}"><b>${i === 0 ? 'Today' : DAY_SHORT[wd] + ' ' + dom(d.date)}</b><small>${ev.length ? esc(ev[0].title) + ' ' + timeText(ev[0].startHM) : its.filter((x) => x.type === 'block').length + ' blocks'}</small></button>`; }).join('') +
    '<button type="button" class="wtile wtile--all" data-act="s.week.open"><b>Full week</b><small>List, grid, add</small></button></div>';
}
export const tools = () => ibtn('srch.open', 'search', 'Search Schedule') + ibtn('add.open', 'plus', 'Add to Schedule') + ibtn('menu|more', 'ellipsis', 'More Schedule options', ' aria-haspopup="menu"');

// the cards on top: a replan proposal (always a tap), the morning and evening review, waiting automations
// "Your day: Deep work 09:00, Team call 14:00. Looks right?" -> the question first, then the blocks
const reviewLine = (t) => { const b = String(t).replace(/^Your day: /, '').replace(/(^|[^\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/g, (x, pre, h, mi) => pre + (timeText(h + ':' + mi) || h + ':' + mi)), q = /\s*(Looks right\?)\s*$/.exec(b); return q ? q[1] + ' ' + b.slice(0, q.index) : b; };
export function cardsHTML(m, size) {
  if (size === 'S' || size === 'M') return '';
  const b = m.b, bn = bannerHTML(m); if (bn) return bn;                      // one compact card at a time: a reminder, else missed blocks, else a review
  const rp = b.replan && b.replan.card;
  if (rp && b.replan.moves.length) return `<div class="scard scard--one scard--missed" role="group" aria-label="Missed blocks"><span class="t"><b>${esc(rp.title)}</b></span><span class="sc-b">${btn('rp.open', 'Review', 'btn--plain')}</span></div>`;
  const c = b.cards[0]; if (!c) return '';
  return `<div class="scard scard--one" role="group" aria-label="${esc(c.title)}"><span class="t"><button type="button" class="scard-t" data-act="s.rv.open|${esc(c.kind)}"><b>${esc(reviewLine(c.text))}</b></button></span><span class="sc-b">${c.yes ? btn('rv.yes|' + c.kind, esc(c.yes), 'btn--primary') : btn('rv.open|' + c.kind, c.no ? esc(c.no) : 'Open', 'btn--secondary')}</span></div>`;
}

export function wS(m) {
  const c = m.current();
  if (c) return `<p class="nowk">Now · ${dur(c.end - m.b.now)} left</p><button type="button" class="nown" data-act="s.b.open|${ref(c)}" aria-label="${esc(c.title)}, until ${timeText(c.endHM)}. Open block"><span>${esc(c.title)}</span></button><div class="wfoot">${btn('b.tick|' + ref(c), 'Done', 'btn--secondary')}</div>`;
  const n = m.nextUp(); if (!n) return '<p class="nowk">Day done</p><p class="wsub">Every block is ticked.</p>';
  return `<p class="nowk">Up next · ${timeText(n.startHM)}</p><button type="button" class="nown" data-act="s.b.open|${ref(n)}"><span>${esc(n.title)}</span></button><div class="wfoot">${btn('b.open|' + ref(n), 'Open', 'btn--secondary')}</div>`;
}
export function wM(m) {
  const c = m.current(), its = m.items(0).filter((x) => x.type !== 'travel' && x.start > m.b.now && x.cat !== 'sleep'), r = (c ? [c] : []).concat(its).slice(0, 2);
  return r.map((x) => row(m, x)).join('') + `<div class="mfoot">${meterLine(m, 0)}</div>`;
}
export function dayList(m, d, n, o) {
  let its = m.items(d).filter((x) => x.cat !== 'sleep' || x.type !== 'block');
  if (!its.length) return `<p class="empty-s">${(m.b.settings.hidden || []).length ? 'Nothing to show: some categories are hidden.' : 'Nothing planned.'}</p>`;
  let look = false;
  if (n) { const f = its.findIndex((x) => x.end > m.b.now); let i = d === 0 ? Math.max(0, f - 1) : 0; if (i < 0) i = Math.max(0, its.length - n); look = d === 0 && f > 0; its = its.slice(i, i + n); }
  // what must stay on the card however little room there is: the block that is on now and the next two
  let next = 0; const keep = d === 0 && n ? new Set(its.filter((x) => x.state === 'now' || (x.start > m.b.now && !x.done && next++ < 2))) : new Set();
  // Today: the time now as a line above the first thing still to come, when nothing is on right now (rating gap 5); a block on now fills up as it goes
  const edge = d === 0 && !its.some((x) => x.state === 'now') ? its.findIndex((x, k) => k > 0 && x.start >= m.b.now && its[k - 1].start < m.b.now) : -1;
  return its.map((x, k) => row(m, x, { link: o && o.link, fit: (n && k >= 1) || (look && k === 0) || (o && o.fitAll), lead: look && k === 0, keep: keep.has(x), edge: k === edge })).join('');
}
// The day as a timeline (CEO 2026-12-24, MOCKUP-timeline-main-view): every row of the old list, in time order, each as tall as it is long (within limits),
// open time between them as its own row ("1 h 15 min free", it opens Fit it in), the time now as a line, and the block on now filling up. The rows are the
// list's own (same tick, open and link controls), so nothing the list could do is lost; the timeline scrolls inside the card to the time now (fit.js).
export const DTL = { pxPerMin: 1.1, min: 52, max: 176, gapMin: 30 };
export function dayTimeline(m, d) {
  const its = m.items(d).filter((x) => x.cat !== 'sleep' || x.type !== 'block');
  if (!its.length) return `<p class="empty-s">${(m.b.settings.hidden || []).length ? 'Nothing to show: some categories are hidden.' : 'Nothing planned.'}</p>`;
  const today = d === 0, edge = today && !its.some((x) => x.state === 'now') ? its.findIndex((x, k) => k > 0 && x.start >= m.b.now && its[k - 1].start < m.b.now) : -1;
  let out = '', last = null;
  its.forEach((x, k) => {
    if (last != null && x.start - last >= DTL.gapMin) { const g = x.start - last, nowIn = today && m.b.now >= last && m.b.now < x.start;
      out += `<button type="button" class="dtl-gap${nowIn ? ' nowgap' : ''}" data-act="s.ft.open" style="--h:${Math.round(Math.min(64, Math.max(28, g * 0.35)))}px${nowIn ? ';--n:' + ((m.b.now - last) / g).toFixed(3) : ''}"><span>${dur(g)} free</span></button>`; }
    const h = Math.round(Math.min(DTL.max, Math.max(DTL.min, (x.end - x.start) * DTL.pxPerMin)));
    out += row(m, x, { link: 1, edge: k === edge && !(last != null && x.start - last >= DTL.gapMin), dtl: { h, c: m.catColor(x.cat) } });
    last = Math.max(last == null ? x.end : last, x.end);
  });
  return `<div class="dtl" role="group" aria-label="${esc(today ? 'Today' : 'The day')}, in time order">${out}</div>`;
}
// To place on the day's timeline (the mockup's tray): a tap opens the timeline with that task picked
export const trayChips = (m) => { const t = (m.b.tray || []).slice(0, 4); return t.length ? `<div class="dtray" role="group" aria-label="Tasks to place"><p class="tsec">${ic('inbox', 'icon--s')}To place <small>${(m.b.tray || []).length}</small></p><div class="chips">${t.map((q) => `<button type="button" class="chip" data-act="s.tl.pickopen|${esc(String(q.id))}">${esc(q.title)}<small>${q.minutes || 30} min</small></button>`).join('')}</div></div>` : ''; };
export function wL(m) {
  const v = m.ui.view, body = `<div class="vrow">${viewSeg(m)}</div>${dayHead(m)}${focusPill(m)}`;
  if (v === 'week') return body + weekTiles(m);
  const k = m.counts(v), sub2 = v === 0 ? sumLine(m) : `<p class="wsub lsub">${m.b.days[v].progress.total} blocks · ${k.tasks} tasks · ${k.chores} chores</p>`;
  return cardsHTML(m, 'L') + body + (v === 0 ? meterLine(m, 0) : '') + (v === 0 ? trayChips(m) : '') + dayTimeline(m, v) + sub2;
}
export function wW(m) {
  const cats = m.b.days[0].cats.filter((c) => !['sleep', 'free', 'other'].includes(c.key)).slice(0, 8), hid = m.hidden();
  const chips = `<div class="catchips" role="group" aria-label="Show categories">${cats.map((c) => `<button type="button" class="chip" data-act="s.cat.tog|${c.key}" aria-pressed="${!hid.has(c.key)}"><span class="lead-dot" style="--c:${c.color}"></span>${esc(c.label)}</button>`).join('')}</div>`;
  const rank = (x) => (x.type === 'event' ? 0 : x.cat === 'training' || x.cat === 'work' ? 1 : 2);
  const cols = m.b.days.map((d, i) => { let its = m.items(i).filter((x) => x.type !== 'travel' && x.cat !== 'sleep'); if (i === 0) its = its.filter((x) => x.end > m.b.now);
    const show = its.slice().sort((a, b) => rank(a) - rank(b) || a.start - b.start).slice(0, 4).sort((a, b) => a.start - b.start), wd = weekday(d.date);
    return `<div class="wcol${i === m.ui.view ? ' is-sel' : ''}"><button type="button" class="wday" data-act="s.wk.day|${i}" aria-label="Show all of ${esc(DAY_LONG[wd] + ' ' + dom(d.date))}"><b>${i === 0 ? 'Today' : DAY_SHORT[wd] + ' ' + dom(d.date)}</b><small>${m.items(i).filter((x) => x.type !== 'travel').length} items</small></button>` +
      show.map((x) => `<button type="button" class="witem" data-act="s.b.open|${ref(x)}" style="--c:${m.catColor(x.cat)}" aria-label="${esc(x.title + ', ' + DAY_LONG[wd] + ' ' + timeText(x.startHM))}"><small>${timeText(x.startHM)}</small><span>${esc(x.title)}</span></button>`).join('') +
      `<button type="button" class="wadd" data-act="s.add.open|${i}" aria-label="Add to ${esc(DAY_LONG[wd])}">${ic('plus', 'icon--s')}</button></div>`; }).join('');
  return cardsHTML(m, 'W') + chips + `<div class="wweek">${cols}</div>`;
}
const linkedBlock = (m, key, label, icn, items, head) => '';
export function wT(m) {
  const v = m.ui.view === 'week' ? 'week' : m.ui.view, body = `<div class="vrow">${viewSeg(m)}</div>${dayHead(m)}${focusPill(m)}`; if (v === 'week') return body + weekTiles(m);
  const d = m.b.days[v], date = d.date, L = Object.entries(m.b.linked).filter(([k]) => k.startsWith(date + '|')).map(([, x]) => x);
  const pick = (k) => L.flatMap((x) => x[k] || []);
  const sec = (title, k, tickAct) => { const a = pick(k); return `<p class="tsec">${title} <small>${a.filter((q) => !q.done).length} ${k === 'chores' ? 'due' : 'left'}</small></p>` + (a.length ? a.map((q) => `<div class="wl${q.done ? ' done' : ''}">${tk(tickAct + '|' + k + '~' + q.id + '~' + (q.done ? 0 : 1), q.done, (q.done ? 'Untick ' : 'Done: ') + q.title)}${k === 'tasks' ? `<button type="button" class="rowbtn" data-act="s.tk.open|${esc(q.id)}">` : ''}<span class="t"><span class="tt">${esc(q.title)}</span><small>${esc(q.detail || '')}${q.late ? ' · <span class="late">late</span>' : ''}</small></span>${k === 'tasks' ? '<span class="sr-only">Edit</span></button>' : ''}</div>`).join('') : `<p class="empty-s">No ${k}.</p>`); };
  return cardsHTML(m, 'T') + body + meterLine(m, v) + `<div class="wbody-scroll" data-k="tall">${dayList(m, v, 0, { link: 1, fitAll: 1 })}${sec('Tasks', 'tasks', 'lk.tick')}${sec('Chores', 'chores', 'lk.tick')}</div>` + (v === 0 ? sumLine(m) : '');
}
export function widgetBody(m, size) { return ({ S: wS, M: wM, L: wL, W: wW, T: wT })[size](m); }
export const headTools = (m, size) => (size === 'S' || size === 'M' ? '' : tools());
export const headMeta = (m, size) => (size === 'M' ? `${m.b.days[0].progress.done} of ${m.b.days[0].progress.total}` : '');
