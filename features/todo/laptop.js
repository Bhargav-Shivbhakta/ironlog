// The To-Do laptop page (design/laptop-pages-a.html, the todo-* screens): tabs Today, Upcoming, This week, Someday, All, Done and Board, a main column and a side
// column, and the open task beside the list. It draws from the same view model as the widget, and its controls are the widget's own actions (data-act="td.*", "un.*"),
// so a phone and a laptop change the same records the same way. data-lap marks what only this page does: tabs, the open task, a day's add button.
import { ic, esc } from './html.js';
import { dLabel } from './model.js';
import { focusHTML, parseChips } from './views.js';
import { blank } from './acts.js';
import { APPS, ICONS, label } from '../../engines/todo/upnext.js';
import { addDays, weekday, daysBetween, timeShort, timesIn, MON3 } from '../../engines/todo/dates.js';
import { PRIORITIES } from '../../engines/todo/model.js';
import { weekStartOf } from '../../engines/time/civil.js';
import { yieldToMain, yieldFrame } from '../../core/ui/yield.js';
import { watchEdges } from '../../core/ui/scroll-edges.js';
import { monthGrid, monthOf, stepMonth, byDay, longDay, startMonthDrag } from './month.js';

export const TABS = [['today', 'Today'], ['upcoming', 'Upcoming'], ['week', 'This week'], ['month', 'Month'], ['someday', 'Someday'], ['all', 'All'], ['done', 'Done'], ['board', 'Board'], ['settings', ic('settings') + '<span class="sr-only">Settings</span>']];     // the gear: To-Do settings (Settings v2)
export const tabHash = (k) => (k === 'today' ? '#todo' : '#todo?tab=' + k);
const COLORS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--color-list-${n})`);      // list dots, from the kit (design/tokens.css)
const WD3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const day = (k) => `${WD3[weekday(k)]} ${+k.slice(8)} ${MON3[+k.slice(5, 7) - 1]}`;
const btn = (attr, text, cls = 'lb-sec', icon = '') => `<button type="button" class="lb ${cls}" ${attr}>${icon ? ic(icon) : ''}${text}</button>`;
const hh = (title, end = '') => `<div class="blkh"><h2 class="hh">${title}</h2>${end}</div>`;

const styles = () => { const rel = 'features/todo/todo-laptop.css', built = window.__assets && window.__assets[rel];
  const url = built ? new URL(built, new URL('../../', import.meta.url)).href : new URL('./todo-laptop.css', import.meta.url).href;
  let l = document.querySelector(`link[href="${url}"]`);
  if (l && (l.sheet || l.dataset.ready)) return Promise.resolve();
  return new Promise((ok) => { if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.append(l); } const done = () => { l.dataset.ready = '1'; ok(); }; l.addEventListener('load', done, { once: true }); l.addEventListener('error', done, { once: true }); });
};

export function createLaptop(ctx) {
  const { engine, UI } = ctx, st = { tab: 'today', open: null, more: new Set(), month: null, mday: null };
  let mdragAt = 0;
  const phone = () => typeof window !== 'undefined' && window.innerWidth < 701;          // the phone page (CEO 2026-12-24): one column, the open task over the list
  let el = null, seq = 0, side = null, ro = null, mo = null;
  const color = (V, listId) => { const i = V.engine.lists().findIndex((l) => l.id === listId); return i < 0 ? null : (V.engine.lists()[i].color || COLORS[i % COLORS.length]); };
  const dot = (c) => `<i class="dot" style="--c:${esc(c)}"></i>`;
  const R = (V, list) => list.map((t) => V.row.get(t.id)).filter(Boolean);
  const fil = () => UI.filter.P || null;
  const eng = () => { const f = fil(); return f && (f.list || f.tag || f.lists) ? (f.list ? { list: f.list } : f.lists ? { lists: f.lists } : { tag: f.tag }) : null; };          // an area filter is its lists
  // a saved or smart filter is its own list: the tab keeps only what it matches
  const kept = (V, rows) => { const f = fil(); if (!f || !(f.q || f.saved)) return rows; const ids = new Set(V.engine.runFilter(f.q || V.engine.filterOf(f)).map((t) => t.id)); return rows.filter((t) => ids.has(t.id)); };
  const view = (V, name) => kept(V, R(V, V.engine.view(name, eng())));

  // ---------- one task ----------
  function sub(V, t, o) {
    const p = [], f = V.focus && V.focus.taskId === t.id, b = V.blockedBy(t), n = t.due;
    if (t.done) p.push(t.by && t.by !== 'You' ? esc(t.by) + ' ticked it' + (t.at ? ' at ' + esc(t.at) : '') : 'Done' + (t.at ? ' ' + esc(t.at) : ''));
    else if (o.someday) p.push('No date');
    else {
      if (f) p.push(`${ic('timer')}Focus running`);
      if (n != null && n < 0) p.push(`<span class="late">${esc(dLabel(V.today, n))}</span>`);
      else if (t.time) p.push((n === 0 ? 'Before ' : '') + esc(timeShort(t.time)) + (t.raw.blockRefs && t.raw.blockRefs[0] && t.raw.blockRefs[0].label ? ', in ' + esc(t.raw.blockRefs[0].label) : ''));
      else if (o.date && n != null) p.push(esc(n === 0 ? 'Today' : day(t.raw.due)));
      else if (n === 0 && !o.noToday) p.push('Today');
      if (b) p.push(`${ic('lock')}Waiting on ${esc(b.n)}`);
      else if (t.subs.length) p.push('Steps ' + t.subs.filter((s) => s.d).length + ' of ' + t.subs.length);
      else if (t.repRule && !t.time) p.push(esc(t.rep));
    }
    if (t.list && !o.noList) p.push(dot(color(V, t.listId) || 'var(--color-graphic)') + esc(t.list));
    const from = t.raw.from; if (from && from.app && from.app !== 'todo') p.push(`${ic(ICONS[from.app] || 'circle')}From ${esc(APPS[from.app] || from.app)}`);
    if (t.snoozed) p.push(`${ic('bell-off')}Snoozed`);
    if (t.who === 'from') p.push('From ' + esc(t.whoName));
    return p.map((x) => `<span class="pi">${x}</span>`).join('<em>,</em> ');
  }
  const tick = (V, t) => { const b = V.blockedBy(t); return `<button type="button" class="chk${t.done ? ' on' : ''}${b && !t.done ? ' blocked' : ''}" data-act="td.tick|${esc(t.id)}" aria-pressed="${t.done}" aria-label="${t.done ? 'Mark not done: ' : b ? 'Waiting, explain: ' : 'Done: '}${esc(t.n)}"><i>${ic('check')}</i></button>`; };
  const who = (V, t) => (t.who === 'to' ? `<span class="av sam" role="img" aria-label="Given to ${esc(t.whoName)}">${esc((t.whoName || '?')[0])}</span>` : t.done && t.by && t.by !== 'You' ? `<span class="av sam" role="img" aria-label="${esc(t.by)}">${esc(t.by[0])}</span>` : '');
  function row(V, t, o = {}) {
    const s = sub(V, t, o), sel = st.open === t.id;
    return `<div class="wl trw${t.done ? ' done' : ''}${sel ? ' sel' : ''}" data-tid="${esc(t.id)}">${tick(V, t)}<button type="button" class="tx" data-lap="open|${esc(t.id)}" aria-expanded="${sel}"><b>${esc(t.n)}</b>${s ? `<span>${s}</span>` : ''}</button>${who(V, t)}${t.pri >= 3 && !t.done ? `<span class="flag" role="img" aria-label="High priority">${ic('flag')}</span>` : ''}`
      + (o.drag && !t.done ? `<button type="button" class="grip dhandle" aria-label="Move or more for ${esc(t.n)}" aria-haspopup="menu">${ic('grip-vertical')}</button>` : '<span class="grip" aria-hidden="true"></span>') + '</div>';
  }
  const group = (V, name, rows, o = {}) => (rows.length ? `<h2 class="tgh${o.neg ? ' neg' : ''}">${name}</h2>${rows.map((t) => row(V, t, o)).join('')}` : '');

  // ---------- quick add, the filter line, focus ----------
  function quick(V) {
    const d = UI.draft.P || '', p = d.trim() ? V.engine.parse(d) : null, f = fil();
    const chip = f ? `<div class="fline">Showing <button type="button" class="chip on" data-act="td.filter.clear|P" aria-label="Show all tasks again">${esc(f.list ? V.engine.listName(f.list) : f.tag ? '@' + f.tag : f.name)}${ic('x')}</button></div>` : '';
    return `${focusHTML(V)}<form class="qadd" data-form="td.add|P" autocomplete="off">${ic('plus')}<input name="q" data-in="td.add|P" value="${esc(d)}" placeholder="New task" aria-label="Add a task. Type a day, a time, #list, @tag or ! for high priority" maxlength="400">`
      + `${V.status.voice ? `<button type="button" class="ibtn" data-act="td.voice|P" aria-label="Say a task">${ic('mic')}</button>` : ''}${phone() ? `<button type="button" class="ibtn" data-act="td.new|P" aria-label="New task with all details">${ic('maximize-2')}</button>` : '<span class="kbd" aria-hidden="true">Enter</span>'}</form><div class="parse" id="pp-P"${p ? '' : ' hidden'}>${parseChips(V, p)}</div>${chip}`;
  }

  // ---------- the side column of Today, Upcoming: the ring and Up next ----------
  function ring(V, done, all) {
    const C = 2 * Math.PI * 37.5, f = all ? done / all : 0;
    return `<div class="ringline"><div class="tdring" role="img" aria-label="${done} of ${all} done today"><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="37.5"/><circle class="f" cx="42" cy="42" r="37.5" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - f)).toFixed(1)}"${done ? '' : ' hidden'}/></svg><b aria-hidden="true">${done}<small>of ${all}</small></b></div>`
      + `<div><b class="rt">Done today</b>${V.streak >= 2 ? `<span class="pill a">${ic('flame')}${V.streak} day streak</span>` : ''}</div></div>`;
  }
  const appName = (a) => APPS[a] || a;
  function upRow(V, x) {
    const l = label(x), when = x.min != null && x.app !== 'todo' && !x.now ? timeShort(('0' + Math.floor(x.min / 60)).slice(-2) + ':' + ('0' + (x.min % 60)).slice(-2)) : timesIn(l);
    const s = [appName(x.app), when].filter(Boolean).join(', ');
    return `<div class="urw" data-ukey="${esc(x.k)}"><span class="ci">${ic(ICONS[x.app] || 'circle')}</span><button type="button" class="tx" data-act="un.menu|ulater|${esc(x.k)}" aria-haspopup="menu"><b>${esc(x.title)}</b><span>${esc(s)}${x.leaveNote ? ', ' + esc(x.leaveNote) : ''}</span></button>`
      + (x.act ? btn(`data-act="un.do|${esc(x.k)}" aria-label="Done: ${esc(x.title)}"`, 'Done', 'lb-sec lb-sm') : btn(`data-act="un.open|${esc(x.k)}" aria-label="Open ${esc(x.title)}"`, 'Open', 'lb-sec lb-sm')) + '</div>';
  }
  function upNext(V) {
    const U = V.up, items = U.today.filter((x) => x.app !== 'todo'), tom = U.tomorrow.filter((x) => x.app !== 'todo'), p = U.partner;
    return `<div class="unx">${hh('Up next', `<button type="button" class="pill" data-act="un.menu|umore|P" aria-haspopup="menu" aria-label="From your apps. More Up next actions">From your apps</button>`)}`
      + (items.length ? items.slice(0, 8).map((x) => upRow(V, x)).join('') : '<p class="lead">Nothing left today</p>')
      + (U.stale && U.stale.length ? `<p class="lead" role="status">May be out of date: ${esc(U.stale.map(appName).join(', '))} did not answer</p>` : '')
      + (p && p.item ? `<p class="lead">${esc(p.person.name)} next: ${esc(p.item.title)}</p>` : '')
      + (tom.length ? `<button type="button" class="lb lb-ghost lb-sm lb-flush" data-act="un.sheet|utom">Tomorrow: ${esc(tom[0].title)}</button>` : '') + '</div>';
  }
  const todaySide = (V) => { const open = view(V, 'today').filter((t) => !t.done), done = view(V, 'today').filter((t) => t.done).length; return `<div class="stack">${ring(V, done, done + open.length)}${upNext(V)}</div>`; };

  // ---------- the open task ----------
  function inspector(V, t) {
    const chip = (attr, text, on, icon) => `<button type="button" class="chip${on ? ' on' : ''}" ${attr} aria-pressed="${!!on}">${icon ? ic(icon) : ''}${text}</button>`;
    const other = t.due != null && t.due !== 0 && t.due !== 1;
    const rem = t.remind == null ? (t.time && t.due != null ? 'Usual' : 'None') : t.remind === 0 ? 'At the time' : t.remind >= 1440 ? '1 day before' : t.remind >= 60 ? '1 hour before' : t.remind + ' min before';
    const whose = t.who === 'to' ? 'Given to ' + t.whoName : t.who === 'from' ? 'From ' + t.whoName : t.shared ? 'Ours' : 'Mine';
    const est = !t.est ? 'Not set' : t.est >= 60 ? t.est / 60 + (t.est === 60 ? ' hour' : ' hours') : t.est + ' min';
    const c = color(V, t.listId), dd = (k, v, html) => `<dt>${k}</dt><dd><button type="button" data-act="td.task|${esc(t.id)}" aria-label="${k}: ${esc(v)}. Change">${html || esc(v)}</button></dd>`;
    const b = V.blockedBy(t);
    return `<aside class="insp" aria-label="Task"><div class="top">${tick(V, t)}<div class="tx"><h2><button type="button" data-act="td.task|${esc(t.id)}" aria-label="${esc(t.n)}. All details">${esc(t.n)}</button></h2>${b && !t.done ? `<span>Waiting on ${esc(b.n)}</span>` : ''}</div><button type="button" class="ibtn" data-lap="close" aria-label="Close the task">${ic('x')}</button></div>`
      + `<div class="fgrp"><span class="fl">When</span><div class="chips">${chip(`data-act="td.move|${esc(t.id)}|0"`, 'Today', t.due === 0)}${chip(`data-act="td.move|${esc(t.id)}|1"`, 'Tomorrow', t.due === 1)}${other ? chip(`data-act="td.date|${esc(t.id)}"`, esc(day(t.raw.due)), true) : ''}${chip(`data-act="td.date|${esc(t.id)}"`, 'Pick a date', false, 'calendar-days')}</div></div>`
      + `<div class="fgrp"><span class="fl">Priority</span><div class="chips">${PRIORITIES.map(([v, l]) => chip(`data-act="td.lapdo|pri|${esc(t.id)}|${v}"`, l, t.pri === v)).join('')}</div></div>`
      + `<dl>${dd('List', t.list || 'None', t.list ? dot(c) + esc(t.list) : 'None')}${dd('Whose', whose)}${dd('Repeat', t.rep || 'Never')}${dd('Takes about', est)}${dd('Reminder', rem)}</dl>`
      + (t.subs.length ? `<div class="fl">Steps</div>${t.subs.map((s) => `<div class="srw${s.d ? ' done' : ''}${s.lv ? ' st-l' + s.lv : ''}"><button type="button" class="chk${s.d ? ' on' : ''}" data-act="td.lapdo|step|${esc(t.id)}|${esc(s.id)}" aria-pressed="${s.d}" aria-label="${s.d ? 'Untick ' : 'Tick '}${esc(s.n)}"><i>${ic('check')}</i></button><span>${esc(s.n)}</span></div>`).join('')}` : '')
      + `<div class="foot">${btn(`data-act="td.del|${esc(t.id)}"`, 'Delete', 'lb-dng', 'trash-2')}<span class="sp"></span>${t.done ? '' : btn(V.focus && V.focus.taskId === t.id ? 'data-act="td.focus.end"' : `data-act="td.lapdo|focus|${esc(t.id)}"`, V.focus && V.focus.taskId === t.id ? 'End focus' : 'Focus', 'lb-sec', 'target') + btn(`data-act="td.cant|${esc(t.id)}"`, 'Can’t do it…')}</div></aside>`;
  }
  const cols = (V, main, aside) => { const t = st.open && V.byId(st.open); if (st.open && !t) st.open = null; const a = t ? inspector(V, t) : aside; return `<div class="cols${a ? '' : ' one'}${t ? ' has-open' : ''}"><div class="main1">${main}</div>${a || ''}</div>`; };

  // ---------- the tabs ----------
  const empty = () => `<div class="empty"><div class="eic">${ic('circle-check-big')}</div><h2>Nothing left for today</h2><p>Add a task, or look ahead at what is coming.</p><div class="eacts">${btn('data-act="td.new|P"', 'New task', 'lb-pri', 'plus')}${btn('data-lap="tab|upcoming"', 'See upcoming')}</div></div>`;
  const PAGES = {
    settings: () => '<div data-sv-tab="todo"></div>',          // Settings › To-Do, drawn in the tab (features/settings/page.js mountTab)
    today(V) {
      const all = view(V, 'today'), open = all.filter((t) => !t.done), done = all.filter((t) => t.done);
      if (!open.length && done.length && !fil() && !st.open && !(UI.draft.P || '')) return empty();                // all done for today
      return cols(V, quick(V) + group(V, 'Overdue', open.filter((t) => t.due < 0), { neg: true, drag: true, noToday: true }) + group(V, 'Today', open.filter((t) => !(t.due < 0)), { drag: true }) + (done.length ? `<hr class="dsep" aria-label="Finished">${done.map((t) => row(V, t, {})).join('')}` : '')
        + (!all.length ? '<p class="lead pad">Nothing here</p>' : ''), todaySide(V));
    },
    upcoming(V) {
      const rows = view(V, 'upcoming'), groups = [];
      for (const t of rows) { const k = t.raw.due, sameMonth = k.slice(0, 7) === V.today.slice(0, 7), near = daysBetween(V.today, k) <= 10 || sameMonth;
        const name = near ? (t.due === 1 ? 'Tomorrow, ' : '') + day(k) : MONTHS[+k.slice(5, 7) - 1] + (k.slice(0, 4) !== V.today.slice(0, 4) && +k.slice(0, 4) > +V.today.slice(0, 4) + 1 ? ' ' + k.slice(0, 4) : '');
        const g = groups[groups.length - 1]; if (g && g.name === name) g.rows.push(t); else groups.push({ name, near, rows: [t] }); }
      return cols(V, quick(V) + (groups.map((g) => group(V, esc(g.name), g.rows, { date: !g.near })).join('') || '<p class="lead pad">Nothing planned</p>'), todaySide(V));
    },
    week(V) {
      const rows = view(V, 'week').filter((t) => !t.done), days = [0, 1, 2, 3, 4, 5, 6], on = (o) => rows.filter((t) => (o === 0 ? t.due <= 0 : t.due === o));
      const grid = `<div class="wkg">${days.map((o) => { const k = addDays(V.today, o), list = on(o); return `<section class="wkc${o === 0 ? ' today' : ''}" aria-label="${esc(day(k))}"><h2 class="wkh"><span>${WD3[weekday(k)]}</span><b>${+k.slice(8)}</b></h2>${list.map((t) => `<div class="wl wkt" data-tid="${esc(t.id)}">${tick(V, t)}<button type="button" class="tx" data-lap="open|${esc(t.id)}" aria-expanded="${st.open === t.id}"><b>${esc(t.n)}</b></button>${t.pri >= 3 ? `<span class="flag" role="img" aria-label="High priority">${ic('flag')}</span>` : ''}</div>`).join('')}${list.length ? '' : '<span class="wkfree">Free</span>'}<button type="button" class="wkadd" data-act="td.lapdo|new|${o}" aria-label="Add a task on ${esc(day(k))}">${ic('plus')}</button></section>`; }).join('')}</div>`;
      const t = st.open && V.byId(st.open);
      return `<div class="wktop"><span>${rows.length} task${rows.length === 1 ? '' : 's'} this week</span>${btn('data-act="td.lapdo|spread"', 'Spread over the week', 'lb-sec lb-sm', 'shuffle')}</div>` + (t ? `<div class="cols"><div class="main1">${grid}</div>${inspector(V, t)}</div>` : grid);
    },
    // Month (gap 6): the grid, the picked day's tasks, and the tasks with no date to drag onto a day
    month(V) {
      const m = st.month || monthOf(V.today), sel = st.mday || (monthOf(V.today) === m ? V.today : m + '-01'), rows = kept(V, V.rows.filter((t) => { const e = eng(); return !e || (e.list ? t.listId === e.list : t.tags.includes(e.tag)); }));
      const { days, none } = byDay(rows), list = days.get(sel) || [];
      const dayList = `<section class="mday">${hh(esc(longDay(sel)) + (list.length ? ' <span class="m">' + list.length + (list.length === 1 ? ' task' : ' tasks') + '</span>' : ''), btn(`data-lap="new|${daysBetween(V.today, sel)}" aria-label="New task on ${esc(longDay(sel))}"`, 'New', 'lb-ghost lb-sm lb-flush', 'plus'))}${list.map((t) => row(V, t, { noToday: true })).join('') || '<p class="lead">Nothing on this day</p>'}</section>`;
      const undated = none.length ? `<section class="mnone">${hh('No date')}${none.slice(0, 30).map((t) => row(V, t, { someday: true }).replace('<div class="wl trw', `<div data-mdrag="${esc(t.id)}" class="wl trw`)).join('')}</section>` : '';
      return cols(V, monthGrid({ esc, ic, today: V.today, sel, m, rows }), `<div class="stack mside">${dayList}${undated}</div>`);
    },
    someday(V) {
      const rows = view(V, 'pending').filter((t) => t.due == null), today = Date.parse(V.today + 'T00:00:00Z'), made = (c) => (c && c.toMillis ? c.toMillis() : typeof c === 'number' ? c : Date.parse(c)), old = rows.filter((t) => today - made(t.raw.createdAt) > 30 * 864e5);
      const pick = (old.length ? old : rows)[0];
      const card = pick ? `<div class="card"><h2 class="hh">Give one a day</h2><p class="lead">${old.length ? `${old.length} task${old.length === 1 ? ' has' : 's have'} waited more than a month.` : `${rows.length} task${rows.length === 1 ? ' has' : 's have'} no day yet.`} Pick a day for one, or let it go.</p>${btn(`data-act="td.date|${esc(pick.id)}" aria-label="Pick a day for ${esc(pick.n)}"`, 'Pick a day…')}</div>` : '';
      return cols(V, quick(V) + (rows.map((t) => row(V, t, { someday: true, drag: true })).join('') || '<p class="lead pad">Nothing waiting for a day</p>'), card);
    },
    all(V) {
      const open = view(V, 'pending').filter((t) => !t.done), lists = V.engine.lists(), sections = [...lists.map((l) => ({ id: l.id, name: l.name, shared: !!l.circleId })), { id: null, name: 'No list' }];
      const main = sections.map((l) => { const rows = open.filter((t) => (l.id ? t.listId === l.id : !lists.some((x) => x.id === t.listId))); if (!rows.length) return '';
        const key = l.id || 'none', showAll = st.more.has(key) || rows.length <= 3 || !!fil(), shown = showAll ? rows : rows.slice(0, 2);
        return `<h2 class="tgh">${l.id ? dot(color(V, l.id)) : ''}${esc(l.name)}<span class="m">${rows.length} open${l.shared && V.partner ? ', shared with ' + esc(V.partnerName) : ''}</span></h2>${shown.map((t) => row(V, t, { noList: true, date: true, drag: true })).join('')}${showAll ? '' : btn(`data-lap="show|${esc(key)}" aria-label="Show ${rows.length - 2} more in ${esc(l.name)}"`, `Show ${rows.length - 2} more`, 'lb-ghost lb-sm tmore')}`; }).join('');
      const counts = Object.fromEntries(V.engine.listCounts().map((x) => [x.id, x.open])), f = fil() || {};
      const side = (attr, lead, name, small, n) => `<button type="button" class="srow" ${attr}>${lead}<span class="tx"><b>${name}</b>${small ? `<span>${small}</span>` : ''}</span><span class="amt">${n == null ? '' : n}</span></button>`;
      const smart = [...V.engine.smartLists().filter((x) => x.n), ...(V.engine.settings().filters || []).map((x) => ({ ...x, n: V.engine.runFilter(V.engine.filterOf({ saved: x.id })).length }))];
      const tags = V.tags.map((g) => ({ g, n: open.filter((t) => t.tags.includes(g)).length })).filter((x) => x.n);
      const areas = V.engine.areas(), areaRows = areas.length ? `<div>${hh('Areas')}${areas.map((a) => side(`data-act="td.filter|P|${f.area === a.name ? '' : 'area:' + esc(a.name)}" aria-pressed="${f.area === a.name}"`, `<span class="ci">${ic('layers')}</span>`, esc(a.name), a.lists.length + (a.lists.length === 1 ? ' list' : ' lists'), a.open)).join('')}</div>` : '';
      const aside = `<div class="stack">${areaRows}<div>${hh('Lists', btn('data-act="td.sheet|filters" aria-label="New list"', 'New list', 'lb-ghost lb-sm lb-flush', 'plus'))}${lists.map((l) => side(`data-act="td.filter|P|${f.list === l.id ? '' : 'list:' + esc(l.id)}" aria-pressed="${f.list === l.id}"`, dot(color(V, l.id)), esc(l.name), l.circleId && V.partner ? 'Shared with ' + esc(V.partnerName) : '', counts[l.id] || 0)).join('') || '<p class="lead">No lists yet</p>'}</div>`
        + `<div>${hh('Smart lists')}${smart.map((s) => side(`data-act="td.filter|P|${f.saved === s.id ? '' : 'saved:' + esc(s.id)}" aria-pressed="${f.saved === s.id}"`, `<span class="ci">${ic('list-filter')}</span>`, esc(s.name), '', s.n)).join('')}${tags.map((x) => side(`data-act="td.filter|P|${f.tag === x.g ? '' : 'tag:' + esc(x.g)}" aria-pressed="${f.tag === x.g}"`, `<span class="ci">${ic('list-filter')}</span>`, 'Tagged @' + esc(x.g), '', x.n)).join('')}</div></div>`;
      const chip = fil() ? `<div class="fline">Showing <button type="button" class="chip on" data-act="td.filter.clear|P" aria-label="Show all tasks again">${esc(fil().list ? V.engine.listName(fil().list) : fil().tag ? '@' + fil().tag : fil().name)}${ic('x')}</button></div>` : '';
      return cols(V, chip + (main || '<p class="lead pad">Nothing open</p>'), aside);
    },
    done(V) {
      const rows = view(V, 'done').filter((t) => t.done), groups = [], doneDay = (t) => t.raw.completedOn || t.raw.due || V.today;
      for (const t of rows.slice().sort((a, b) => (doneDay(b) < doneDay(a) ? -1 : doneDay(b) > doneDay(a) ? 1 : 0))) { const k = doneDay(t), o = daysBetween(k, V.today), name = o === 0 ? 'Today' : o === 1 ? 'Yesterday' : day(k);
        const g = groups[groups.length - 1]; if (g && g.name === name) g.rows.push(t); else groups.push({ name, rows: [t] }); }
      const start = weekStartOf(V.today), week = rows.filter((t) => doneDay(t) >= start).length, older = V.engine.full && !V.engine.full();
      const main = (groups.map((g) => group(V, esc(g.name), g.rows)).join('') || '<p class="lead pad">Nothing done yet</p>') + (older ? btn('data-lap="older"', 'Show older', 'lb-ghost lb-sm tmore') : '');
      return cols(V, main, `<div><div class="kv"><div><b>${week}</b><span>Done this week</span></div><div><b>${V.streak} day${V.streak === 1 ? '' : 's'}</b><span>Streak</span></div></div></div>`);
    },
    board(V) {
      const Q = [['do', 'Do now', 'Urgent and important'], ['plan', 'Plan it', 'Important, not urgent'], ['quick', 'Hand over', 'Urgent, less important'], ['later', 'Let go', 'Neither']];
      const by = Object.fromEntries(V.engine.eisenhower().map((q) => [q.id, kept(V, R(V, q.tasks)).filter((t) => { const e = eng(); return !e || (e.list ? t.listId === e.list : e.lists ? e.lists.includes(t.listId) : t.tags.includes(e.tag)); })]));
      const grid = `<div class="board">${Q.map(([id, h, s], i) => `<section class="bq${i === 0 ? ' hot' : ''}" aria-label="${h}"><div class="bqh"><h2>${h}</h2><span>${s}</span></div>${by[id].map((t) => `<div class="wl bqt" data-tid="${esc(t.id)}">${tick(V, t)}<button type="button" class="tx" data-lap="open|${esc(t.id)}" aria-expanded="${st.open === t.id}"><b>${esc(t.n)}</b></button>${who(V, t)}</div>`).join('') || '<p class="lead">Empty</p>'}</section>`).join('')}</div>`;
      const t = st.open && V.byId(st.open);
      return t ? `<div class="cols"><div class="main1">${grid}</div>${inspector(V, t)}</div>` : grid;
    },
  };

  function page(V) {
    const n = view(V, 'today').filter((t) => !t.done).length, f = fil(), body = PAGES[st.tab](V);
    // one "New task" on the phone: where the tab has the add row (or the all-done offer), that is it, and its own button opens all the details
    const one = phone() && !(st.open && V.byId(st.open)) && /data-(form|act)="td\.(add|new)\|P"/.test(body);          // an open task hides the list (and its add row)
    return `<header class="hd"><h1>To-Do</h1><div class="tools"><button type="button" class="ibtn" data-act="td.sheet|search" aria-label="Search tasks">${ic('search')}</button>${btn('data-act="td.menu|filter|P" aria-haspopup="menu"', esc(!f ? 'Every list' : f.list ? V.engine.listName(f.list) : f.tag ? '@' + f.tag : f.name), 'lb-sec', 'list-filter')}${one ? '' : btn('data-act="td.new|P"', 'New task', 'lb-pri', 'plus')}<button type="button" class="ibtn" data-act="td.menu|lapmore|${st.tab}" aria-label="More To-Do actions" aria-haspopup="menu">${ic('ellipsis')}</button></div></header>`
      + `<nav class="tdtabs" aria-label="To-Do views">${TABS.map(([k, l]) => `${k === 'board' || k === 'settings' ? '<i class="dv" aria-hidden="true"></i>' : ''}<button type="button" data-lap="tab|${k}"${st.tab === k ? ' aria-current="page"' : ''}>${l}${k === 'today' && n ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</nav>`
      + `<div class="body1">${body}</div>`;
  }

  const keyOf = (x) => { if (!x || !el || !el.contains(x)) return null; for (const a of ['lap', 'act', 'in']) if (x.dataset[a]) return `[data-${a}="${CSS.escape(x.dataset[a])}"]`; return x.classList.contains('dhandle') ? `[data-tid="${CSS.escape(x.closest('[data-tid]').dataset.tid)}"] .dhandle` : null; };
  async function draw(v) {
    if (!el) return; const mine = ++seq, V = v || await ctx.build(); if (mine !== seq || !el) return;
    ctx.setV(V);
    if (st.tab === 'settings' && el.dataset.tab === 'settings' && el.querySelector('[data-sv-on]')) return;          // the settings tab draws itself
    // The first draw of a page stays under 50 ms: nothing here forces layout (no scroll read or write, the sidebar is measured while the page is still clean),
    // building the page and drawing it are two tasks, and the side column follows a frame later.
    const first = !el.firstChild; if (first) place();
    const active = document.activeElement, key = keyOf(active), inText = key && active.matches('input'), value = inText ? active.value : null, caret = inText ? active.selectionStart : null, had = el.dataset.tab === st.tab, y = had ? el.scrollTop : 0;
    const list = had && key ? [...el.querySelectorAll('.chk')].indexOf(active) : -1;
    const html = page(V); if (first) { await yieldToMain(); if (mine !== seq || !el) return; }
    el.innerHTML = html; el.dataset.tab = st.tab; if (!first) el.scrollTop = y;
    watchEdges(el.querySelector('.tdtabs'), '[aria-current]', 'todo-tabs');          // the phone row scrolls: where it was, the open tab in view, a fade at the end with more
    if (first) { const rest = el.querySelector('.cols>:not(.main1)'); if (rest) { const to = rest.parentNode; rest.remove(); await yieldFrame(); if (mine !== seq || !el) return; to.append(rest); } return; }
    if (key) { const n = el.querySelector(key) || (list >= 0 ? el.querySelectorAll('.chk')[Math.min(list, el.querySelectorAll('.chk').length - 1)] : null);
      if (n) { if (inText && value && n.value === '' && UI.draft.P) n.value = value; n.focus({ preventScroll: true }); if (caret != null && n.setSelectionRange) try { n.setSelectionRange(caret, caret); } catch { /* no caret */ } } }
    if (!first) place();
  }
  // beside the Hub sidebar or its rail, whatever width that has now
  function place() {
    if (!el) return; const nav = document.querySelector('#app-root .hn-side');
    if (nav !== side) { side = nav; if (ro) ro.disconnect(); if (nav && typeof ResizeObserver === 'function') { ro = new ResizeObserver(() => place()); ro.observe(nav); } }
    const r = nav && nav.getBoundingClientRect(), left = r && r.width ? Math.round(r.right) : 0;
    document.body.style.setProperty('--td-side', left + 'px');
    // the phone page stops above the tab bar, so the app's nav stays in reach
    const ph = phone(), bar = ph && document.querySelector('#app-root [data-tabbar]'), br = bar && bar.getBoundingClientRect(), bottom = br && br.height ? Math.max(0, Math.round(window.innerHeight - br.top)) : 0;
    el.classList.toggle('td-ph', ph); document.body.style.setProperty('--td-bottom', bottom + 'px');
    const sheetOpen = !!document.documentElement.dataset.sheet; if (el.inert !== sheetOpen) el.inert = sheetOpen;
  }
  const go = (tab) => { const h = tabHash(tab); if (location.hash !== h) location.hash = h; else { st.tab = tab; st.open = null; draw(); } };
  async function click(e) {
    const t = e.target.closest('[data-lap],[data-act^="td.lapdo|"]'); if (!t) return; const [k, a, b] = t.dataset.lap ? t.dataset.lap.split('|') : t.dataset.act.split('|').slice(1);
    if (k === 'tab') return go(a);
    if (k === 'month') { const m = st.month || monthOf(ctx.V().today); if (a === 'today') { st.month = null; st.mday = null; } else { st.month = stepMonth(m, a === 'next' ? 1 : -1); st.mday = null; } return draw(); }
    if (k === 'mday') { st.mday = a; st.open = null; await draw(); const d = el.querySelector(`.mcell[data-mday="${a}"] .mnum`); if (d) d.focus({ preventScroll: true }); if (phone()) { const l = el.querySelector('.mday'); if (l) l.scrollIntoView({ block: 'nearest' }); } return; }
    if (k === 'open' && Date.now() - mdragAt < 300) return;             // the click after a drag is not a tap
    if (k === 'open') { st.open = st.open === a ? null : a; return draw(); }
    if (k === 'close') { const was = st.open; st.open = null; await draw(); const r = el.querySelector(`[data-lap="open|${CSS.escape(was || '')}"]`); if (r) r.focus({ preventScroll: true }); return; }
    if (k === 'pri') return ctx.run(engine.update(a, { priority: +b }), { silent: true, quiet: true });
    if (k === 'step') return ctx.run(engine.tickStep(a, b), { silent: true });
    if (k === 'focus') { const r = await engine.focusStart(a); await ctx.refresh(); if (r) ctx.say(r.msg, null); return; }
    if (k === 'show') { st.more.add(a); return draw(); }
    if (k === 'older') { await engine.loadOlder(); return ctx.refresh(); }
    if (k === 'spread') { if (!ctx.V().rows.some((x) => !x.done && x.due < 0)) return ctx.say('Nothing overdue to spread', null); return ctx.run(engine.acceptDigest('spread')); }
    if (k === 'new') { const d = blank(ctx.V()); d.due = +a; return ctx.show('task', { id: 'new', draft: d, size: 'P' }); }
  }
  // Escape closes the open task (menus and sheets take Escape first); Ctrl or Cmd with a comma opens the settings
  function keys(e) {
    if (!el) return; const busy = document.documentElement.dataset.sheet || document.querySelector('#todo-menu-root .menu,.t-page');
    if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); e.stopPropagation(); go('settings'); return; }          // Ctrl+, : To-Do settings (Settings v2), not a second settings screen
    if (e.key === 'Escape' && st.open && !busy) { e.preventDefault(); click({ target: el.querySelector('[data-lap="close"]') }); }
  }
  async function mount() {
    await styles(); if (el) return;
    el = document.createElement('section'); el.className = 'td-lap lp'; el.dataset.app = 'todo';        // .lp: a part the view-only guard (features/view-only.js) knows el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'To-Do');
    el.addEventListener('click', (e) => { click(e).catch((x) => console.error(x)); });
    el.addEventListener('pointerdown', (e) => { const src = e.target.closest && e.target.closest('[data-mdrag]'); if (!src || e.target.closest('.chk,.grip')) return;
      startMonthDrag(e, src, { dragged: () => { mdragAt = Date.now(); }, move: (id, key) => ctx.run(engine.move(id, key)) }); });
    document.addEventListener('keydown', keys);
    const root = document.getElementById('app-root');          // on a phone the page comes before the shell's tab bar in reading and Tab order
    if (phone() && root) document.body.insertBefore(el, root); else document.body.append(el); document.body.classList.add('td-lap-on');
    mo = new MutationObserver(place); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sheet', 'data-side'] }); mo.observe(document.getElementById('app-root') || document.body, { childList: true });
    ctx.lapDraw = (v) => draw(v).catch((x) => console.error(x));
  }
  return {
    async open(params) {                                  // params null: a routed page (#todo-search) is opening over this one
      if (params) { const tab = TABS.some(([k]) => k === params.tab) ? params.tab : 'today'; if (tab !== st.tab) st.open = null; st.tab = tab; }
      await ctx.loadUi(); await mount(); await draw();
    },
    close() {
      if (!el) return; el.remove(); el = null; seq++; side = null; if (ro) ro.disconnect(); if (mo) mo.disconnect(); document.removeEventListener('keydown', keys);
      document.body.classList.remove('td-lap-on'); document.body.style.removeProperty('--td-side'); ctx.lapDraw = null; st.open = null;
    },
  };
}
