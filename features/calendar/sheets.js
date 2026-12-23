// The sheets for one item and for adding: item, edit (with the plain-language line), browse (List, Day, Week, Month, Deadlines), show, search.
// Taken from design/widgets/calendar.html; each sheet is a function (V, state, ctx) -> {t, b, f?, focus?}.
import { itemExtras, templateRow, canListen } from './extras.js';
import { ic, esc, ibtn, btn, kv, notice, chips, chip, seg, tog, sg } from './html.js';
import { WL, MO, MS, hm, hmShow, dn, mon, longDay, shortDay, dayName, moLabel, subOf, appOf, fromNow, whenTxt, colorStyle, SRC, APP } from './model.js';
import { strip, row, listBody, monthGridHtml } from './views.js';
import { t } from '../../engines/calendar/strings.js';
import * as Vw from '../../engines/calendar/views.js';
import * as R from '../../engines/calendar/repeat.js';
import { hourGrid } from './grid.js';
import * as M from '../../engines/calendar/model.js';
import { niceInput } from '../../engines/calendar/fmt.js';
import { dayFrom } from '../../engines/calendar/dates.js';
import { addDays } from '../../engines/time/civil.js';
import { alertsOn, alertsOfEvent } from '../../engines/calendar/reminders.js';
import { monday, shiftMonth } from '../../engines/calendar/dates.js';

const evOf = (V, it) => (it && it.ref ? V.E.byId(it.ref) : null);
const people = (V, e) => { const l = V.E.whoIsComing ? V.E.whoIsComing(e.id) : null; return l; };
export function item(V, S) {
  const it = V.byRef(S.id) || S.found; if (!it) return { t: t('Gone'), b: `<p class="empty">${esc(t('That item is gone.'))}</p>` };
  const e = it.src === 'event' ? evOf(V, it) : null, sx = SRC[it.src] || ['', ''], ac = Vw.mainAction(it, { now: V.nowMin, today: V.today }), big = Vw.isBig(it) ? Vw.countdown(it, V.today) : null, editable = e && !(e.source && e.source.readOnly) && V.E.mayChange(e), mine = editable && it.who !== 'partner';
  let b = `<p class="src-line" data-app="${esc(appOf(it))}"${colorStyle(it)}><span class="ev-bar" aria-hidden="true"></span>${esc(sx[0])} \u00b7 ${esc(sx[1])}${it.kindName ? ' \u00b7 ' + esc(it.kindName) : ''}</p>`
    + `<div class="ish-when"><b>${esc(dayName(V, it.date) === longDay(it.date) ? longDay(it.date) : dayName(V, it.date) + ', ' + dn(it.date) + ' ' + MO[mon(it.date)])}</b><span>${esc(it.src === 'reminder' ? t('In {n} days', { n: Math.max(0, Math.round((Date.parse(it.date) - Date.parse(V.today)) / 864e5)) }) + ' \u00b7 ' + (it.repeat || t('Once')) : whenTxt(it) + (fromNow(V, it) ? ' \u00b7 ' + fromNow(V, it) : ''))}</span></div>`;
  if (big) b += `<div class="notice ok" role="status">${ic('timer')}<div><b class="cdn">${esc(big.text)}</b>${big.ready ? `<br><button type="button" class="btn btn--plain btn--s" data-act="cal.ready|${esc(it.ref)}">${esc(t(big.ready))}</button>` : ''}</div></div>`;
  let rows = '';
  if (it.milestone) rows += kv('flag', (it.milestone.name || t('Circle')) + ' ' + t('milestone'), (Vw.countdown(it, V.today) || {}).text || '');
  if (it.repeat && it.src !== 'reminder') rows += kv('repeat', it.repeat + (it.rotation ? ' \u00b7 ' + it.rotation : ''));
  if (it.alerts && it.alerts.length) rows += kv('bell', it.alerts.map((a) => M.ALERT_CHOICES.find((x) => x[0] === a)?.[1] || a + ' min').join(', ')); else if (it.remind) rows += kv('bell', it.remind);
  if (it.src !== 'holiday' && it.src !== 'sub') rows += kv(it.who === 'both' ? 'users' : 'user', it.who === 'both' ? (V.partner ? t('{a} and {b}', { a: t('You'), b: V.partnerName }) : t('You')) : it.who === 'partner' ? V.partnerName : t('You'), it.who === 'both' ? t('Shared: both of you see it and get the alert') : it.who === 'partner' ? t('From {name}\u2019s calendar', { name: V.partnerName }) : t('Only you'));
  if (it.place) rows += `<li><button type="button" class="row" data-act="cal.map|${esc(it.id)}"><span class="row-lead">${ic('map-pin')}</span><span class="row-text"><span class="row-title">${esc(it.place)}</span><span class="row-sub">${esc(t('Open the map'))}</span></span></button></li>`;
  if (it.link) rows += kv('link', it.link); if (S.wx) rows += kv('cloud-sun', t(WX[S.wx.icon] || 'Weather'), t('High {a}, low {b}', { a: degrees(S.wx.high), b: S.wx.low == null ? '' : degrees(S.wx.low) }) + (S.wx.rain != null ? ' \u00b7 ' + t('{n}% rain', { n: S.wx.rain }) : '')); if (it.shownIn) rows += kv('globe', it.shownIn, it.home ? t('At home: {t}', { t: it.home }) : '');
  if (it.travel) rows += kv('clock', t('Leave {n} min before', { n: it.travel.minutes }));
  if (it.src === 'deadline' || it.src === 'holiday') rows += kv('info', it.sub || '');
  if (e && e.note) rows += kv('lock', e.note, t('Private note. Only you see this'));
  if (it.notes) rows += kv('message-square', it.notes);
  for (const l of it.linked || []) rows += `<li><button type="button" class="row" data-act="cal.app|todo|${esc(l.id)}"><span class="row-lead">${ic('list-checks')}</span><span class="row-text"><span class="row-title">${esc(l.title)}</span><span class="row-sub">${esc(t('Open in To-Do'))}</span></span></button></li>`;
  if (rows) b += `<ul class="list kv" role="list">${rows}</ul>`;
  if (e && (e.invitees || []).length) { const w = V.E.whoIsComing(e.id); b += sg(t('Invited'), `<p class="wsub">${esc(w.summary)}</p>` + (w.list.length ? `<ul class="list kv" role="list">${w.list.map((p) => kv(p.status === 'yes' ? 'circle-check' : p.status === 'no' ? 'circle-x' : 'clock', p.name || p.email || V.name(p.uid), t(({ yes: 'Going', maybe: 'Maybe', no: 'Can\u2019t', pending: 'Waiting' })[p.status || 'pending'])).replace('<li>', '<li>')).join('')}</ul>` : `<p class="wsub">${esc(t('Who is coming is shown to people invited.'))}</p>`)); }
  if (e && V.E.waiting && (e.invitees || []).some((p) => p.uid === V.me)) b += sg(t('Your answer'), `<div class="rsvp">${[['yes', t('Going')], ['maybe', t('Maybe')], ['no', t('Can\u2019t')]].map(([k, l]) => `<button type="button" class="btn btn--secondary btn--s" data-act="cal.rsvp|${esc(e.id)}|${k}">${esc(l)}</button>`).join('')}</div>`);
  if (it.src === 'task') b += `<p class="wsub"><button type="button" class="btn btn--plain btn--s" data-act="cal.sheet|steps|${esc(it.ref)}">${ic('list-checks')}${esc(t('Break into dated steps'))}</button></p>` + sg(t('Progress'), chips(Vw && [['', t('Not started')], ['started', t('Started')], ['half', t('Half way')], ['done', t('Done')]].map(([v, l]) => chip(`cal.progress|${esc(it.ref)}|${v}`, l, (it.progress || '') === v)), t('Progress')));
  if (it.src === 'event' && e) { const cf = it.t != null ? V.all.filter((x) => x.id !== it.id && x.date === it.date && x.t != null && (x.src === 'event' || x.src === 'routine') && x.t < it.t + (it.dur || 45) && x.t + (x.dur || 45) > it.t) : []; if (cf.length) b += notice('triangle-alert', esc(t('Clashes with {list}.', { list: cf.map((c) => c.title + ' ' + hmShow(c.t)).join(', ') }))); }
  if (mine && it.t != null) b += sg(t('Move'), chips([['hour', t('+1 hour')], ['day', t('Tomorrow')], ['week', t('Next week')]].map(([k, l]) => `<button type="button" class="chip" data-act="cal.move|${esc(it.ref)}|${k}|${esc(it.occ || '')}">${esc(l)}</button>`), t('Move')));
  if (e && mine) b += sg(t('Add to my calendar'), `<div class="rsvp"><button type="button" class="btn btn--secondary btn--s" data-act="cal.addcal|${esc(e.id)}|google">${esc(t('Google Calendar'))}</button><button type="button" class="btn btn--secondary btn--s" data-act="cal.addcal|${esc(e.id)}|outlook">${esc(t('Outlook'))}</button><button type="button" class="btn btn--secondary btn--s" data-act="cal.addcal|${esc(e.id)}|file">${ic('download')}${esc(t('Calendar file'))}</button></div>`);
  if (it.src === 'task' || it.src === 'deadline') { const n = V.day(it.date).filter((x) => x.src === 'event' && x.t != null).length; if (n >= 4) b += notice('triangle-alert', esc(t('A busy day: {n} events are already on {d}.', { n, d: longDay(it.date) }))); }
  b += itemExtras(V, S, it, e, mine);
  let f = '';
  if (e && (e.kind === 'block' || it.src === 'task') && (it.dur || 0) > 0) f += `<button type="button" class="btn btn--secondary" data-act="cal.focus|${esc(it.id)}">${ic('timer')}${esc(t('Focus on this'))}</button>`;
  if (it.src === 'task' || it.src === 'chore') f += `<button type="button" class="btn btn--secondary" data-act="cal.app|${it.src === 'task' ? 'todo' : 'chores'}|${esc(it.ref)}">${ic('external-link')}${esc(it.src === 'task' ? t('Open in To-Do') : t('Open in Chores'))}</button>`;
  if (ac) f += ac.id === 'done' ? `<button type="button" class="btn btn--primary" data-act="cal.done|${esc(it.id)}">${ic(ac.icon)}${esc(it.done ? t('Not done') : t('Mark done'))}</button>` : `<button type="button" class="btn btn--primary" data-act="cal.${ac.id === 'join' ? 'join' : ac.id === 'map' ? 'map' : 'app'}|${ac.id === 'app' ? esc(ac.app) + '|' + esc(it.ref) : esc(it.id)}">${ic(ac.icon)}${esc(t(ac.label))}</button>`;
  if (editable || it.src === 'reminder') f += `<button type="button" class="btn btn--neutral" data-act="cal.edit|${esc(it.src === 'reminder' ? it.ref : it.ref)}|${esc(it.src)}">${ic('pencil')}${esc(t('Edit'))}</button>`;
  if (mine) f += `<button type="button" class="btn btn--neutral" data-act="cal.sheet|invite|${esc(e.id)}">${ic('user-plus')}${esc(t('Invite'))}</button>`;
  if (editable || it.src === 'reminder') f += `<button type="button" class="btn btn--neutral del" data-act="${it.repeat && it.src === 'event' ? 'cal.sheet|cancel|' + esc(it.ref) + '|' + esc(it.occ || it.date) : 'cal.del|' + esc(it.ref) + '|' + esc(it.src)}">${ic('trash-2')}${esc(t('Delete'))}</button>`;
  if (!ac && !f) f = `<button type="button" class="btn btn--neutral" data-act="cal.app|${esc(APP[it.src] || 'calendar')}">${ic('external-link')}${esc(t('Open in {app}', { app: sx[1] }))}</button>`;
  return { t: it.title, b, f: `<div class="acts">${f}</div>` };
}
const WX = { sun: 'Sunny', cloud: 'Cloudy', fog: 'Foggy', rain: 'Rain', snow: 'Snow', storm: 'Storms' };
const degrees = (c) => (typeof navigator !== 'undefined' && /-US$/i.test(navigator.language || '') ? Math.round(c * 9 / 5 + 32) + '\u00b0F' : c + '\u00b0C');
// ---- add and edit ----
export function newDraft(V, type = 'event') {
  const date = V.sel < V.today ? V.today : V.sel, d = { type, id: null, title: '', date, endDate: '', wk: monday(date), allDay: false, start: '', minutes: 60, rep: '', rule: null, until: '', color: '', whose: 'me', alerts: 'default', shared: false, place: '', kind: 'event', tz: '', note: '', notes: '', countdown: false, circleId: '', quick: '', name: '', month: +date.slice(5, 7), day: String(dn(date)), circle: 'other', categoryId: 'cat-birthday', remind: 'day', scope: 'home' };
  const st = date === V.today ? Math.max(9 * 60, Math.ceil((V.nowMin + 1) / 60) * 60) : 9 * 60; d.start = hm(st); return d;
}
export function draftOf(V, it) {
  if (it.src === 'reminder') { const o = V.E.state().occasions.find((x) => x.id === it.ref); return o ? { type: 'reminder', id: o.id, name: o.name, title: o.name, date: it.date, wk: monday(it.date), month: o.month, day: String(o.day), circle: o.circle || 'other', categoryId: o.categoryId, remind: o.remind || 'day', year: o.year || null, note: o.note || '', scope: o.scope || 'home' } : null; }
  const e = V.E.byId(it.ref); if (!e) return null; const mins = e.allDay ? 0 : M.minutesOf(e);
  return { type: 'event', id: e.id, title: e.title, date: e.start.date, endDate: e.allDay && e.end.date > e.start.date ? e.end.date : '', wk: monday(e.start.date), allDay: e.allDay, start: e.start.time ? hm(M.minutesOf ? (+e.start.time.slice(0, 2) * 60 + +e.start.time.slice(3, 5)) : 0) : '9:00', minutes: mins || 60, rep: R.choiceOf(e.repeat && { ...e.repeat, until: undefined }), rule: e.repeat, until: (e.repeat && e.repeat.until) || '', color: M.hexColor(e.color), whose: e.owner && e.owner !== V.me ? 'partner' : 'me', was: { shared: e.owner === null || !!e.shared, whose: e.owner && e.owner !== V.me ? 'partner' : 'me', color: M.hexColor(e.color) }, locked: !!(e.source || e.legacy), alerts: alertsOfEvent(e), shared: e.owner === null || !!e.shared, place: e.place || e.url || '', kind: e.kind || 'event', tz: e.start.tz || '', note: e.note || '', notes: e.notes || '', countdown: !!e.countdown, rotation: e.rotation || null, circleId: (e.milestone && e.milestone.circleId) || '' };
}
const field = (id, label, inner, help) => `<div class="f-grp"><label class="f-lab" for="${id}">${esc(label)}</label>${inner}${help ? `<p class="f-help">${esc(help)}</p>` : ''}</div>`;
const input = (id, key, val, o = {}) => `<div class="input-wrap">${o.icon ? ic(o.icon, 'icon--s lead') : ''}<input class="input" id="${id}" data-f="${key}" data-in="cal.f.in|${key}" autocomplete="off"${o.mode ? ` inputmode="${o.mode}"` : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''} value="${esc(val)}"></div>`;
const iso = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
const shown = (v) => (iso(v) ? niceInput(v) : v || '');
// Alerts: several at once (rating gap 10). 'default' = the standard for the kind, [] = none, else each chosen lead; a lead chip adds or removes itself.
const alertChips = (a) => { const on = alertsOn(a), ck = (v, label, sel) => `<button type="button" class="chip" role="checkbox" aria-checked="${!!sel}" data-act="cal.f.alert|${esc(v)}">${esc(label)}</button>`;
  return `<div class="chips" role="group" aria-label="${esc(t('Alerts'))}">${ck('default', t('Standard for this kind'), !on)}${M.ALERT_CHOICES.map(([v, l]) => ck(v, t(l), v === 'none' ? !!on && !on.length : !!on && on.includes(v))).join('')}</div>`; };
const fset = (k, v, cur, label) => chip(`cal.f.set|${k}|${esc(v)}`, label, String(cur) === String(v));
const LENGTHS = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [90, '1\u00bd h'], [120, '2 h']];
export function edit(V, S) {
  const d = S.draft, ev = d.type === 'event', lap = typeof window !== 'undefined' && window.innerWidth >= 701; let b = '';
  const quick = () => chips(['9:00', '12:00', '15:00', '18:00'].map((x) => fset('start', x, d.start, hmShow(x))), t('Quick start times'));
  const at = {}; let cur = 'top'; const sec = (k) => { at[cur] = (at[cur] || '') + b; b = ''; cur = k; };
  if (!d.id) b += seg('cal.f.set|type', [['event', t('Event')], ['reminder', t('Birthday or yearly day')]], d.type, t('Kind'));
  if (!d.id && ev) b += templateRow(V) + `<div class="qadd"><label class="f-lab" for="f-quick">${esc(t('Say it in plain words'))}</label><div class="input-wrap">${ic('sparkles', 'icon--s lead')}<input class="input" id="f-quick" data-in="cal.f.quick" autocomplete="off" placeholder="${esc(t('Lunch with Sam Friday at noon at Park Place'))}" value="${esc(d.quick)}">${canListen() ? ibtn('cal.voice', 'mic', t('Say it')) : ''}</div>${S.preview && S.preview.chips && S.preview.chips.length ? `<div class="qprev" role="status">${S.preview.chips.map((c) => `<span>${esc(c.label)}</span>`).join(' \u00b7 ')}${(S.preview.warnings || []).length ? `<br><span class="f-err">${esc(t('Check the highlighted parts.'))}</span>` : ''}</div>` : ''}</div>`;
  sec('title');
  b += field('f-title', ev ? t('Title') : t('Name'), input('f-title', ev ? 'title' : 'name', ev ? d.title : d.name, { ph: ev ? t('Lunch with Sam') : t('Jo') }) + (S.err === 'title' || S.err === 'name' ? `<p class="f-err" role="alert">${esc(t(ev ? 'Add a title to save.' : 'Add a name to save.'))}</p>` : ''));
  if (ev) {
    sec('day');
    b += `<div class="f-grp"><div class="f-dayhead"><span class="f-lab" id="fl-day">${esc(t('Day'))} \u00b7 <span class="f-when">${esc(dayName(V, d.date) === longDay(d.date) ? longDay(d.date) : dayName(V, d.date) + ', ' + dn(d.date) + ' ' + MO[mon(d.date)])}</span></span><span class="f-wknav">${ibtn('cal.f.wk|-1', 'chevron-left', t('Previous week'))}${ibtn('cal.f.wk|1', 'chevron-right', t('Next week'))}</span></div><div class="f-pick">${strip({ ...V, strip: (w) => Vw.weekStrip(V.all, w, d.date, V.f, V.today, V.nowMin), heavy: V.heavy, wk: d.wk }, d.wk, 'cal.f.day')}</div></div>`;
    sec('allday');
    b += tog('cal.f.allday', t('All day'), d.allDay);
    if (d.allDay) b += `<div class="f-grp"><label class="f-lab" for="f-end">${esc(t('Last day (for a trip or a few days)'))}</label>${input('f-end', 'endDate', shown(d.endDate), { ph: t('Same day, or a day like 24 Dec') })}${S.err === 'endDate' ? `<p class="f-err" role="alert">${esc(t('Type a day like 24 Dec, on or after the first day.'))}</p>` : ''}</div>`;
    else b += field('f-start', t('Starts'), input('f-start', 'start', d.start, { icon: 'clock', mode: 'numeric' }) + (S.err === 'start' ? `<p class="f-err" role="alert">${esc(t('Type a time like 16:00 or 4pm.'))}</p>` : '') + (lap ? '' : `<div id="f-clash">${clashBox(S)}</div>`), lap ? '' : t('Type a time, or pick one')) + (lap ? '' : quick())
      + (lap ? '' : `<div class="f-grp"><span class="f-lab" id="fl-dur">${esc(t('How long'))}</span>${seg('cal.f.set|minutes', LENGTHS, d.minutes, t('How long'))}</div>`);
    if (lap && !d.allDay) { sec('length'); b += field('f-dur', t('How long'), `<select class="input" id="f-dur" data-chg="cal.f.dur">${LENGTHS.concat([15, 30, 60, 90, 120].includes(+d.minutes) ? [] : [[d.minutes, d.minutes + ' min']]).sort((x, y) => x[0] - y[0]).map(([v, l]) => `<option value="${v}"${+d.minutes === +v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`); }
    sec('repeat');
    b += sg(t('Repeat'), chips(R.CHOICES.map(([v, l]) => fset('rep', v, d.rep, t(l))).concat(d.rep === 'custom' ? [fset('rep', 'custom', d.rep, d.rule ? R.describe(d.rule) : t('Custom'))] : []), t('Repeat')));
    if (d.rep) b += field('f-until', t('Ends'), input('f-until', 'until', shown(d.until), { icon: 'repeat', ph: t('Never, or a day like 24 Dec') }) + (S.err === 'until' ? `<p class="f-err" role="alert">${esc(t('Type a day like 24 Dec.'))}</p>` : S.err === 'before' ? `<p class="f-err" role="alert">${esc(t('"Repeat until" must be after the first date.'))}</p>` : ''));
    sec('alert');
    b += sg(t('Alerts'), alertChips(d.alerts));
    sec('kind');
    b += sg(t('Kind'), chips(M.KINDS.map((k) => fset('kind', k, d.kind, t(k[0].toUpperCase() + k.slice(1)))), t('Kind')));
    sec('colour');
    b += sg(t('Colour'), chips(M.COLORS.map(([c, l]) => `<button type="button" class="chip" role="radio" aria-checked="${(d.color || '') === c}" data-act="cal.f.set|color|${c}"><span class="cdot"${c ? ` style="--evc:${c}"` : ''} aria-hidden="true"></span>${esc(t(l))}</button>`), t('Colour')));
    sec('rotation');
    if ((V.settings.rotations || []).length) b += sg(t('Rotation'), chips([`<button type="button" class="chip" role="radio" aria-checked="${!d.rotation}" data-act="cal.f.rot|">${esc(t('Every time'))}</button>`].concat(V.settings.rotations.flatMap((r, i) => r.pattern.map((L) => `<button type="button" class="chip" role="radio" aria-checked="${!!d.rotation && d.rotation.id === r.id && d.rotation.on === L}" data-act="cal.f.rot|${i}|${esc(L)}">${esc(r.name + ' ' + L)}</button>`))), t('Rotation')));
    sec('who');
    if (V.partner && !d.locked) { if (!d.shared && (V.E.canEditPartner() || d.whose === 'partner')) b += sg(t('Whose calendar'), chips([['me', t('Me')], ['partner', V.partnerName]].map(([w, l]) => fset('whose', w, d.whose || 'me', l)), t('Whose calendar')));
      b += `<ul class="list" role="list"><li>${tog('cal.f.shared', t('Share with {name}', { name: V.partnerName }), d.shared, { sub: t('{name} sees it and gets the alert too', { name: V.partnerName }) })}</li></ul>`; }
    sec('place');
    b += field('f-place', t('Place or link'), input('f-place', 'place', d.place, { icon: 'map-pin', ph: t('Optional') }));
    sec('tz');
    b += field('f-tz', t('Time zone (leave empty for yours)'), input('f-tz', 'tz', d.tz, { icon: 'globe', ph: t('London, Tokyo or Europe/London') }) + (S.err === 'tz' ? `<p class="f-err" role="alert">${esc(t('That zone is not known.'))}</p>` : ''));
    sec('notes');
    b += field('f-note', t('Private note'), `<textarea class="input" id="f-note" data-f="note" data-in="cal.f.in|note" rows="2" placeholder="${esc(t('Only you see this'))}">${esc(d.note)}</textarea>`) + field('f-notes', t('Notes'), `<textarea class="input" id="f-notes" data-f="notes" data-in="cal.f.in|notes" rows="2">${esc(d.notes)}</textarea>`);
    sec('circle');
    if ((S.circles || []).length) b += sg(t('Milestone'), chips([['', t('Not a milestone')]].concat(S.circles.map((c) => [c.id, c.name])).map(([v, l]) => fset('circleId', v, d.circleId || '', l)), t('Milestone')) + `<p class="f-help">${esc(t('The circle sees only the day and title.'))}</p>`);
    sec('countdown');
    b += `<ul class="list" role="list"><li>${tog('cal.f.countdown', t('Show a countdown'), d.countdown, { sub: t('Days to go on the card, with a get ready button') })}</li></ul>`;
  } else {
    sec('yearly');
    b += sg(t('Kind'), chips(V.E.categories().map((c) => fset('categoryId', c.id, d.categoryId, c.name)), t('Kind')));
    b += sg(t('Month'), `<div class="months" role="radiogroup" aria-label="${esc(t('Month'))}">${MS.map((m, i) => fset('month', i + 1, d.month, m)).join('')}</div>`);
    b += field('f-rday', t('Day'), `<div class="input-wrap" style="max-width:140px"><input class="input" id="f-rday" data-f="day" data-in="cal.f.in|day" inputmode="numeric" autocomplete="off" value="${esc(d.day)}"></div>` + (S.err === 'day' ? `<p class="f-err" role="alert">${esc(t('Type a day from 1 to 31.'))}</p>` : ''));
    b += sg(t('Circle'), chips([['close', t('Close')], ['other', t('Other')]].map(([v, l]) => fset('circle', v, d.circle, l)), t('Circle')) + `<p class="f-help">${esc(t('For a close person, a gift task is made a week ahead.'))}</p>`);
    b += sg(t('Who sees it'), chips([['home', t('Household')], ['me', t('Only me')]].map(([v, l]) => fset('scope', v, d.scope, l)), t('Who sees it')) + `<p class="f-help">${esc(t('Only you see a personal day.'))}</p>`);
    b += sg(t('Remind me'), chips([['day', t('On the day')], ['eve', t('The evening before')], ['week', t('1 week before')]].map(([v, l]) => fset('remind', v, d.remind, l)), t('Remind me')));
  }
  sec('end');
  const ORDER = lap ? ['top', 'title', 'day', 'allday', 'length', 'place', 'repeat', 'alert', 'colour', 'who', 'circle', 'notes', 'yearly', 'kind', 'rotation', 'tz', 'countdown'] : ['top', 'title', 'day', 'allday', 'repeat', 'alert', 'kind', 'colour', 'rotation', 'who', 'place', 'tz', 'notes', 'circle', 'countdown', 'yearly'];
  if (lap && ev && !d.allDay) { at.allday = (at.allday || '') ; const i = at.allday.indexOf('<div class="f-grp"><label class="f-lab" for="f-start"'); if (i >= 0) { const toggle = at.allday.slice(0, i), start = at.allday.slice(i).replace(/<span class="f-lab" id="fl-dur">[\s\S]*$/, ''); at.allday = `<div class="cal-2">${start}${at.length || ''}</div>`; at.length = quick() + toggle; } }
  if (lap && ev) at.top = `<div id="f-clash">${clashBox(S)}</div>` + (at.top || '');
  b = ORDER.map((k) => at[k] || '').join('');
  if (lap && d.id) { const del = ev && d.rep ? `cal.sheet|cancel|${esc(d.id)}|${esc(d.date)}` : `cal.del|${esc(d.id)}|${ev ? 'event' : 'reminder'}`; const picture = ev ? `<div class="f-grp"><span class="f-lab">${esc(t('Photo or screenshot'))}</span><button type="button" class="btn btn--secondary btn--s" data-act="cal.sheet|capture">${ic('image')}${esc(t('Add a picture'))}</button></div>` : ''; b += picture; return { t: ev ? t('Edit event') : t('Edit yearly day'), b, f: `<button type="button" class="btn btn--neutral del" data-act="${del}">${ic('trash-2')}${esc(t('Delete'))}</button><span class="cal-sp"></span><button type="button" class="btn btn--neutral" data-act="cal.sheet.cancel">${esc(t('Cancel'))}</button><button type="button" class="btn btn--primary" data-act="cal.f.save">${esc(t('Save'))}</button>` }; }
  return { t: d.id ? (ev ? t('Edit event') : t('Edit yearly day')) : ev ? t('New event') : t('New yearly day'), b, f: `<button type="button" class="btn btn--neutral" data-act="cal.sheet.cancel">${esc(t('Cancel'))}</button><button type="button" class="btn btn--primary" data-act="cal.f.save">${esc(d.id ? t('Save') : t('Add'))}</button>`, focus: d.id ? null : ev ? '#f-quick' : '#f-title' };
}
export const clashBox = (S) => { const c = S.clash; if (!c || !c.hard || !c.hard.length) return ''; return notice('triangle-alert', esc(t('Clashes with {list}.', { list: c.hard.map((i) => (typeof i === 'string' ? i : i.title)).join(', ') })), c.free != null ? `<br><button type="button" class="btn btn--plain btn--s" data-act="cal.f.set|start|${hm(c.free)}">${esc(t('Use {time} instead', { time: hmShow(c.free) }))}</button>` : ''); };
// ---- browse: List, Day, Week, Month, Deadlines ----
export function browse(V, S) {
  const tab = S.tab || 'list', tabs = seg('cal.tab', [['list', t('List')], ['day', t('Day')], ['week', t('Week')], ['month', t('Month')], ['deadlines', t('Deadlines')]], tab, t('View'));
  let b = tabs, ttl = t('List');
  if (tab === 'month') { ttl = t('Month'); const k7 = S.mo || V.mo; b += `<div class="mo-sheet"><div class="mhead"><h4 class="mtitle">${esc(moLabel(k7))}</h4>${V.sel !== V.today ? `<button type="button" class="btn btn--plain btn--s" data-act="cal.today">${esc(t('Today'))}</button>` : ''}${ibtn('cal.bmo|-1', 'chevron-left', t('Previous month'))}${ibtn('cal.bmo|1', 'chevron-right', t('Next month'))}</div>${monthGridHtml(V, k7)}</div>`
    + `<div class="ag-day"><p class="dl-h">${esc(dayName(V, V.sel) === longDay(V.sel) ? longDay(V.sel) : dayName(V, V.sel) + ', ' + dn(V.sel) + ' ' + MO[mon(V.sel)])}</p>${V.day(V.sel).length ? `<div class="dl">${V.day(V.sel).map((i) => row(V, i)).join('')}</div>` : `<p class="empty">${esc(t('Nothing on this day.'))} <button type="button" class="btn btn--plain btn--s" data-act="cal.add">${esc(t('Add an event'))}</button></p>`}</div>`; }
  else if (tab === 'week') { ttl = t('Week'); b += `<div class="mhead"><h4 class="mtitle">${esc(dn(V.wk) + ' ' + MS[mon(V.wk)] + ' \u2013 ' + dn(addDays(V.wk, 6)) + ' ' + MS[mon(addDays(V.wk, 6))])}</h4>${ibtn('cal.wk|-1', 'chevron-left', t('Previous week'))}${ibtn('cal.wk|1', 'chevron-right', t('Next week'))}</div>` + (S.agenda ? V.strip().map((s) => `<div class="ag-day"><p class="dl-h">${esc(longDay(s.date))}${s.date === V.today ? ' \u00b7 ' + esc(t('Today')) : ''}</p>${V.day(s.date).length ? `<div class="dl">${V.day(s.date).map((i) => row(V, i)).join('')}</div>` : `<p class="empty">${esc(t('Nothing'))}</p>`}</div>`).join('') : hourGrid(V, V.strip().map((s) => s.date))) + `<button type="button" class="btn btn--plain btn--s" data-act="cal.agenda">${esc(S.agenda ? t('Show the hour grid') : t('Show as a list'))}</button>`; }
  else if (tab === 'day') { ttl = t('Day'); b += strip(V) + `<h4 class="tg-title">${esc(longDay(V.sel))}</h4>` + (S.agenda ? `<div class="ag-day">${V.day(V.sel).length ? `<div class="dl">${V.day(V.sel).map((i) => row(V, i)).join('')}</div>` : `<p class="empty">${esc(t('Nothing on this day.'))}</p>`}</div>` : hourGrid(V, [V.sel])) + `<button type="button" class="btn btn--plain btn--s" data-act="cal.agenda">${esc(S.agenda ? t('Show the hour grid') : t('Show as a list'))}</button>`; }
  else if (tab === 'deadlines') { ttl = t('Deadlines'); const l = V.deadlines(); b += l.length ? `<p class="wsub">${esc(t('Tasks, chores and bills with a due day, soonest first.'))}</p><div class="dl">${l.map((i) => row(V, i, { agenda: 1 })).join('')}</div>` : `<p class="empty">${esc(t('No deadlines in the next 60 days.'))}</p>`; }
  else { const from = S.from && S.from > V.today ? S.from : V.today; const occ = V.E.upcomingOccasions(30); b += `<p class="wsub">${esc(from === V.today ? t('The next 30 days') : t('From {d}', { d: longDay(from) }))} \u00b7 ${esc(V.f.who === 'both' ? t('both of you') : V.f.who === 'me' ? t('your calendar') : t('{name}\u2019s calendar', { name: V.partnerName }))}</p>`
    + (occ.length ? `<div class="ag-day"><p class="dl-h">${esc(t('Birthdays and yearly days'))}</p><div class="dl">${occ.map((o) => `<button type="button" class="ev" data-act="cal.item|occ:${esc(o.id)}:${esc(o.date)}" data-app="calendar"><span class="ev-tm">${esc(shortDay(o.date))}</span><span class="ev-bar" aria-hidden="true"></span><span class="ev-t"><span class="tt">${esc(o.title)}</span><small>${esc(o.kindName)} \u00b7 ${esc(t('in {n} days', { n: o.in }))}</small></span></button>`).join('')}</div></div>` : '') + listBody(V, from, 30); }
  return { t: ttl, b };
}
export function show(V) {
  const f = V.f, cs = V.E.chips();
  const people_ = `<div class="seg seg--block" role="radiogroup" aria-label="${esc(t('Whose calendar'))}">${[['both', t('Both')], ['me', t('Me')]].concat(V.partner ? [['partneronly', V.partnerName]] : []).map(([v, l]) => `<button type="button" role="radio" aria-checked="${f.who === v}" data-act="cal.who|${v}">${esc(l)}</button>`).join('')}</div>`;
  const keys = Vw.SHOWS.map((s) => s[0]).filter((k) => k !== 'dim').concat('sub'), all = keys.every((k) => f.show[k] !== false);
  return { t: t('Show'), b: sg(t('Whose calendar'), people_) + sg(t('Show'), `<button type="button" class="btn btn--secondary btn--s" data-act="cal.showall|${all ? 0 : 1}">${esc(all ? t('Clear all') : t('Show all'))}</button><ul class="list" role="list">${Vw.SHOWS.map((s) => `<li><label class="row"><span class="sdot" data-app="${esc(s[2])}" aria-hidden="true"></span><span class="row-text"><span class="row-title">${esc(t(s[1]))}</span></span><input type="checkbox" class="toggle" role="switch" data-chg="cal.show|${esc(s[0])}"${f.show[s[0]] !== false ? ' checked' : ''} aria-label="${esc(t(s[1]))}"></label></li>`).join('')}</ul>`)
    + (cs.filter((c) => c.kind !== 'person' && c.kind !== 'household').length ? sg(t('Calendars'), `<ul class="list" role="list">${cs.filter((c) => c.kind !== 'person' && c.kind !== 'household').map((c) => `<li>${tog('cal.chip|' + esc(c.id), c.name, c.on)}</li>`).join('')}</ul>`) : '') + `<p class="wsub">${esc(t('Colours: Calendar, To-Do, Chores and Schedule each keep their own.'))}</p>` };
}
export function searchResults(V, S) {
  const q = S.q || '', res = S.res || { items: [], jump: null };
  return (q && res.jump ? `<button type="button" class="btn btn--secondary" data-act="cal.jump|${esc(res.jump)}">${ic('calendar-days')}${esc(t('Go to {d}', { d: longDay(res.jump) }))}</button>` : '') + (q ? (res.items.length ? `<div class="dl">${res.items.map((i) => row(V, i, { agenda: 1 })).join('')}</div>` : `<p class="empty">${esc(t('Nothing found for \u201c{q}\u201d.', { q }))}</p>`) : `<p class="wsub">${esc(t('Finds events, birthdays, holidays, routines and tasks, or jumps to a day.'))}</p>`);
}
export function search(V, S) {
  return { t: t('Search'), focus: '#cal-q', b: `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="cal-q" data-in="cal.search" autocomplete="off" placeholder="${esc(t('A word, a place, or a day like Dec 24'))}" value="${esc(S.q || '')}" aria-label="${esc(t('Search the calendar'))}"></div><div id="cal-res" class="f-grp" aria-live="polite">${searchResults(V, S)}</div>` };
}
edit.load = async (V, S) => { S.circles = await V.E.circles(); };
item.load = async (V, S) => { let it = V.byRef(S.id); S.found = null; if (!it && String(S.id).startsWith('occ:')) { const day = String(S.id).split(':').pop(); it = S.found = V.E.occItems(day, day).find((i) => i.id === S.id) || null; } S.wx = null; if (it && V.settings.toggles.weather && V.E.isOutdoor(it)) { const r = await V.E.weatherFor(it).catch(() => null); if (r && r.ok) S.wx = r; } };
export const SHEETS = { item, edit, browse, show, search };
export { shiftMonth };
