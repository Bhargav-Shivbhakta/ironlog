// The Water laptop page (design/laptop-pages-b.html): Day, Plan, Insights, Settings and a past day, beside the Hub sidebar. Loaded only when the app's own page is
// opened on a wide screen; the phone keeps the widget. Every control is one of widget.js's wt.* actions, so both layouts change the same records the same way.
import { ic, esc, btn, ibtn } from './html.js';
import { tk } from './controls.js';
import { big, dlabel, dshort, paceText, on, amt } from './views-core.js';
import { needs } from './views-l.js';
import { notes } from './notes-lines.js';
import { chart30, window30 } from './views-wide.js';
import { settings, rowActs } from './sheets.js';
import { cardHtml } from './insights.js';
import { fmt, toUnit, minutes } from '../../engines/water/index.js';
import { timeText } from '../../core/ui/time-text.js';

export const TABS = [['day', 'Day'], ['plan', 'Plan'], ['insights', 'Insights'], ['settings', 'Settings']];
const head = (tab, right) => `<header class="lp-head"><h1>Water</h1><nav class="lp-tabs" aria-label="Water pages">${TABS.map(([k, t]) => `<a href="#water-${k}" data-act="wt.tab|${k}"${tab === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><div class="lp-right">${right || ''}</div></header>`;
const cols = (main, aside) => `<div class="lp-cols"><div class="lp-main">${main}</div><aside class="lp-aside">${aside}</aside></div>`;
const card = (title, inner, link = '') => `<section class="lp-card"><h2>${title}${link}</h2>${inner}</section>`;
const link = (act, label) => `<button type="button" class="btn btn--plain btn--s" data-act="${act}">${esc(label)}</button>`;
const figure = (v, ml, goal) => `<p class="lp-hero"><b>${big(v, ml)}</b> <span>of ${big(v, goal)}</span></p>`;

function timeline(v, plan, total, goal, now) {
  const a = v.startMin, b = Math.max(a + 60, minutes(v.w.end)), x = (m) => Math.max(0, Math.min(100, (m - a) / (b - a) * 100)).toFixed(1);
  return `<div class="lp-line" role="img" aria-label="${esc(`${big(v, total)} of ${big(v, goal)}; ${plan.filter((p) => p.s === 'done').length} of ${plan.length} planned drinks done`)}"><i class="lp-track"></i><i class="lp-fill" style="width:${now == null ? Math.min(100, total / goal * 100).toFixed(1) : x(now)}%"></i>` +
    plan.map((p) => `<i class="lp-pin ${p.s}${p.skipped ? ' skipped' : ''}" style="left:${x(p.time)}%" title="${timeText(p.time)}, ${esc(amt(v, p.ml))}"></i>`).join('') + (now == null ? '' : `<i class="lp-now" style="left:${x(now)}%"></i>`) +
    `</div><div class="lp-ends"><span>${timeText(a)} start</span><span>${now == null ? '' : 'Now ' + timeText(now)}</span><span>${timeText(b)} finish</span></div>`;
}
const sipRows = (v, sips, date) => (sips.length ? `<ul class="lp-list">${sips.slice().sort((a, b) => a.at - b.at).map((s) => { const what = (s.name ? s.name + ' ' : '') + amt(v, s.vol || s.ml); return `<li><span class="lp-time">${s.at == null ? '' : timeText(s.at)}</span><span class="lp-tx"><b>${esc(what)}</b></span>${ibtn(`wt.lsip|${esc(s.id)}~${date || ''}`, 'trash-2', `Remove ${what}${s.at == null ? '' : ' at ' + timeText(s.at)}`)}</li>`; }).join('')}</ul>` : '<p class="lp-note">No drinks logged</p>');
const quick = (v, add) => `<div class="lp-quick">${[[v.w.ncup, v.w.cup], [v.w.nbottle, v.w.bottle], [v.w.nthird, v.w.third]].filter((b) => b[1] > 0).map(([n, ml]) => `<button type="button" data-act="${add}|${ml}|${esc(n)}" aria-label="Add ${esc(n)}, ${esc(amt(v, ml))}">${ic('droplet')}<b>${esc(n)}</b><span>${esc(amt(v, ml))}</span></button>`).join('')}</div>`;

function day(v) {
  const n = v.next, empty = !v.total && !v.plan.length && !v.sips.length;
  if (empty) return `<div class="lp-empty">${ic('droplet')}<h2>No drinks yet today</h2><p>Your goal is ${big(v, v.goal)} between ${timeText(v.startMin)} and ${esc(v.w.end)}.</p><div class="lp-row">${btn('wt.auto', 'Plan my day', 'btn--secondary', 'wand-sparkles')}${btn(`wt.add|${v.w.cup}|${esc(v.w.ncup)}`, `${v.w.ncup}, ${amt(v, v.w.cup)}`, 'btn--primary', 'plus')}</div><div class="lp-row">${btn('wt.tab|settings', 'Daily goal', 'btn--plain', 'target')}${btn('wt.friends', 'Friends', 'btn--plain', 'users')}</div></div>`;
  const missed = v.plan.filter((p) => p.s === 'missed'), hh = v.household;
  const due = n && (n.s === 'due' || n.s === 'missed') ? `<div class="lp-banner">${ic('bell')}<div><b>${timeText(n.time)}, ${esc(amt(v, n.ml))} is ${n.s === 'due' ? 'due' : 'missed'}</b></div>${btn('wt.plan|' + esc(n.id), 'Drank it', 'btn--primary btn--s', 'check')}${btn('wt.later', 'Snooze ' + v.w.snooze + ' min', 'btn--secondary btn--s')}${btn('wt.skip|' + esc(n.id), 'Skip', 'btn--secondary btn--s')}</div>` : '';
  return cols(`<div class="lp-top">${figure(v, v.total, v.goal)}${on(v, 'showStreak') ? `<p class="lp-streak">${ic('flame')}<b>${v.streak}-day streak</b></p>` : ''}</div><p class="lp-note">${esc(paceText(v))}${n && n.s === 'up' ? ` · Next: ${esc(amt(v, n.ml))} at ${timeText(n.time)}` : ''}</p>` +
    // A16 (2026-12-23): the missed-drinks banner stays away when the notes' needs row above already says it
    notes(v) + timeline(v, v.plan, v.total, v.goal, v.nowMin) + due + (missed.length > 1 && v.nowMin >= 1200 && !(v.nudge && /missed/i.test(v.nudge.text || '')) ? `<div class="lp-banner">${ic('clock')}<div><b>${missed.length} planned drinks missed</b></div>${btn('wt.missed', 'Review', 'btn--secondary btn--s')}</div>` : '') +
    quick(v, 'wt.add') + `<h2 class="lp-h">Drinks today${v.sips.length ? btn('wt.undo', 'Undo last drink', 'btn--plain btn--s', 'undo-2') : ''}</h2>` + sipRows(v, v.sips),
  (on(v, 'showChart') ? card('This week', week(v)) : '') + (needs(v) ? card('Suggestion', needs(v)) : '') +
    (hh && hh.count > 1 ? card('Household', `<ul class="lp-list">${hh.others.map((o) => `<li><span class="lp-tx"><b>${esc(o.name)}</b></span><span>${big(v, o.ml)}</span></li>`).join('')}<li><span class="lp-tx"><b>Together</b></span><span>${big(v, hh.together)}</span></li></ul>`) : '') +
    `<div class="lp-row">${btn('wt.friends', 'Friends', 'btn--secondary', 'users')}${btn('wt.bell', v.w.rem ? 'Reminders on' : 'Reminders off', 'btn--secondary', v.w.rem ? 'bell' : 'bell-off')}</div>`);
}
function week(v) {
  const rows = v.days.slice(-7), max = Math.max(v.goal, ...rows.map((r) => r.ml)) * 1.15 || 1;
  return `<div class="lp-bars" role="img" aria-label="This week: ${esc(rows.map((r) => dshort(r.date) + ' ' + big(v, r.ml)).join(', '))}"><i class="lp-goal" style="bottom:${(v.goal / max * 100).toFixed(1)}%"></i>${rows.map((r, i) => `<span><i class="${i === 6 ? 'now' : ''}" style="height:${(r.ml / max * 100).toFixed(1)}%"></i></span>`).join('')}</div><div class="lp-axis">${rows.map((r, i) => `<span>${i === 6 ? 'Today' : 'SMTWTFS'[new Date(r.date + 'T12:00:00Z').getUTCDay()]}</span>`).join('')}</div>`;
}
// each row's menu (the drawing): Move later (the next drink only, as on the row), Skip and Remove
function more(v, p, nx) {
  const id = esc(p.id), at = timeText(p.time);
  return `<details class="lp-more" name="lpm"><summary aria-label="More for ${at}">${ic('ellipsis')}</summary><div>` +
    (nx && p.s !== 'done' ? btn('wt.later', 'Move ' + v.w.snooze + ' min later', 'btn--plain btn--s', 'clock') : '') +
    (p.s !== 'done' ? btn('wt.skip|' + id, p.skipped ? 'Un-skip' : 'Skip', 'btn--plain btn--s', 'x') : '') + btn('wt.rm|' + id, 'Remove', 'btn--plain btn--s', 'trash-2') + '</div></details>';
}
function plan(v, D) {
  const rows = v.plan.map((p) => `<li class="${p.s === 'due' ? 'on' : ''}">${tk('wt.ptick|' + esc(p.id), p.s === 'done', (p.s === 'done' ? 'Not drunk: ' : 'Drank: ') + timeText(p.time))}<span class="lp-time"><b>${timeText(p.time)}</b></span><span class="lp-tx"><b>${esc(amt(v, p.ml))}</b><span>${p.s === 'done' ? (p.at == null ? 'Drank' : 'Drank at ' + timeText(p.at)) : p.skipped ? 'Skipped' : p.s === 'missed' ? 'Missed' : p.s === 'due' ? 'Due now' : p.remind !== false && v.w.rem ? 'Reminder on' : 'Reminder off'}</span></span>${rowActs(v, p, !!v.next && p.id === v.next.id, false)}${more(v, p, !!v.next && p.id === v.next.id)}</li>`).join('');
  const inp = (bind, val, label, extra = '') => `<input class="input" type="text" autocomplete="off" data-bind="${bind}" value="${esc(val)}" aria-label="${label}"${extra}>`;
  return cols(`<p class="lp-note">${v.plan.length} drinks, ${big(v, v.goal)} between ${timeText(v.startMin)} and ${esc(v.w.end)}. ${v.plan.filter((p) => p.s === 'done').length} drunk.</p><ul class="lp-list">${rows || '<li><span class="lp-tx"><b>No drinks planned yet</b></span></li>'}</ul>` +
    `<div class="lp-card lp-add"><b>Plan a drink</b>${inp('plan.t', D.plan.t, 'Time, 24-hour', ' placeholder="14:00"')}${inp('plan.ml', D.plan.ml, 'Amount in ' + v.w.unit, ' inputmode="decimal" placeholder="' + v.w.unit + '"')}${[250, 300, 500].map((x) => `<button type="button" class="chip" data-act="wt.pml|${toUnit(v.w, x)}">${esc(fmt(v.w, x))}</button>`).join('')}${btn('wt.addplan', 'Add to plan', 'btn--primary btn--s')}</div>`,
  // Settings v2: reminders and the rules are rows of Settings › Water (one home each); this card says how they are set, with the way there
  `<section class="lp-card"><p class="lp-kv"><span>Reminders</span><b>${v.w.rem ? 'On' : 'Off'}</b></p><p class="lp-kv"><span>Repeat this plan every day</span><b>${v.w.repeat ? 'Yes' : 'No'}</b></p><p class="lp-kv"><span>Snooze</span><b>${v.w.snooze} min</b></p><p class="lp-kv"><span>Auto-plan every</span><b>${v.w.every} hours</b></p>` +
    [['follow', 'Follow my day'], ['replan', 'Re-plan when behind'], ['goal', 'Higher goal on a hot day or after a workout']].map(([k, t]) => `<p class="lp-kv"><span>${t}</span><b>${({ do: 'Do it', ask: 'Ask me', off: 'Off' })[v.modes[k]] || ''}</b></p>`).join('') +
    `<a class="btn btn--s btn--neutral" href="#settings?p=${encodeURIComponent('app:water')}&row=rem">${ic('settings', 'icon--s')}Change in Water settings</a></section>`);
}
// drinks by hour, one row a day, the last 7 days
function heat(v, hours) {
  if (!hours || !hours.some((d) => d.ml.some(Boolean))) return '<p class="lp-note">No timed drinks yet</p>';
  const max = Math.max(1, ...hours.flatMap((d) => d.ml));
  return `<div class="lp-heat" role="img" aria-label="${esc('Drinks by hour. ' + hours.map((d) => dshort(d.date) + ' ' + big(v, d.ml.reduce((a, b) => a + b, 0))).join(', '))}">${hours.map((d) => `<span>${'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[new Date(d.date + 'T12:00:00Z').getUTCDay()]}</span>${d.ml.map((ml) => `<i style="opacity:${(0.08 + ml / max * 0.92).toFixed(2)}"></i>`).join('')}`).join('')}<span></span>${hours[0].ml.map((_, i) => `<small>${i % 3 === 0 ? String(6 + i).padStart(2, '0') : ''}</small>`).join('')}</div>`;
}
function insights(v, D) {
  const rows = v.days, sum = rows.reduce((a, r) => a + r.ml, 0), best = rows.reduce((a, r) => (r.ml > a.ml ? r : a), rows[0]), ins = D.ins || {}, W = window30(v);
  return cols(`<div class="lp-stats"><p class="lp-hero"><b>${big(v, sum / rows.length)}</b> <span>a day</span></p><p><b>${rows.filter((r) => r.pct >= 100).length} of ${rows.length}</b><span>Days at goal</span></p><p><b>${big(v, best.ml)}</b><span>Best day, ${dshort(best.date)}</span></p></div>` +
    (on(v, 'showChart') ? `<div class="lp-chart">${chart30(v, false, true)}</div>` : '') + (on(v, 'showPattern') ? `<h2 class="lp-h">When you drink <small>Last 7 days</small></h2>${heat(v, D.hours)}` : ''),
  card('Advice', (ins.cards || []).map((c) => cardHtml(c, ins.open && ins.open.has(c.id))).join('') || '<p class="lp-note">Nothing to say yet.</p>') +
    `<div class="lp-row">${btn('wt.import', 'Import from Health', 'btn--secondary', 'activity')}${btn('wt.weather', 'Check weather', 'btn--secondary', 'sun')}${btn('wt.month', 'Month', 'btn--secondary', 'calendar-check')}${btn('wt.goalsug', 'Suggest a goal', 'btn--secondary', 'target')}${btn('wt.year', 'This year', 'btn--secondary', 'calendar-days')}${W.sel < W.n - 1 ? '' : btn('wt.day|' + W.all[W.sel].date, 'Open today', 'btn--secondary')}</div>`);
}
function detail(v, D) {
  const d = D.day; if (!d) return '';
  const inp = (bind, val, label) => `<input class="input" type="text" autocomplete="off" data-bind="${bind}" value="${esc(val)}" aria-label="${label}">`;
  return `<header class="lp-head">${btn('wt.tab|insights', 'Insights', 'btn--plain', 'chevron-left')}<div class="lp-right">${ibtn('wt.dayto|-1', 'chevron-left', 'Previous day', '', null, d.date <= d.first ? ' disabled' : '')}<b>${dlabel(d.date)}</b>${ibtn('wt.dayto|1', 'chevron-right', 'Next day')}${btn('wt.daytoday', 'Today', 'btn--secondary btn--s')}</div></header>` +
    cols(`<h1 class="lp-date">${dlabel(d.date)}</h1>${figure(v, d.total, d.goal)}${timeline(v, d.plan, d.total, d.goal, null)}<h2 class="lp-h">Drinks${d.sips.length ? btn('wt.dundo', 'Undo last drink', 'btn--plain btn--s', 'undo-2') : ''}</h2>${sipRows(v, d.sips, d.date)}`,
      card('Log a drink on this day', `<div class="lp-row">${inp('lp.t', D.lt || '12:00', 'Time, 24-hour')}${inp('lp.ml', D.lm || String(toUnit(v.w, v.w.cup)), 'Amount in ' + v.w.unit)}</div><div class="lp-row">${[[v.w.ncup, v.w.cup], [v.w.nbottle, v.w.bottle], [v.w.nthird, v.w.third]].filter((b) => b[1] > 0).map(([n, ml]) => btn(`wt.dadd|${ml}|${esc(n)}`, n, 'btn--secondary btn--s')).join('')}</div>${btn('wt.llog', 'Log drink', 'btn--primary')}`) +
      card('That day’s plan', `<ul class="lp-list">${d.plan.map((p) => `<li>${tk((p.s === 'done' ? 'wt.duntick|' : 'wt.ptick|') + esc(p.id), p.s === 'done', timeText(p.time))}<span class="lp-tx"><b>${timeText(p.time)}, ${esc(amt(v, p.ml))}</b><span>${p.s === 'done' ? (p.at == null ? 'Drank' : 'Drank at ' + timeText(p.at)) : p.skipped ? 'Skipped' : 'Not drunk'}</span></span>${p.s === 'done' ? '' : link('wt.dskip|' + esc(p.id), p.skipped ? 'Un-skip' : 'Skip')}</li>`).join('') || '<li><span class="lp-tx"><b>Nothing planned that day</b></span></li>'}</ul>`));
}
export function lapPage(v, D, tab) {
  if (tab === 'detail') return `<div class="lp" data-app="water">${detail(v, D)}</div>`;
  const date = `<b>Today, ${dlabel(v.days[v.days.length - 1].date)}</b>`;
  const prev = v.days.length > 1 ? ibtn('wt.day|' + v.days[v.days.length - 2].date, 'chevron-left', 'Yesterday') : '';
  const right = tab === 'day' ? prev + date + btn('wt.custom', 'Add a drink', 'btn--primary', 'plus') : tab === 'plan' ? date + btn('wt.auto', 'Auto-plan', 'btn--secondary', 'wand-sparkles') : '';
  const body = tab === 'plan' ? plan(v, D) : tab === 'insights' ? insights(v, D) : tab === 'settings' ? `<div data-sv-tab="water"></div><div class="lp-set"><h2 class="lp-h2">Your drinks and buttons</h2>${settings(v, D).b}</div>` : day(v, D);
  return `<div class="lp" data-app="water">${head(tab, right)}${body}</div>`;
}
