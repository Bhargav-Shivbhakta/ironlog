// The sheets of the approved mockup: block, event, Your day, week (list and grid), free time, search, categories, add. Each returns {t, sub, b, f, label}.
// widget.js opens them in core/ui/sheet; D is the sheet's own draft state.
import { ic, esc, btn, ibtn, tk, chip, seg, bar, dur, hmOf, hmShow, timeIn, toggle } from './html.js';
import { DAY_SHORT, DAY_LONG, LINK_LABEL, LINK_ICON, LINK_HEAD, dom, longDate } from './model.js';
import { ref } from './widget-views.js';
import { weekday, addDays } from '../../engines/time/civil.js';
import { chipChoices } from '../../engines/schedule/timeline.js';
import { stepAt } from '../../engines/schedule/remind.js';

const urlOf = (x) => x.link && x.link.app === 'url';
// Timed steps (rating gap 8): a ring that empties as the step's minutes go, the step's name and what is left, while the block is on now
export function stepRing(cur) {
  const len = cur.step.minutes || 1, left = Math.max(0, cur.left), pct = Math.min(1, Math.max(0, left / len)), r = 26, c = 2 * Math.PI * r;
  return `<div class="steprg" role="group" aria-label="${esc('Step ' + (cur.index + 1) + ' of ' + cur.of + ': ' + (cur.step.title || '') + ', ' + dur(left) + ' left')}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" class="trk"/><circle cx="32" cy="32" r="${r}" class="val" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - pct)).toFixed(1)}"/></svg><span class="t"><small>Step ${cur.index + 1} of ${cur.of}</small><b>${esc(cur.step.title || '')}</b><span>${dur(left)} left</span></span></div>`;
}
export const pill = (m, x) => {
  const s = x.state;
  if (s === 'now') return `<span class="status status--next">Now · ${dur(x.end - m.b.now)} left</span>`;
  if (s === 'done') return `<span class="status status--done">${ic('check', 'icon--s')}Done</span>`;
  if (s === 'missed') return '<span class="status status--danger">Time passed, not ticked</span>';
  if (s === 'past') return '<span class="status status--plan">Finished</span>';
  return `<span class="status status--plan">${x.date === m.b.today ? 'Starts in ' + dur(x.start - m.b.now) : esc(m.dayName(x.date))}</span>`;
};
const sec = (icn, title, meta, list) => `<div class="shs"><h4>${ic(icn)}${title}${meta ? `<small>${meta}</small>` : ''}</h4><ul class="shl" role="list">${list}</ul></div>`;
const linkRow = (app, q, date) => `<li class="${q.done ? 'done' : ''}">${tk('lk.tick|' + app + '~' + q.id + '~' + (q.done ? 0 : 1), q.done, (q.done ? 'Untick ' : 'Tick ') + q.title)}${app === 'tasks' ? `<button type="button" class="rowbtn" data-act="s.tk.open|${esc(q.id)}">` : ''}<span class="t"><span>${esc(q.title)}</span><small>${esc(q.detail || (app === 'diet' && q.kcal ? q.kcal + ' kcal' : '') || '')}${q.late ? ' · <span class="late">late</span>' : ''}</small></span>${app === 'tasks' ? ic('pencil', 'chev') + '<span class="sr-only">Edit</span></button>' : ''}${app === 'tasks' && !q.done ? ibtn('t.focus|' + q.id, 'timer', 'Focus on ' + q.title) : ''}</li>`;

export function block(m, D) {
  const x = m.find(D.id, D.date); if (!x) return { t: 'Gone', b: '<p class="empty-s">This block was removed.</p>' };
  const L = m.linkedList(x.date, x.id), cat = m.catMeta(x.cat), s = x.state;
  let b = `<div class="status-line">${pill(m, x)}<span class="lead-dot" style="--c:${cat.color}"></span>${esc(cat.label)}${x.moves && x.movedAt ? ' · moved' : ''}</div>` + (s === 'now' ? bar((m.b.now - x.start) / Math.max(1, x.end - x.start)) : '');
  b += `<div class="btnrow">${x.done ? btn('b.tick|' + ref(x), 'Mark not done', 'btn--secondary', 'rotate-ccw') : btn('b.tick|' + ref(x), 'Mark block done', 'btn--primary', 'check')}${x.link && x.link.app !== 'url' ? btn('b.link|' + ref(x), 'Open ' + esc(LINK_LABEL[x.link.app] || x.link.label || ''), 'btn--secondary', 'external-link') : x.link && x.type === 'block' ? btn('b.link|' + ref(x), 'Open link', 'btn--secondary', 'external-link') : ''}${x.type === 'block' && s !== 'done' ? btn('b.focus|' + ref(x), 'Focus', 'btn--secondary', 'timer') : ''}${x.type === 'block' && s !== 'done' ? btn('b.skip|' + ref(x), 'Skip today', 'btn--secondary', 'x') : ''}</div>`;
  if (x.type === 'block' && x.fixed) b += `<div class="shs"><h4>${ic('lock')}Stays put<small>${hmShow(x.startHM)} – ${hmShow(x.endHM)}</small></h4></div>`;
  else if (x.type === 'block') b += `<div class="shs"><h4>${ic('clock')}Time<small>${hmShow(x.startHM)} – ${hmShow(x.endHM)}</small></h4><div class="chips" role="group" aria-label="Move this block">${chipChoices(x.start, x.end).filter((c) => [-30, -15, 15, 30].includes(c.delta)).map((c) => chip('mv|' + ref(x) + '~' + c.start, (c.delta > 0 ? '+' : '−') + Math.abs(c.delta) + ' min', false)).join('')}${btn('tl.open|' + (x.date === m.b.today ? 0 : m.b.days.findIndex((d) => d.date === x.date)), 'Show on timeline', 'btn--secondary', 'calendar-clock')}</div></div>`;
  for (const [app, items] of L) b += sec(LINK_ICON[app] || 'list-checks', LINK_HEAD[app] || app, items.filter((q) => !q.done).length + ' left', items.map((q) => linkRow(app, q, x.date)).join(''));
  if (x.steps && x.steps.length) { const cur = s === 'now' ? stepAt(x.steps, m.b.now - x.start) : null;
    if (cur && cur.step) b += stepRing(cur);
    b += sec('list-checks', 'Steps', x.steps.length, x.steps.map((st, i) => `<li${cur && cur.index === i ? ' class="cur" aria-current="step"' : ''}><span class="t"><span>${esc(st.title || st.name || String(st))}</span>${st.minutes ? `<small>${st.minutes} min</small>` : ''}</span></li>`).join('')); }
  if (x.notes) b += `<p class="note">${ic('message-square', 'icon--s')}${esc(x.notes)}</p>`;
  if (!L.length && !(x.steps || []).length) b += '<p class="empty-s">Nothing linked yet.</p>';
  if (x.type === 'block') b += `<div class="btnrow">${btn('rt.open', 'Edit routine', 'btn--secondary', 'pencil')}</div>`;
  return { t: esc(x.title), sub: (x.date !== m.b.today ? esc(longDate(x.date)) + ' · ' : '') + hmShow(x.startHM) + ' – ' + hmShow(x.endHM), b, label: x.title + ' block' };
}

export function event(m, D) {
  const x = m.find(D.id, D.date); if (!x) return { t: 'Gone', b: '' };
  const d = D.d, travel = D.travel;
  const days = m.b.days.map((q, i) => chip('ev.day|' + q.date, i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAY_SHORT[weekday(q.date)] + ' ' + dom(q.date), d.date === q.date, 'radio')).join('');
  let b = (urlOf(x) ? `<div class="btnrow">${btn('b.link|' + ref(x), 'Join video call', 'btn--primary', 'video')}</div>` : x.where ? `<p class="status-line">${ic('map-pin', 'icon--s')}${esc(x.where)}</p>` : '');
  b += `<div class="fld"><label for="ev-n">Title</label><input class="input" id="ev-n" data-in="ev.title" value="${esc(d.title)}" autocomplete="off"></div>` +
    `<div class="fld"><span class="fl">Day</span><div class="chips" role="radiogroup" aria-label="Day">${days}</div></div>` +
    `<div class="fld2"><div class="fld"><label for="ev-s">Starts</label>${timeIn('ev-s', 'ev.start', d.start)}</div><div class="fld"><label for="ev-e">Ends</label>${timeIn('ev-e', 'ev.end', d.end)}</div></div>` +
    `<div class="fld"><span class="fl">Repeats</span><div class="chips" role="radiogroup" aria-label="Repeats">${[['once', 'Once'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['every2weeks', 'Every 2 weeks'], ['monthly', 'Monthly'], ['yearly', 'Yearly']].map(([k, l]) => chip('ev.rep|' + k, l, d.repeat === k, 'radio')).join('')}</div></div>` +
    `<div class="fld"><label for="ev-loc">Place</label><input class="input" id="ev-loc" data-in="ev.location" value="${esc(d.location)}" placeholder="Add a place" autocomplete="off"></div>` +
    `<div class="fld"><label for="ev-notes">Notes</label><input class="input" id="ev-notes" data-in="ev.notes" value="${esc(d.notes)}" placeholder="Add a note" autocomplete="off"></div>` +
    `<div class="fld"><label for="ev-url">Video call link</label><input class="input" id="ev-url" data-in="ev.url" inputmode="url" value="${esc(d.url)}" placeholder="https://" autocomplete="off"></div>`;
  if (travel) b += `<p class="note">${ic('footprints', 'icon--s')}${esc(travel)}</p>`;
  if (D.err) b += `<p class="note err" role="alert">${ic('circle-alert', 'icon--s')}${esc(D.err)}</p>`;
  return { t: esc(x.title), sub: esc(longDate(x.date)) + ' · ' + hmShow(x.startHM) + ' – ' + hmShow(x.endHM) + ' · ' + (x.repeat || 'once'), b, label: x.title + ' event',
    f: btn('ev.del|' + x.id, 'Delete', 'btn--del', 'trash-2') + `<button type="button" class="btn btn--s btn--primary" id="ev-save" data-act="s.ev.save"${D.dirty ? '' : ' disabled'}>Save changes</button>` };
}

export function day(m) {
  const d = m.b.days[0], n = m.nextUp(), o = m.openMin(), L = Object.entries(m.b.linked).filter(([k]) => k.startsWith(d.date + '|')).map(([, v]) => v), pick = (k) => L.flatMap((v) => v[k] || []);
  const t = pick('tasks'), ch = pick('chores'), f = m.b.focus || {};
  const b = `<div class="tiles3"><button type="button" class="tile3" data-act="s.b.open|${n ? ref(n) : ''}"><small>Next</small><b>${n ? hmShow(n.startHM) : 'None'}</b><span>${n ? esc(n.title) : 'Day done'}</span></button><button type="button" class="tile3" data-act="s.ft.open"><small>Open time</small><b>${o >= 60 ? Math.floor(o / 60) + ' h ' + (o % 60 ? o % 60 : '') : o + ' min'}</b><span>Find time</span></button><div class="tile3"><small>Focus today</small><b>${f.minutes || 0} min</b><span>${f.streak ? f.streak + '-day streak' : 'No streak yet'}</span></div></div>` +
    sec('circle-check-big', 'Tasks', t.filter((q) => !q.done).length + ' left', t.map((q) => linkRow('tasks', q)).join('') || '<li><span class="t">No tasks today</span></li>') +
    sec('spray-can', 'Chores', ch.filter((q) => !q.done).length + ' due', ch.map((q) => linkRow('chores', q)).join('') || '<li><span class="t">No chores today</span></li>');
  return { t: 'Your day', sub: DAY_LONG[weekday(d.date)] + ' · ' + d.progress.done + ' of ' + d.progress.total + ' blocks done', b };
}

// SCH-085: a task from To-Do, edited, moved or deleted without leaving Schedule
export function task(m, D) {
  const f = D.f; if (!f) return { t: 'Task', b: '<p class="empty-s">Open To-Do to change this task.</p>', f: btn('tk.app', 'Open in To-Do', 'btn--secondary', 'external-link') };
  const days = m.b.days.map((q, i) => [q.date, i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAY_SHORT[weekday(q.date)] + ' ' + dom(q.date)]); if (f.due && !days.some((d) => d[0] === f.due)) days.unshift([f.due, longDate(f.due)]);
  const grp = (label, html) => `<div class="fld"><span class="fl">${label}</span><div class="chips" role="radiogroup" aria-label="${label}">${html}</div></div>`;
  let b = `<div class="fld"><label for="tk-n">Task</label><input class="input" id="tk-n" data-in="tk.title" value="${esc(f.title)}" autocomplete="off"></div>` +
    grp('Day', days.map(([k, l]) => chip('tk.day|' + k, esc(l), f.due === k, 'radio')).join('')) +
    `<div class="btnrow">${btn('tk.move', 'Move to tomorrow', 'btn--secondary', 'arrow-right')}</div>` +
    `<div class="fld"><label for="tk-t">Time (optional)</label>${timeIn('tk-t', 'tk.dueTime', f.dueTime, '09:00')}</div>` +
    grp('Priority', [[0, 'None'], [1, 'Low'], [2, 'Medium'], [3, 'High']].map(([k, l]) => chip('tk.pri|' + k, l, f.priority === k, 'radio')).join('')) +
    grp('Takes about', [15, 30, 45, 60, 90, 120].map((n) => chip('tk.est|' + n, n + ' min', f.est === n, 'radio')).join('')) +
    `<div class="fld"><label for="tk-no">Notes</label><input class="input" id="tk-no" data-in="tk.notes" value="${esc(f.notes)}" autocomplete="off"></div>` +
    `<div class="btnrow"><button type="button" class="lnk" data-act="s.tk.app">${ic('external-link')}Lists and sharing in To-Do</button></div>` + (D.err ? `<p class="note err" role="alert">${ic('circle-alert', 'icon--s')}${esc(D.err)}</p>` : '');
  return { t: 'Edit task', sub: 'Saved in To-Do', b, f: btn('tk.del', 'Delete', 'btn--del', 'trash-2') + btn('tk.save', 'Save task', 'btn--primary', 'check') };
}

export function week(m, D) {
  let b = seg('week.mode', [['list', 'List'], ['grid', 'Grid']], D.mode, 'Week view', true);
  if (D.mode === 'list') b += m.b.days.map((d, i) => { const its = m.items(i, true).filter((x) => x.type !== 'travel' && x.cat !== 'sleep'), wd = weekday(d.date);
    return `<div class="shs"><h4><span class="wkd">${i === 0 ? 'Today · ' : i === 1 ? 'Tomorrow · ' : ''}${DAY_LONG[wd]} ${dom(d.date)}</span><small>${its.length} items</small></h4><ul class="shl" role="list">${its.map((x) => `<li><button type="button" class="rowbtn" data-act="s.b.open|${ref(x)}"><span class="v wv">${hmShow(x.startHM)}</span><span class="lead-dot" style="--c:${m.catColor(x.cat)}"></span><span class="t">${esc(x.title)}</span>${ic('chevron-right', 'chev')}</button></li>`).join('')}<li><button type="button" class="lnk" data-act="s.add.open|${i}">${ic('plus')}Add to ${i === 0 ? 'today' : i === 1 ? 'tomorrow' : DAY_LONG[wd]}</button></li></ul></div>`; }).join('');
  else { const H0 = 300, H1 = 1350;
    b += `<div class="wgridv"><div class="wg-hours" aria-hidden="true">${[6, 8, 10, 12, 14, 16, 18, 20, 22].map((h) => `<span style="top:${((h * 60 - H0) / (H1 - H0)) * 100}%">${h}</span>`).join('')}</div>` + m.b.days.map((d, i) => { const its = m.items(i).filter((x) => x.type !== 'travel' && x.cat !== 'sleep'), wd = weekday(d.date);
      return `<div class="wg-col${i === 0 ? ' is-today' : ''}"><button type="button" class="wg-day" data-act="s.v.day|${i}" aria-label="${esc(DAY_LONG[wd] + ' ' + dom(d.date) + ', ' + its.length + ' items. Show this day')}"><b>${DAY_SHORT[wd][0]}<small>${dom(d.date)}</small></b></button><div class="wg-lane"><button type="button" class="wg-add" data-act="s.wg.add|${d.date}" data-h0="${H0}" data-h1="${H1}" aria-label="${esc('Add on ' + DAY_LONG[wd] + ' ' + dom(d.date))}"></button>${its.map((x) => `<button type="button" class="wg-it${x.type === 'event' ? ' is-ev' : ''}" data-act="s.b.open|${ref(x)}" aria-label="${esc(x.title + ', ' + DAY_LONG[wd] + ' ' + hmShow(x.startHM))}" style="top:${((x.start - H0) / (H1 - H0)) * 100}%;height:${Math.max(1.4, ((x.end - x.start) / (H1 - H0)) * 100)}%;--c:${m.catColor(x.cat)}"></button>`).join('')}</div></div>`; }).join('') + '</div>'; }
  return { t: 'This week', sub: esc(longDate(m.b.days[0].date)) + ' to ' + esc(longDate(m.b.days[6].date)), b, f: btn('cat.open', 'Categories', 'btn--secondary', 'tag') };
}

export function free(m, D) {
  const w = D.slots || [];
  const b = `<ul class="shl" role="list">${w.length ? w.map((q) => `<li class="fwin"><span class="t"><span>${hmShow(q.start)} – ${hmShow(q.end)}</span><small>${dur(q.end - q.start)} open${q.task ? ' · fits ' + esc(q.task.title) + ', ' + q.task.minutes + ' min' : ''}</small></span>${q.task ? btn('ft.fit|' + q.task.id + '~' + q.start, 'Fit it in', 'btn--secondary') : ''}</li>`).join('') : '<li><span class="t"><span>No open time left today</span></span></li>'}</ul><p class="wsub">Fit a task into an open slot.</p>`;
  return { t: 'Free time today', sub: dur(w.reduce((a, q) => a + q.end - q.start, 0)) + ' open between now and ' + hmShow(m.b.days[0].bounds.dayEnd), b };
}

// a result's second line with its time in the person's Time setting (lead + time from the engine; sub is the old 24-hour line), as the Hub search does
export const subOf = (x) => (x.lead != null ? [x.lead, x.time ? hmShow(x.time) : ''].filter(Boolean).join(' ') : x.sub || '');
export const searchRes = (D) => {
  const q = (D.q || '').trim(); if (!q) return '<p class="empty-s">Search blocks, events, chores and tasks, for example “gym”, “dentist” or “laundry”.</p>';
  const r = D.res || []; if (!r.length) return `<p class="empty-s">Nothing matches “${esc(q)}”.</p>`;
  return `<ul class="shl" role="list">${r.slice(0, 14).map((x) => `<li><button type="button" class="rowbtn" data-act="s.srch.go|${esc(x.kind)}~${esc(x.date || '')}~${esc(x.id || '')}"><span class="lead-dot" style="--c:var(--app-${x.app || 'schedule'}-graphic)"></span><span class="t"><span>${esc(x.title)}</span><small>${esc(subOf(x))}</small></span>${ic('chevron-right', 'chev')}</button></li>`).join('')}</ul>`;
};
export const search = (m, D) => ({ t: 'Search Schedule', b: `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="srch-q" data-in="srch" placeholder="Blocks, events, chores, tasks" value="${esc(D.q || '')}" autocomplete="off" aria-label="Search Schedule"></div><div id="srch-res" aria-live="polite">${searchRes(D)}</div>` });

export function cats(m, D) {
  const hid = m.hidden(), all = D.cats || [];
  const b = `<ul class="shl" role="list">${all.map((c) => `<li><span class="lead-dot" style="--c:${c.color}"></span><span class="t"><span>${esc(c.label)}</span><small>${c.n || 0} this week</small></span><button type="button" class="lnk" data-act="s.cat.only|${c.key}" aria-label="Show only ${esc(c.label)}">Only</button>${toggle('cat.tog|' + c.key, !hid.has(c.key), 'Show ' + c.label)}</li>`).join('')}</ul>`;
  return { t: 'Categories', sub: 'Show or hide them in every view', b, f: btn('ce.open', 'Edit categories', 'btn--secondary', 'pencil') + btn('cat.all', 'Show all', 'btn--secondary') + btn('past.tog', m.ui.hidePast ? 'Show past blocks' : 'Hide past blocks', 'btn--secondary') };
}

export function add(m, D) {
  const a = D.form, k = a.kind, ph = { event: 'Coffee with Jo', task: 'Pick up the parcel', chore: 'Clean the windows' }[k];
  const dayc = `<div class="fld"><span class="fl">Day</span><div class="chips" role="radiogroup" aria-label="Day">${m.b.days.map((q, i) => chip('add.day|' + q.date, i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAY_SHORT[weekday(q.date)], a.date === q.date, 'radio')).join('')}</div></div>`;
  let b = `<form id="addf" data-form="add" class="addf">`;
  if (k === 'event') b += `<div class="fld"><label for="add-say">Say it in a sentence</label><input class="input" id="add-say" data-in="add.say" value="${esc(a.say || '')}" placeholder="Dentist Tue 3pm, or: task Renew passport" autocomplete="off"></div><div id="add-pv" aria-live="polite">${preview(m, D)}</div>`;
  b += seg('add.kind', [['event', 'Event'], ['task', 'Task'], ['chore', 'Chore']], k, 'What to add', true) + `<div class="fld"><label for="add-title">Name</label><input class="input" id="add-title" data-in="add.title" value="${esc(a.title)}" placeholder="${ph}" autocomplete="off"></div>` + dayc;
  if (k === 'event') {
    const w = (D.times || []).slice(); if (!w.includes(a.start)) w.unshift(a.start);
    b += `<div class="fld"><span class="fl">Starts${a.date === m.b.today ? ' · free times today' : ''}</span><div class="chips" role="radiogroup" aria-label="Starts">${w.slice(0, 6).map((t) => chip('add.start|' + t, hmShow(t), a.start === t, 'radio')).join('')}</div></div><div class="fld"><span class="fl">Length</span><div class="chips" role="radiogroup" aria-label="Length">${[[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']].map(([v, l]) => chip('add.len|' + v, l, a.len === v, 'radio')).join('')}</div></div><div class="fld"><span class="fl">Repeats</span><div class="chips" role="radiogroup" aria-label="Repeats">${[['once', 'Once'], ['weekly', 'Weekly'], ['monthly', 'Monthly']].map(([v, l]) => chip('add.rep|' + v, l, a.repeat === v, 'radio')).join('')}</div></div>`;
  }
  if (k === 'task') { const bl = (D.blocks || []); b += `<div class="fld"><span class="fl">Do it in</span><div class="chips" role="radiogroup" aria-label="Attach to block">${bl.map((x) => chip('add.block|' + x.id, esc(x.title) + ' ' + hmShow(x.startHM), a.block === x.id, 'radio')).join('')}${chip('add.block|', 'No block', !a.block, 'radio')}</div></div><div class="fld"><span class="fl">Takes about</span><div class="chips" role="radiogroup" aria-label="Estimate">${[10, 20, 45, 90].map((v) => chip('add.est|' + v, v + ' min', a.est === v, 'radio')).join('')}</div></div>`; }
  if (k === 'chore') b += `<p class="note">${ic('info', 'icon--s')}It is added to Chores in the tidy-up block of that day.</p>`;
  if (D.err) b += `<p class="note err" role="alert">${ic('circle-alert', 'icon--s')}${esc(D.err)}</p>`;
  b += '<button type="submit" class="sr-only" tabindex="-1">Add</button></form>';
  return { t: 'Add to Schedule', sub: k === 'event' ? 'An appointment or one-off' : k === 'task' ? 'Goes straight into To-Do' : 'Goes into Chores', b, f: btn('sheet.close', 'Cancel', 'btn--secondary') + `<button type="button" class="btn btn--s btn--primary" data-act="s.add.go">${ic('plus', 'icon--s')}Add</button>` };
}
// the plain-language preview card: what was understood, a clash warning, the travel line with its states
export function preview(m, D) {
  const pv = D.pv; if (!pv) return D.form.say ? '<p class="empty-s">Keep typing. Add a day or a time and it appears here.</p>' : '';
  const p = pv.parsed, bits = [esc(p.title), esc(longDate(p.date)) + (p.start ? ' · ' + hmShow(p.start) + (p.end ? ' – ' + hmShow(p.end) : '') : ''), p.location ? esc(p.location) : '', p.repeat && p.repeat.type && p.repeat.type !== 'once' ? esc(String(p.repeat.type)) : ''].filter(Boolean);
  let h = `<div class="pvc"><p class="pv-h">${ic('check', 'icon--s')}Understood</p><p class="pv-t">${bits.join(' · ')}</p>`;
  const cl = pv.clash || { hard: [], routine: [] };
  if (cl.hard.length || cl.routine.length) h += `<p class="note warn">${ic('triangle-alert', 'icon--s')}${esc(cl.hard.length ? 'This overlaps with ' + cl.hard.slice(0, 2).map((c) => (typeof c === 'string' ? c : c.title || c.name) || 'another event').join(' and ') + '.' : 'This is during ' + cl.routine.slice(0, 2).map((c) => (typeof c === 'string' ? c : c.title || c.name || c.activity) || 'a routine block').join(' and ') + '.')}</p>`;
  const t = pv.travel;
  if (t) h += `<p class="note">${ic('footprints', 'icon--s')}${t.state === 'off' ? esc(t.note) : t.state === 'manual' ? esc(t.note || 'Set the travel minutes yourself.') + ` <span class="trm"><label class="sr-only" for="add-trm">Travel minutes</label><input class="input input--s" id="add-trm" data-in="add.trm" inputmode="numeric" value="${esc(D.form.trm || '')}" placeholder="min"> min</span>` : `${t.minutes} min ${esc(t.mode === 'walking' ? 'on foot' : t.mode === 'cycling' ? 'by bike' : 'by car')}${t.state === 'estimate' ? ' (an estimate)' : ''}. A travel block is added before it.`}${t.note && t.state !== 'off' && t.state !== 'manual' ? ' ' + esc(t.note) : ''}</p>`;
  return h + '</div>';
}
