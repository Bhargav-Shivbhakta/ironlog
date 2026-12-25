// The Calendar widget bodies (S, M, L, Wide, Tall) taken from design/widgets/calendar.html and wired to the engine through the view model.
// What shows, in which order, and what "heavy" means comes from the engine (golden-tested); this file only draws.
import { ic, esc, ibtn, empty } from './html.js';
import { WL, WS, MO, MS, APP, hmShow as hm, dn, mon, dow, shortDay, longDay, dayName, moLabel, subOf, appOf, fromNow, isoWeek, colorStyle } from './model.js';
import { byWeek } from '../../engines/calendar/dates.js';          // day names turned to the person's first day of the week
import { addDays } from '../../engines/time/civil.js';
import { t } from '../../engines/calendar/strings.js';
import { hourGrid, coupleCols } from './grid.js';
import * as Vw from '../../engines/calendar/views.js';

const dots = (src) => `<span class="dots" aria-hidden="true">${(src || []).map((a) => `<i data-app="${esc(a)}"></i>`).join('')}</span>`;
const cnt = (n) => (n ? t(n === 1 ? '{n} item' : '{n} items', { n }) : t('nothing'));
export function strip(V, wk = V.wk, act = 'cal.day') {
  return `<div class="weekstrip" role="group" aria-label="${esc(t('Week of {d}', { d: dn(wk) + ' ' + MO[mon(wk)] }))}">${V.strip(wk).map((s, i) => `<button type="button" data-act="${act}|${s.date}" aria-pressed="${s.sel}" class="${s.today ? 'is-today' : ''}${V.heavy.heavy[s.date] ? ' heavy' : ''}" >${WL[dow(s.date)]} <b>${dn(s.date)}</b><span class="sr-only">, ${esc(longDay(s.date) + (s.today ? ', ' + t('today') : '') + ', ' + cnt(s.n))}</span>${dots(s.src)}</button>`).join('')}</div>`;
}
// one row: time, source colour bar, title, quiet line. Important dated things are strong, routines faint (CR-09).
export function row(V, it, o = {}) {
  const past = V.settings.filters.show.dim && V.past(it), tm = o.agenda ? `<span class="ev-tm">${esc(it.date === V.today ? t('Today') : shortDay(it.date))}${it.t == null ? '' : `<small>${hm(it.t)}</small>`}</span>` : `<span class="ev-tm">${it.t == null ? esc(t('All day')) : hm(it.t)}</span>`;
  const big = Vw.isBig(it) && Vw.countdown(it, V.today), sub = o.agenda && it.src === 'reminder' ? (it.kindName || '') + ' \u00b7 ' + esc(t('in {n} days', { n: Math.max(0, Math.round((Date.parse(it.date) - Date.parse(V.today)) / 864e5)) })) : esc(subOf(V, it));
  const faint = it.src === 'routine' || it.src === 'chore' ? ' faint' : '';
  return `<button type="button" class="ev${past ? ' past' : ''}${it.done ? ' done' : ''}${faint}${it.src === 'deadline' ? ' strong' : ''}${V.heavy.heavy[it.date] && it.src === 'event' ? ' heavy' : ''}" data-act="cal.item|${esc(it.id)}" data-app="${esc(appOf(it))}"${colorStyle(it)}>${tm}<span class="ev-bar" aria-hidden="true"></span><span class="ev-t"><span class="tt">${esc(it.title)}${it.done ? `<span class="sr-only">, ${esc(t('done'))}</span>` : ''}</span>${sub || big ? `<small>${sub}${big ? (sub ? ' \u00b7 ' : '') + `<b class="cdn">${esc(big.text)}</b>` : ''}</small>` : ''}</span></button>`;
}
const more = (date) => `<button type="button" class="ev ev-more" data-act="cal.browse|list|${date}" hidden><span class="ev-tm"></span><span class="ev-bar"></span><span class="ev-t"><span class="tt">${esc(t('0 more'))}</span></span></button>`;
export function dayList(V, date, emptyTxt, noMore) {
  const l = V.day(date); if (!l.length) return `<p class="empty">${esc(emptyTxt || t('Nothing on {d}', { d: dayName(V, date, true) }))}</p>`;
  return `<div class="dl" data-fill${noMore ? ' data-nomore' : ''}>${l.map((i) => row(V, i)).join('')}${more(date)}</div>`;
}
// List: the full accessible view. Days with something, each with its rows; the day strip stays above it.
export function listBody(V, from, days = 30, o = {}) {
  const g = V.list(from, days); if (!g.length) return `<p class="empty">${esc(t('Nothing in the next {n} days.', { n: days }))}</p>`;
  return g.map((d) => `<div class="ag-day"><p class="dl-h">${esc(dayName(V, d.date) === longDay(d.date) ? longDay(d.date) : dayName(V, d.date) + ', ' + dn(d.date) + ' ' + MO[mon(d.date)])}</p><div class="dl">${d.items.map((i) => row(V, i)).join('')}</div></div>`).join('');
}
export function monthGridHtml(V, k7 = V.mo, act = 'cal.mday') {
  const g = V.grid(k7), head = byWeek(WL).map((w) => `<span class="wd" aria-hidden="true">${w}</span>`).join('');
  return `<div class="mgrid" role="group" aria-label="${esc(moLabel(k7))}">${head}${g.cells.map((c) => (c ? `<button type="button" data-act="${act}|${c.date}" aria-pressed="${c.sel}" class="${c.today ? 'is-today' : ''}${c.past ? ' past' : ''}${c.heavy ? ' heavy' : ''}" aria-label="${esc(longDay(c.date) + (c.today ? ', ' + t('today') : '') + ', ' + cnt(c.n) + (c.heavy ? ', ' + t('busy week') : ''))}"><b>${dn(c.date)}</b>${c.strong ? `<span class="mn" aria-hidden="true">${c.strong}${c.faint ? `<i>+${c.faint}</i>` : ''}</span>` : ''}${dots(c.src)}</button>` : '<span></span>')).join('')}</div>`;
}
const whoSeg = (V, cls) => `<div class="seg cal-seg ${cls || ''}" role="radiogroup" aria-label="${esc(t('Whose calendar'))}">${[['both', t('Both')], ['me', t('Me')]].concat(V.partner ? [['partneronly', V.partnerName]] : []).map(([v, l]) => `<button type="button" role="radio" aria-checked="${V.f.who === v}" data-act="cal.who|${v}">${esc(l)}</button>`).join('')}</div>`;
const chipsRow = (V) => { const cs = V.E.chips().filter((c) => c.kind !== 'person' && c.kind !== 'household'); return cs.length ? `<div class="calchips" role="group" aria-label="${esc(t('Calendars'))}">${cs.map((c) => `<button type="button" class="chip" aria-pressed="${c.on}" data-act="cal.chip|${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>` : ''; };
const addBtn = () => `<button type="button" class="btn btn--secondary btn--s" data-act="cal.add">${ic('plus')}${esc(t('Add'))}</button>`;
const view = (V, size) => V.UI.view[size] || (size === 'L' ? V.settings.view.phone : V.settings.view.laptop) || 'list';
const viewSeg = (V, size) => `<div class="seg seg--block vseg" role="radiogroup" aria-label="${esc(t('View'))}">${[['list', t('List')], ['day', t('Day')], ['week', t('Week')], ['month', t('Month')]].map(([v, l]) => `<button type="button" role="radio" aria-checked="${view(V, size) === v}" data-act="cal.view|${size}|${v}">${esc(l)}</button>`).join('')}</div>`;
const heading = (V) => esc(V.sel === V.today || V.sel === addDays(V.today, 1) ? dayName(V, V.sel) : shortDay(V.sel) + ' ' + MS[mon(V.sel)]);

const S = (V) => {
  const n = V.next; if (!n) return `<p class="empty">${esc(t('Nothing coming up'))}</p>`;
  const th = V.then, ac = Vw.mainAction(n, { now: V.nowMin, today: V.today });
  return `<button type="button" class="s-next" data-act="cal.item|${esc(n.id)}"><span class="wsub">${esc(t('Next'))} \u00b7 ${n.date === V.today ? '' : esc(dayName(V, n.date, true)) + ' '}${hm(n.t)}</span><span class="s-title">${esc(n.title)}</span><span class="wsub">${esc(fromNow(V, n) || subOf(V, n).replace(/ \u00b7 (Shared)$/, ''))}</span></button>`
    + (ac && ac.soon ? `<button type="button" class="btn btn--primary btn--s s-join" data-act="cal.join|${esc(n.id)}">${ic('video')}${esc(t('Join'))}</button>` : th ? `<button type="button" class="s-then" data-act="cal.item|${esc(th.id)}"><span class="wsub">${esc(t('Then'))} ${th.date === n.date ? '' : esc(dayName(V, th.date, true)) + ' '}${hm(th.t)}</span><span class="tt">${esc(th.title)}</span></button>` : '');
};
const M = (V) => strip(V) + dayList(V, V.sel, V.sel === V.today ? t('Nothing else today') : null, true) + '<p class="wsub mline" hidden></p>';
const dayBody = (V, size) => `<div class="dayline"><h4>${heading(V)}${V.day(V.sel).length ? ` <span class="cnt">${esc(cnt(V.day(V.sel).length))}</span>` : ''}</h4><button type="button" class="btn btn--plain btn--s dl-more" data-act="cal.browse|list|${V.sel}" hidden>${esc(t('0 more'))}</button>${V.sel !== V.today ? `<button type="button" class="btn btn--plain btn--s" data-act="cal.today">${esc(t('Today'))}</button>` : ''}</div>` + dayList(V, V.sel, V.sel === V.today ? t('Nothing else today') : null, true);
// Week on the phone: one row a day (the day opens it, its first things, then "+n more"), so all seven days are always in sight
const quiet = (it) => (it.src === 'routine' || it.src === 'chore' ? 1 : 0);
const weekRows = (V) => `<div class="wkl">${V.strip().map((s) => { const l = V.day(s.date).slice().sort((a, b) => quiet(a) - quiet(b)); return `<div class="wkd"><button type="button" class="wkd-h${s.today ? ' is-today' : ''}" data-act="cal.lday|${s.date}" aria-pressed="${s.sel}">${esc(shortDay(s.date))}<span class="sr-only">, ${esc(longDay(s.date) + (s.today ? ', ' + t('today') : '') + ', ' + cnt(l.length))}</span></button>`
  + (l.length ? `<div class="wkd-l" data-fillwk>${l.map((it) => `<button type="button" class="ev${V.settings.filters.show.dim && V.past(it) ? ' past' : ''}${it.done ? ' done' : ''}${it.src === 'routine' || it.src === 'chore' ? ' faint' : ''}" data-act="cal.item|${esc(it.id)}" data-app="${esc(appOf(it))}"${colorStyle(it)}><span class="ev-bar" aria-hidden="true"></span><span class="ev-t"><span class="tt">${it.t == null ? '' : hm(it.t) + ' '}${esc(it.title)}</span></span></button>`).join('')}<button type="button" class="wkd-more" data-act="cal.browse|list|${s.date}" hidden></button></div>` : `<p class="wsub wkd-l">${esc(t('Nothing'))}</p>`) + '</div>'; }).join('')}</div>`;
// Quick add (rating gap 6): shown on Calendar's own page only (calendar.css); quick.js reads and adds it, with Undo
const quickRow = () => `<form class="cal-qa" data-form="cal.qa.add" autocomplete="off"><span class="input-wrap">${ic('sparkles', 'icon--s lead')}<input class="input" data-in="cal.qa" enterkeyhint="done" aria-label="${esc(t('Quick add'))}" placeholder="${esc(t('Dinner Fri 7pm'))}"></span><button type="submit" class="icon-btn cal-qa-go" aria-label="${esc(t('Add it'))}">${ic('corner-down-left')}</button><p class="cal-qa-prev wsub" role="status" aria-live="polite"></p></form>`;
// Day: side by side (rating gap 8) with Both and a partner, as on the laptop page
const dayGrid = (V) => { const can = V.partner && V.f.who === 'both';
  return `<div class="tg-titlerow"><h4 class="tg-title">${heading(V)}</h4>${can ? `<button type="button" class="btn btn--plain btn--s cal-sbs" data-act="cal.split" aria-pressed="${!!V.UI.split}">${ic('columns-2')}${esc(t('Side by side'))}</button>` : ''}</div>` + hourGrid(V, [V.sel], { split: can && V.UI.split ? coupleCols(V) : null }); };
const L = (V) => {
  const v = view(V, 'L'), grid = v === 'week' && V.settings.view.grid;
  const body = v === 'month' ? `<h4 class="mtitle mtitle--s">${esc(moLabel(V.mo))}</h4>${monthGridHtml(V, V.mo, 'cal.lday')}`
    : v === 'week' ? (grid ? hourGrid(V, V.strip().map((s) => s.date), { act: 'cal.lday' }) : weekRows(V))
      : v === 'day' ? strip(V) + dayGrid(V) : strip(V) + `<div class="dl-list" data-fill-list>${listBody(V, V.sel, 14, { fill: true })}<button type="button" class="ev ev-more" data-act="cal.browse|list|${V.sel}" hidden><span class="ev-tm"></span><span class="ev-bar"></span><span class="ev-t"><span class="tt">${esc(t('0 more'))}</span></span></button></div>`;
  const top = quickRow() + `<div class="vrow">${viewSeg(V, 'L')}${V.sel !== V.today ? `<button type="button" class="btn btn--plain btn--s" data-act="cal.today">${esc(t('Today'))}</button>` : ''}</div>`;
  // Month and Week need the whole height: adding moves to the header, and whose calendar stays in More, Show
  return top + body + (v === 'month' || v === 'week' ? '' : `<div class="wfoot">${whoSeg(V)}${addBtn()}</div>`);
};
const W = (V) => {
  const cols = V.strip().map((s, i) => `<div class="wcol${V.heavy.heavy[s.date] ? ' heavy' : ''}" data-date="${s.date}"><button type="button" class="wcol-h${s.today ? ' is-today' : ''}" data-act="cal.day|${s.date}" aria-pressed="${s.sel}">${WS[dow(s.date)]} <b>${dn(s.date)}</b><span class="sr-only">, ${esc(longDay(s.date) + (s.today ? ', ' + t('today') : ''))}</span></button><div class="wcol-l" data-fillcol>${V.day(s.date).map((it) => { const past = V.settings.filters.show.dim && V.past(it);
    return `<button type="button" class="wc${past ? ' past' : ''}${it.done ? ' done' : ''}${it.src === 'routine' || it.src === 'chore' ? ' faint' : ''}" data-act="cal.item|${esc(it.id)}" data-app="${esc(appOf(it))}"${it.src === 'event' || it.src === 'routine' || it.src === 'task' ? (it.src === 'event' && !V.E.mayChange(V.E.byId(it.ref)) ? '' : ` data-drag="${esc(it.id)}"`) : ''}><span class="wc-tm">${esc((it.t == null ? (it.sub || t('All day')) : hm(it.t)) + (it.who === 'partner' ? ' \u00b7 ' + V.partnerName : ''))}</span><span class="wc-t">${esc(it.title)}</span></button>`; }).join('')}<button type="button" class="wc-more" data-act="cal.browse|list|${s.date}" hidden>${esc(t('0 more'))}</button></div></div>`).join('');
  const wk = V.wk, e = addDays(wk, 6);
  const now = V.sel !== V.today ? `<button type="button" class="btn btn--plain btn--s" data-act="cal.today">${esc(t('Today'))}</button>` : '';
  if (V.settings.view.grid) return hourGrid(V, V.strip().map((x) => x.date)) + `<div class="wsub lun"><span>${esc(t('Week {n}', { n: isoWeek(wk) }))} \u00b7 ${dn(wk)} \u2013 ${dn(e)} ${MO[mon(e)]}</span>${now}</div>`;
  return `<div class="wk">${cols}</div><div class="wsub lun"><span>${esc(t('Week {n}', { n: isoWeek(wk) }))} \u00b7 ${dn(wk)}${mon(wk) !== mon(e) ? ' ' + MS[mon(wk)] : ''} \u2013 ${dn(e)} ${MO[mon(e)]}</span>${now}</div>`;
};
const T = (V) => {
  const cm = V.coming().filter((i) => i.date > V.sel || (V.sel < V.today && i.date > V.today));
  return `<div class="mhead"><h4 class="mtitle">${esc(moLabel(V.mo))}</h4>${V.sel !== V.today ? `<button type="button" class="btn btn--plain btn--s" data-act="cal.today">${esc(t('Today'))}</button>` : ''}</div>${monthGridHtml(V)}`
    + `<div class="dl" data-fill data-max="3"><p class="dl-h">${esc(dayName(V, V.sel))}</p>${V.day(V.sel).length ? V.day(V.sel).map((i) => row(V, i)).join('') + more(V.sel) : `<p class="empty">${esc(t('Nothing on this day'))}</p>`}</div>`
    + `<div class="dl" data-fill data-head><p class="dl-h">${esc(t('Coming up'))}</p>${cm.map((i) => row(V, i, { agenda: 1 })).join('')}<button type="button" class="ev ev-more" data-act="cal.browse|list" hidden><span class="ev-tm"></span><span class="ev-bar"></span><span class="ev-t"><span class="tt">${esc(t('See all'))}</span></span></button></div>`
    + chipsRow(V) + `<div class="wfoot">${whoSeg(V)}${addBtn()}</div>`;
};
export const CAL = { S, M: (V) => M(V), L, W, T };
export const toolsFor = (V, size) => {
  const sh = ibtn('cal.sheet|show', 'settings', t('Show: whose calendar and what it shows')), srch = ibtn('cal.sheet|search', 'search', t('Search the calendar')), more = ibtn('cal.menu|more|' + size, 'ellipsis', t('More Calendar actions'), ' aria-haspopup="menu"');
  if (size === 'S') return ''; if (size === 'M') return ibtn('cal.add', 'plus', t('Add event'));
  if (size === 'L') { const v = view(V, 'L'), month = v === 'month'; return ibtn(month ? 'cal.mo|-1' : 'cal.wk|-1', 'chevron-left', month ? t('Previous month') : t('Previous week')) + ibtn(month ? 'cal.mo|1' : 'cal.wk|1', 'chevron-right', month ? t('Next month') : t('Next week')) + (month || v === 'week' ? ibtn('cal.add', 'plus', t('Add event')) : '') + more; }
  if (size === 'W') return ibtn('cal.wk|-1', 'chevron-left', t('Previous week')) + ibtn('cal.wk|1', 'chevron-right', t('Next week')) + srch + sh + addBtn() + more;   // Add as in the approved mockup's Wide header
  return ibtn('cal.mo|-1', 'chevron-left', t('Previous month')) + ibtn('cal.mo|1', 'chevron-right', t('Next month')) + more;
};
export { empty };
