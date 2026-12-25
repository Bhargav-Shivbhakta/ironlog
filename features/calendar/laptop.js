// The Calendar laptop page (design/laptop-pages-a.html, calendar-*): Month, Week, Day and List beside the Hub sidebar, with the event, task, Join and Show
// popovers. Loaded only when the app's own page is opened on a wide screen; the phone keeps the widget. Every change goes through the widget's cal.* actions.
import { ic, esc, ibtn, seg } from './html.js';
import { hmShow as hm, dn, mon, dow, MO, MS, WD, longDay, shortDay, subOf, appOf, colorStyle, monday, moLabel } from './model.js';
import { hourGrid, coupleCols } from './grid.js';
import * as Vw from '../../engines/calendar/views.js';
import * as M from '../../engines/calendar/model.js';
import { addDays } from '../../engines/time/civil.js';
import { shiftMonth, monthFirst, byWeek, col } from '../../engines/calendar/dates.js';
import { t } from '../../engines/calendar/strings.js';
import { timesIn } from '../../core/ui/times-in.js';
import { overlayRoot } from '../../core/ui/root.js';

export const TABS = ['month', 'week', 'day', 'list', 'settings'];          // settings: the gear, Calendar settings (Settings v2)
const NAMES = { month: 'Month', week: 'Week', day: 'Day', list: 'List' };
const SHORT = { event: 'Events', task: 'To-Do tasks', chore: 'Chores', routine: 'Schedule routines', reminder: 'Birthdays and yearly days', deadline: 'Bills and due days', holiday: 'Holidays', sub: 'Subscribed calendars', busy: 'Busy times' };
const ICON = { task: 'circle-check', chore: 'spray-can', deadline: 'receipt', reminder: 'gift', routine: 'calendar-clock' };
const b = (act, label, cls = 'cl-sec', icon = '', extra = '') => `<button type="button" class="cl-btn ${cls}" data-act="${act}"${extra}>${icon ? ic(icon) : ''}${label}</button>`;
const tint = (it) => (it.src === 'holiday' ? 'hol' : it.src === 'event' ? (it.who === 'partner' ? 'p2' : it.who === 'both' ? 'home' : 'p1') : it.src === 'reminder' ? 'bday' : 'app');
const chip = (V, it, sel) => {
  const all = it.t == null, i = ICON[it.src];
  return `<button type="button" class="evc${all ? ' ad' : ''}${it.done ? ' done' : ''}${sel === it.id ? ' sel' : ''}" data-tint="${tint(it)}" data-app="${esc(appOf(it))}"${colorStyle(it)} data-act="cal.p.pop|${esc(it.id)}"${it.src === 'event' && it.who !== 'partner' && !it.readOnly ? ` data-drag="${esc(it.id)}"` : ''}>${i ? ic(i, 'icon--s') : all ? '' : '<i class="dot"></i>'}<span>${all ? '' : `<time>${hm(it.t)}</time> `}${esc(it.title)}</span></button>`;
};

// ---- the header: title, period, Today, whose, Show, Add, More; then the tabs
const period = (V, tab) => {
  if (tab === 'month') return [moLabel(V.mo), 'cal.mo|-1', 'cal.mo|1', t('Previous month'), t('Next month')];
  if (tab === 'week') { const e = addDays(V.wk, 6); return [dn(V.wk) + (mon(V.wk) === mon(e) ? '' : ' ' + MS[mon(V.wk)]) + ' ' + t('to') + ' ' + dn(e) + ' ' + MS[mon(e)], 'cal.wk|-1', 'cal.wk|1', t('Previous week'), t('Next week')]; }
  if (tab === 'day') return [shortDay(V.sel) + ' ' + MS[mon(V.sel)], 'cal.day|' + addDays(V.sel, -1), 'cal.day|' + addDays(V.sel, 1), t('Previous day'), t('Next day')];
  return [V.sel <= V.today ? t('From today') : t('From {d}', { d: dn(V.sel) + ' ' + MS[mon(V.sel)] }), 'cal.day|' + addDays(V.sel, -7), 'cal.day|' + addDays(V.sel, 7), t('A week earlier'), t('A week later')];
};
const more = () => ibtn('cal.menu|more|page', 'ellipsis', t('More Calendar actions'), ' aria-haspopup="menu"');
const who = (V) => seg('cal.who', [['both', t('Both')], ['me', t('Me')]].concat(V.partner ? [['partneronly', V.partnerName]] : []), V.f.who, t('Whose calendar'));
function head(V, tab, bare) {
  if (bare) return `<header class="cl-hd"><h1>${esc(t('Calendar'))}</h1><div class="cl-tools">${b('cal.add', t('Add'), 'cl-pri', 'plus')}${more()}</div></header>`;
  const [label, prev, next, pl, nl] = period(V, tab);
  return `<header class="cl-hd"><h1>${esc(t('Calendar'))}</h1><div class="cl-tools"><div class="cl-nav">${ibtn(prev, 'chevron-left', pl)}<span class="lab">${esc(label)}</span>${ibtn(next, 'chevron-right', nl)}</div>${b('cal.today', esc(t('Today')))}${who(V)}${b('cal.p.show', esc(t('Show')), 'cl-sec', 'list-filter', ' aria-haspopup="dialog"')}${b('cal.add', esc(t('Add')), 'cl-pri', 'plus')}${more()}</div></header>`
    + `<nav class="cl-tabs" aria-label="${esc(t('View'))}">${TABS.map((k) => `<button type="button" data-act="cal.p.tab|${k}"${k === tab ? ' aria-current="page"' : ''}${k === 'settings' ? ` aria-label="${esc(t('Calendar settings'))}"` : ''}>${k === 'settings' ? ic('settings') : esc(t(NAMES[k]))}</button>`).join('')}</nav>`;
}

// ---- month
const gridDays = (mo) => { const first = monthFirst(mo + '-01'), start = monday(first), next = shiftMonth(mo, 1) + '-01', out = []; for (let d = start; d < next || col(d) !== 0; d = addDays(d, 1)) out.push(d); return out; };
// Month shows what is dated, not the daily routine: Schedule blocks stay in Day, Week and List unless "Routines in Month" is on (rating gap 7)
// Busy days shading (rating gap 13, as Timepage): how full a day is from its timed events (not routines or chores): 1 under 2 h, 2 under 5 h, 3 more
export const busyLevel = (items) => { const m = items.filter((i) => i.src === 'event' && i.t != null).reduce((n, i) => n + (i.dur || 30), 0); return m <= 0 ? 0 : m < 120 ? 1 : m < 300 ? 2 : 3; };
export const monthItems = (V, d) => { const ev = V.day(d); return V.settings.filters.show.routineMonth ? ev : ev.filter((e) => e.src !== 'routine'); };
export function month(V, sel) {
  const cells = gridDays(V.mo).map((d) => {
    const ev = monthItems(V, d); let lines = 0; const shown = [];
    for (const e of ev) { const n = (e.t == null ? 0 : hm(e.t).length + 1) + e.title.length, l = n > 19 ? 2 : 1; if (lines + l > (ev.length > shown.length + 1 ? 3 : 4)) break; lines += l; shown.push(e); }
    const rest = ev.length - shown.length, out = d.slice(0, 7) !== V.mo;
    const heat = V.settings.filters.show.heat ? busyLevel(V.day(d)) : 0;
    return `<div class="mc${out ? ' out' : ''}${heat ? ' heat' + heat : ''}${d === V.today ? ' today' : ''}${dow(d) > 4 ? ' we' : ''}${d === V.sel ? ' on' : ''}${V.settings.filters.show.dim && d < V.today ? ' past' : ''}" role="gridcell" data-date="${d}"><button type="button" class="dn" data-act="cal.lday|${d}" aria-label="${esc(longDay(d))}"><span>${dn(d) === 1 ? MS[mon(d)] + ' ' : ''}${dn(d)}</span></button>${shown.map((e) => chip(V, e, sel)).join('')}${rest > 0 ? `<button type="button" class="mmore" data-act="cal.lday|${d}">${esc(t('{n} more', { n: rest }))}</button>` : ''}</div>`;
  });
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<div role="row" class="mrow">${cells.slice(i, i + 7).join('')}</div>`);
  return `<div class="mg" role="grid" aria-label="${esc(moLabel(V.mo))}"><div class="mgh" role="row">${byWeek(WD).map((w) => `<div role="columnheader">${w.slice(0, 3)}</div>`).join('')}</div><div class="mgb">${rows.join('')}</div></div>`;
}

// ---- day: the hour grid, and a column with the month, the Plan tray and what is coming
const mini = (V) => `<div class="cl-mini" role="group" aria-label="${esc(moLabel(V.mo))}"><b>${esc(moLabel(V.mo))}</b><div class="g">${byWeek(WD).map((w) => `<span class="wd" aria-hidden="true">${w[0]}</span>`).join('')}${gridDays(V.mo).map((d) => `<button type="button" data-act="cal.day|${d}" class="${d.slice(0, 7) !== V.mo ? 'out' : ''}${d === V.today ? ' today' : ''}${V.day(d).length ? ' has' : ''}" aria-label="${esc(longDay(d))}" aria-pressed="${d === V.sel}">${dn(d)}</button>`).join('')}</div></div>`;
const rw = (icon, title, sub, act = '') => `<div class="rw"><span class="ci">${ic(icon, 'icon--s')}</span><div class="tx"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${act}</div>`;
const soon = (V, d) => { const n = Math.round((Date.parse(d) - Date.parse(V.today)) / 864e5); return n === 0 ? t('today') : t('in {n} days', { n }); };
function daySide(V, x) {
  const tray = x.tray || [], occ = V.E.upcomingOccasions(60).slice(0, 2);
  return `<div class="stack">${mini(V)}<section><div class="blkh"><h2>${esc(t('Plan tray'))}</h2>${tray.length ? `<span class="pill">${esc(t('{n} to place', { n: tray.length }))}</span>` : ''}</div>`
    + (tray.length ? tray.slice(0, 4).map((k) => `<div class="rw" data-tray="${esc(k.id)}"><span class="ci">${ic('grip-vertical', 'icon--s')}</span><div class="tx"><b>${esc(k.title)}</b><span>${esc(t('About {n} min', { n: Number(k.est) || 45 }))}</span></div>${b('cal.plan.it|' + esc(k.id), esc(t('Find a time')), 'cl-sec cl-sm')}</div>`).join('') : `<p class="cl-note">${esc(t('Every task has a day.'))}</p>`)
    + `${tray.length > 4 ? b('cal.sheet|plan', esc(t('See all')), 'cl-ghost cl-sm') : ''}</section><section><h2>${esc(t('Coming up'))}</h2>`
    + (occ.length ? occ.map((o) => rw('gift', o.title, shortDay(o.date) + ' ' + MS[mon(o.date)] + ', ' + soon(V, o.date), b('cal.item|occ:' + esc(o.id) + ':' + o.date, esc(t('Ideas')), 'cl-sec cl-sm'))).join('') : `<p class="cl-note">${esc(t('Nothing coming up'))}</p>`) + '</section></div>';
}

// ---- list
function list(V, x) {
  const from = V.sel > V.today ? V.sel : V.today, days = V.list(from, 30);
  const main = days.length ? days.map((d) => `<div class="lday"><div class="ldh"><h2>${esc(d.date === V.today ? t('Today') : d.date === addDays(V.today, 1) ? t('Tomorrow') : WD[dow(d.date)])}</h2><span>${dn(d.date)} ${MO[mon(d.date)]}</span></div>${d.items.map((it) => `<button type="button" class="rw lr${it.done ? ' done' : ''}${V.settings.filters.show.dim && V.past(it) ? ' past' : ''}" data-act="cal.p.pop|${esc(it.id)}"><i class="dot" data-tint="${tint(it)}" data-app="${esc(appOf(it))}"${colorStyle(it)}></i><span class="ltime">${it.t == null ? esc(t('All day')) : hm(it.t)}</span><span class="tx"><b>${esc(it.title)}</b>${subOf(V, it) ? `<span>${esc(subOf(V, it))}</span>` : ''}</span></button>`).join('')}</div>`).join('') : `<p class="cl-note">${esc(t('Nothing in the next {n} days.', { n: 30 }))}</p>`;
  const occ = V.E.upcomingOccasions(120).slice(0, 3), slot = x.slot;
  return `<div class="cl-cols"><div>${main}</div><div class="stack"><section><h2>${esc(t('Birthdays and yearly days'))}</h2>${occ.map((o) => rw('gift', o.title, shortDay(o.date) + ' ' + MS[mon(o.date)])).join('') || `<p class="cl-note">${esc(t('None yet.'))}</p>`}${b('cal.sheet|yearly', esc(t('See all')), 'cl-ghost cl-sm')}</section>`
    + `<section class="card"><h2>${esc(V.partner ? t('Find a time for both') : t('Find a time'))}</h2>${slot ? `<p>${esc(V.partner ? t('You and {name} are both free on {d}, {time}.', { name: V.partnerName, d: shortDay(slot.date) + ' ' + MS[mon(slot.date)], time: timesIn(slot.text) }) : t('You are free on {d}, {time}.', { d: shortDay(slot.date) + ' ' + MS[mon(slot.date)], time: timesIn(slot.text) }))}</p>${b('cal.p.book', esc(t('Book it')))} ` : slot === null ? `<p>${esc(t('No free time. Try shorter, or look further ahead.'))}</p>` : '<p aria-busy="true">&nbsp;</p>'}${b('cal.sheet|find', esc(t('Other times')), 'cl-ghost')}</section></div></div>`;
}

export function page(V, tab, x = {}) {
  if (tab === 'settings') return head(V, 'month').replace(/aria-current="page"/, '').replace('data-act="cal.p.tab|settings"', 'data-act="cal.p.tab|settings" aria-current="page"') + '<div data-sv-tab="calendar"></div>';          // Settings › Calendar in the tab
  const none = !V.all.length && !V.E.state().occasions.some((o) => !o.deleted);
  if (none) return head(V, tab, true) + `<div class="cl-empty"><span class="eic">${ic('calendar-days')}</span><h2>${esc(t('Nothing coming up'))}</h2><p>${esc(t('Add an event, or bring in another calendar.'))}</p><div>${b('cal.add', esc(t('Add an event')), 'cl-pri', 'plus')}${b('cal.sheet|accounts', esc(t('Other calendars')), 'cl-sec', 'calendar-check')}</div></div>`;
  // the couples view (rating gap 8): Day and Week, with Both and a partner; one switch for both views
  const can = V.partner && V.f.who === 'both', split = x.split && can ? coupleCols(V) : null, sbs = can ? b('cal.p.split', esc(t('Side by side')), 'cl-sec cl-sm cl-split', 'columns-2', ` aria-pressed="${!!x.split}"`) : '';
  const body = tab === 'month' ? month(V, x.sel) : tab === 'week' ? (sbs ? `<div class="cl-wkbar">${sbs}</div>` : '') + hourGrid(V, V.strip().map((s) => s.date), { act: 'cal.lday', split })
    : tab === 'day' ? `<div class="cl-cols"><div><div class="cl-dayhead${V.sel === V.today ? ' today' : ''}">${esc(WD[dow(V.sel)])} <b>${dn(V.sel)}</b></div>${sbs}${hourGrid(V, [V.sel], { act: 'cal.lday', split })}</div>${daySide(V, x)}</div>` : list(V, x);
  return head(V, tab) + (V.offline ? `<p class="cl-note" role="status">${esc(t('Offline. Showing the last copy.'))}</p>` : '') + body;
}

// ---- popovers
const dl = (rows) => `<dl>${rows.filter((r) => r[1]).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
const when = (V, it) => (it.date === V.today ? t('Today') : shortDay(it.date) + ' ' + MS[mon(it.date)]) + ', ' + (it.t == null ? t('All day') : hm(it.t) + (it.dur ? ' ' + t('to') + ' ' + hm(it.t + it.dur) : ''));
const alertText = (it) => (it.alerts && it.alerts.length ? it.alerts.map((a) => t(M.ALERT_CHOICES.find((c) => c[0] === a)?.[1] || a + ' min')).join(', ') : it.remind || '');
const headOf = (lead, title, sub) => `<div class="evh">${lead}<div><h2>${esc(title)}</h2><span>${esc(sub)}</span></div>${ibtn('cal.p.close', 'x', t('Close'))}</div>`;
export function popover(V, id) {
  const it = V.byRef(id); if (!it) return null;
  const e = it.src === 'event' && it.ref ? V.E.byId(it.ref) : null, editable = e && !(e.source && e.source.readOnly) && V.E.mayChange(e), mine = editable && it.who !== 'partner';
  const full = b('cal.item|' + esc(it.id), esc(t('Details')), 'cl-sec', 'ellipsis'), focus = it.dur > 0 && (it.src === 'task' || (e && e.kind === 'block') || it.link) ? b('cal.focus|' + esc(it.id), esc(t('Focus on this')), 'cl-sec', 'timer') : '';
  if (it.src === 'task' || it.src === 'chore') {
    const task = it.src === 'task', canMove = task && it.who !== 'partner' && V.E.__c.ports.tasks && V.E.__c.ports.tasks.schedule, ac = Vw.mainAction(it, { now: V.nowMin, today: V.today });
    const sub = (task ? 'To-Do' : 'Chores') + ', ' + when(V, it) + (it.sub && !task ? ', ' + it.sub : '');
    return { title: it.title, html: headOf(`<span class="lead" data-app="${esc(appOf(it))}">${ic(ICON[it.src])}</span>`, it.title, sub)
      + dl([[t('Steps'), it.linked && it.linked.length ? esc(it.linked.map((l) => l.title).join(', ')) : ''], [t('List'), task ? esc(it.sub || '') : ''], [t('Progress'), task ? esc(t({ started: 'Started', half: 'Half way', done: 'Done' }[it.progress] || 'Not started')) : '']])
      + (canMove ? `<div class="evrow"><span>${esc(t('Move'))}</span>${b('cal.p.taskmove|' + esc(it.id), esc(t('Tomorrow')), 'cl-sec cl-sm')}${b('cal.item|' + esc(it.id), esc(t('Pick a time')), 'cl-sec cl-sm')}</div>` : '')
      + `<div class="foot">${focus || full}<span class="sp"></span>${ac && ac.id === 'done' ? b('cal.done|' + esc(it.id), esc(it.done ? t('Not done') : t('Mark done'))) : ''}${b('cal.app|' + (task ? 'todo' : 'chores') + '|' + esc(it.ref), esc(task ? t('Open in To-Do') : t('Open in Chores')), 'cl-pri', 'external-link')}</div>` };
  }
  const dotEl = `<i class="dot big" data-tint="${tint(it)}" data-app="${esc(appOf(it))}"${colorStyle(it)}></i>`, mins = it.date === V.today && it.t != null ? it.t - V.nowMin : null;
  const w = e && (e.invitees || []).length ? V.E.whoIsComing(e.id) : null, mineToAnswer = w && (e.invitees || []).some((p) => p.uid === V.me);
  const del = editable || it.src === 'reminder' ? b(it.repeat && it.src === 'event' ? 'cal.sheet|cancel|' + esc(it.ref) + '|' + esc(it.occ || it.date) : 'cal.del|' + esc(it.ref) + '|' + esc(it.src), esc(t('Delete')), 'cl-dng', 'trash-2') : '';
  const edit = editable || it.src === 'reminder' ? b('cal.edit|' + esc(it.ref) + '|' + esc(it.src), esc(t('Edit')), it.link ? 'cl-sec' : 'cl-pri') : '';
  if (it.link) return { title: it.title, html: headOf(dotEl, it.title, when(V, it))
    + (mins != null && mins > 0 && mins <= 60 ? `<div class="note2">${ic('hourglass')}<span><b>${esc(t('Starts in {n} min.', { n: mins }))}</b> ${esc(it.notes || '')}</span></div>` : '')
    + dl([[t('Link'), esc(it.link)], [t('Alert'), esc(alertText(it))]]) + `<div class="foot">${focus}${full}<span class="sp"></span>${edit}${b('cal.join|' + esc(it.id), esc(t('Join')), 'cl-pri', 'video')}</div>` };
  const rows = [[t('Where'), esc(it.place || '')], [t('Calendar'), esc(it.src !== 'event' ? subOf(V, it) : it.who === 'partner' ? V.partnerName : it.who === 'both' && V.partner ? t('Shared with {name}', { name: V.partnerName }) : it.shownIn || t('Mine'))], [t('Who'), w ? `<span class="who">${w.list.slice(0, 4).map((p) => `<span class="av" aria-hidden="true">${esc(String(p.name || p.email || V.name(p.uid)).charAt(0).toUpperCase())}</span>`).join('')}</span>${esc(w.summary)}` : ''], [t('Alert'), esc(alertText(it))], [t('Repeat'), e ? esc(it.repeat ? String(it.repeat) : t('Never')) : esc(it.repeat || '')], [t('Note'), esc(it.notes || (e && e.note) || '')]];
  return { title: it.title, html: headOf(dotEl, it.title, when(V, it)) + dl(rows)
    + (mineToAnswer ? `<div class="chips">${[['yes', t('Going')], ['maybe', t('Maybe')], ['no', t('Can\u2019t go')]].map(([k, l]) => `<button type="button" class="chip" aria-pressed="${(e.invitees.find((p) => p.uid === V.me) || {}).status === k}" data-act="cal.rsvp|${esc(e.id)}|${k}">${esc(l)}</button>`).join('')}</div>` : '')
    + (mine && it.t != null ? `<div class="evrow"><span>${esc(t('Move'))}</span>${[['hour', t('1 hour later')], ['day', t('Tomorrow')], ['week', t('Next week')]].map(([k, l]) => b(`cal.move|${esc(it.ref)}|${k}|${esc(it.occ || '')}`, esc(l), 'cl-sec cl-sm')).join('')}</div>` : '')
    + `<div class="foot">${del}<span class="sp"></span>${it.src === 'routine' || it.src === 'deadline' ? b('cal.app|' + esc(it.src === 'routine' ? 'schedule' : it.app || 'budget'), esc(t('Open')), 'cl-sec', 'external-link') : ''}${full}${it.place ? b('cal.map|' + esc(it.id), esc(t('Map')), 'cl-sec', 'map-pin') : ''}${edit}</div>` };
}
export function showPop(V) {
  const f = V.f, cs = V.E.chips().filter((c) => c.kind !== 'person' && c.kind !== 'household'), shows = Vw.SHOWS.map((s) => s[0]).filter((k) => k !== 'dim').concat('sub').filter((k, i, a) => a.indexOf(k) === i);
  const all = shows.every((k) => f.show[k] !== false);
  const order = ['event', 'task', 'chore', 'routine', 'reminder', 'deadline', 'holiday']; const at = (k) => (order.indexOf(k) + 1) || 99; shows.sort((a, b) => at(a) - at(b));
  const row = (lead, label, chg, on) => `<label class="shw">${lead}<span>${esc(label)}</span><input type="checkbox" class="toggle" role="switch" data-chg="${chg}"${on ? ' checked' : ''}></label>`;
  return { title: t('Show'), html: shows.map((k) => row(k === 'event' ? '<i class="dot" data-app="calendar"></i>' : `<span class="lead" data-app="${k === 'task' ? 'todo' : k === 'chore' ? 'chores' : k === 'deadline' ? 'budget' : 'calendar'}">${ic(ICON[k] || (k === 'holiday' ? 'flag' : k === 'sub' ? 'globe' : 'calendar'), 'icon--s')}</span>`, t(SHORT[k] || k), 'cal.show.chg|' + k, f.show[k] !== false)).join('')
    + (cs.length ? '<hr>' + cs.map((c) => row('<i class="dot" data-app="calendar"></i>', c.name, 'cal.chip|' + esc(c.id), c.on)).join('') : '')
    + '<hr>' + (f.show.routine !== false ? row(`<span class="lead" data-app="calendar">${ic('calendar-days', 'icon--s')}</span>`, t('Routines in Month'), 'cal.show.chg|routineMonth', !!f.show.routineMonth) : '') + row(`<span class="lead">${ic('chart-column', 'icon--s')}</span>`, t('Busy days shading'), 'cal.show.chg|heat', !!f.show.heat) + row(`<span class="lead">${ic('eye-off', 'icon--s')}</span>`, t('Dim past days'), 'cal.show.chg|dim', f.show.dim !== false) + `<div class="foot"><span class="sp"></span>${b('cal.showall|' + (all ? 0 : 1), esc(all ? t('Hide all') : t('Show all')), 'cl-sec cl-sm')}</div>` };
}

// ---- the page itself: mounted into the door's element by widget.mountApp(el, tab)
export function createPage(ctx) {
  const { UI, engine: E } = ctx, x = { sel: null }; let el = null, tab = 'month', pop = null, box = null, asked = 0;
  const live = () => !!(el && el.isConnected);
  const root = () => { if (!box || !box.isConnected) { box = document.createElement('div'); box.id = 'cal-pop-root'; overlayRoot().append(box); } return box; };
  const anchor = () => (pop.id == null ? el.querySelector('[data-act="cal.p.show"]') : el.querySelector(`[data-act="${CSS.escape('cal.p.pop|' + pop.id)}"]`));
  const close = (focus = true) => { if (!pop) return; const a = focus && live() ? anchor() : null; pop = null; x.sel = null; root().innerHTML = ''; if (live()) for (const n of el.querySelectorAll('.evc.sel')) n.classList.remove('sel'); if (a) a.focus({ preventScroll: true }); };
  function place(V, focus) {
    const c = pop.id == null ? showPop(V) : popover(V, pop.id); if (!c || !anchor()) return close(false);
    const held = root().contains(document.activeElement) ? document.activeElement.dataset.act || document.activeElement.dataset.chg : null;
    root().innerHTML = `<div class="cl cl-pop${pop.id == null ? ' cl-show' : ''}" role="dialog" aria-label="${esc(c.title)}" data-app="calendar">${c.html}</div>`;
    const p = root().firstChild, r = anchor().getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, W = document.documentElement.clientWidth, H = window.innerHeight;
    const left = pop.id == null ? r.right - w : r.right + 8 + w <= W - 8 ? r.right + 8 : r.left - 8 - w >= 8 ? r.left - 8 - w : (W - w) / 2;
    p.style.left = Math.max(8, left) + 'px'; p.style.top = Math.max(8, Math.min(pop.id == null ? r.bottom + 6 : r.top - 40, H - h - 8)) + 'px';
    const f = held ? [...p.querySelectorAll('[data-act],[data-chg]')].find((n) => (n.dataset.act || n.dataset.chg) === held) : focus ? p.querySelector('button,input') : null; if (f) f.focus({ preventScroll: true });
  }
  // The page goes in over a few frames (the frame, then weeks, days or columns a few at a time), so no one step holds a tap back.
  let painting = 0;
  const frame = () => new Promise((res) => { if (document.hidden) return setTimeout(res, 0); requestAnimationFrame(() => setTimeout(res, 0)); });
  async function paint(V) {
    if (tab === 'settings' && el.querySelector('[data-sv-on]')) return;          // the settings tab draws itself
    const my = ++painting, a = document.activeElement, key = live() && el.contains(a) ? a.dataset.act || a.dataset.tgid : null, sc = el.querySelector('.tg-scroll'), y = sc ? sc.scrollTop : 0;
    x.sel = pop ? pop.id : null; const tpl = document.createElement('template'); tpl.innerHTML = page(V, tab, x);
    const later = [...tpl.content.querySelectorAll('.mrow,.lday,.tg-col,.stack')].map((n) => { const mark = document.createComment(''); n.replaceWith(mark); return [mark, n]; });
    el.style.minHeight = '100vh'; el.replaceChildren(tpl.content);
    for (let i = 0; i < later.length; i += 1) { if (i === 0 || !later[i][1].matches('.lday') || i % 4 === 0) await frame(); if (my !== painting) return; later[i][0].replaceWith(later[i][1]); }
    const s = el.querySelector('.tg-scroll'); if (s) s.scrollTop = y;
    if (key) { const n = [...el.querySelectorAll('[data-act],[data-tgid]')].find((q) => (q.dataset.act || q.dataset.tgid) === key); if (n) n.focus({ preventScroll: true }); }
    if (pop) place(V, false);
  }
  // the Plan tray (Day) and the next free time (List) are read after the page is on screen
  async function extras() {
    const my = ++asked, t0 = tab; if (t0 !== 'day' && t0 !== 'list') return;
    await new Promise((res) => setTimeout(res, 30));
    // the next free time for List: the coming 4 days first, then the rest of the fortnight in a later task, so no tap on List waits on 14 days at once (rating gap 9: 88 ms)
    const slot = async () => { for (const [skip, days] of [[0, 4], [4, 10]]) { if (skip) await new Promise((r) => setTimeout(r, 0)); const r = await E.findTime({ minutes: 120, days, from: skip ? addDays(V0.today, skip) : null, withPartner: true }); if (r.slots && r.slots[0]) return r.slots[0]; } return null; }, V0 = ctx.V();
    const got = t0 === 'day' ? await E.tray() : await slot();
    if (my !== asked || !live() || tab !== t0) return; const k = t0 === 'day' ? 'tray' : 'slot'; if (JSON.stringify(x[k]) === JSON.stringify(got)) return; x[k] = got; await paint(ctx.V());
  }
  async function draw(V = ctx.V()) { if (!live() || !V) return; await paint(V); await extras(); }
  const go = async (k) => { close(false); tab = TABS.includes(k) ? k : 'month'; await ctx.refresh({ nav: true, sheet: false }); };
  // the page's own actions go on top of the widget's once ui.js is in (widget.js calls wire(); the page is drawn before that)
  let wired = false;
  function wire() { if (wired || !ctx.acts) return; wired = true;
  const acts = ctx.acts, was = { lday: acts['cal.lday'], add: acts['cal.add'], item: acts['cal.item'], edit: acts['cal.edit'], sheet: acts['cal.sheet'] };
  Object.assign(acts, {
    'cal.p.tab': go,
    // the couples view (rating gap 8): Day and Week as you and your partner side by side; a screen choice, kept for the session
    'cal.p.split': async () => { x.split = !x.split; await paint(ctx.V()); },
    'cal.lday': async (v) => { if (!live()) return was.lday(v); ctx.setDay(v); await go('day'); },
    'cal.p.pop': async (id) => { if (pop && pop.id === id) return close(); close(false); pop = { id }; x.sel = id; const n = el.querySelector(`.evc[data-act="${CSS.escape('cal.p.pop|' + id)}"]`); if (n) n.classList.add('sel'); place(ctx.V(), true); },
    'cal.p.show': async () => { if (pop && pop.id == null) return close(); close(false); pop = { id: null }; place(ctx.V(), true); },
    'cal.p.close': async () => close(),
    'cal.p.book': async () => { const s = x.slot; if (!s) return; ctx.setSheet({ res: { slots: [s] }, minutes: 120 }); await acts['cal.find.use']('0'); },
    'cal.p.taskmove': async (id) => { const V = ctx.V(), it = V.byRef(id), port = E.__c.ports.tasks; if (!it) return; close(false); const at = it.t != null ? it.t : null, to = addDays(it.date, 1); await port.schedule(it.ref, to, at); await ctx.refresh(); ctx.say(t('Moved {title} to {when}', { title: it.title, when: shortDay(to) }), async () => { await port.schedule(it.ref, it.date, at); }); },
    'cal.add': async (v) => { close(false); await was.add(v); }, 'cal.item': async (v) => { close(false); await was.item(v); }, 'cal.edit': async (v) => { close(false); await was.edit(v); }, 'cal.sheet': async (v) => { close(false); await was.sheet(v); },
  });
  ctx.onAct = (k) => { if (pop && /^cal\.(del|join|map|focus|done|app|sheet)$/.test(k)) close(false); };
  }
  document.addEventListener('keydown', (e) => { if (pop && e.key === 'Escape') { e.stopPropagation(); close(); } }, true);
  document.addEventListener('pointerdown', (e) => { if (pop && !e.target.closest('.cl-pop') && !e.target.closest(`[data-act^="cal.p.pop"],[data-act="cal.p.show"]`)) close(false); });
  window.addEventListener('hashchange', () => close(false));
  return {
    live, tab: () => tab, draw, go, close, wire,
    async mount(node, k) { const first = el !== node; el = node; el.classList.add('cl'); el.dataset.app = 'calendar'; /* the view-only guard (features/view-only.js) strips .cl parts as Calendar's */ if (TABS.includes(k)) tab = k; else if (first && UI.view.page) tab = UI.view.page; await ctx.refresh({ nav: !first, sheet: false }); },
  };
}
