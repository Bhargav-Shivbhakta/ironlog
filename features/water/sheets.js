// The sheets: Custom amount, Today's plan, Last 30 days (design/widgets/water.html APP.sheets), a past day, When you drink, and Water settings.
// Each returns {t, sub, b, f}; widget.js draws it into the kit sheet. U-10: names only; an explanation sits behind its info button (D.info).
import { ic, esc, btn, ibtn } from './html.js';
import { seg, chips } from './controls.js';
import { drinkPick, drinkNote, moreSettings } from './sheets-more.js';
import { fmt, toUnit, RULES, MESSAGES } from '../../engines/water/index.js';
import { big, paceText, chart30, planItem, btnRow, dlabel, on, amt } from './views.js';
import { timeText } from '../../core/ui/time-text.js';

const pctOf = (ml, goal) => Math.min(999, Math.round(ml / goal * 100));
const input = (bind, val, aria, extra = '') => `<input class="input timein" type="text" autocomplete="off" data-bind="${bind}" value="${esc(val)}" aria-label="${esc(aria)}"${extra}>`;
const act = (a, label, aria) => btn(a, label, 'btn--secondary', null, aria);

export const logLabel = (v, ml) => `${ic('check', 'icon--s')}Log ${fmt(v.w, ml)}`;
export const afterText = (v, D) => { const d = D.day, goal = d ? d.goal : v.goal, kind = v.drinks.find((x) => x.id === D.drink), t = (d ? d.total : v.total) + Math.round((+D.cu || 0) * (kind ? kind.pct : 100) / 100); return `After this: ${big(v, t)}, ${pctOf(t, goal)} % of the goal`; };
export function custom(v, D) {
  const ml = +D.cu || 0, d = D.day;
  return { t: 'Custom amount', sub: d ? dlabel(d.date) : `${big(v, v.total)} of ${big(v, v.goal)} so far`,
    b: drinkPick(v, D) + `<div class="stepline">${ibtn(`wt.cstep|-${RULES.customStep}`, 'minus', `${RULES.customStep} ml less`)}<span class="bigfield"><input class="input big-ml" type="text" inputmode="decimal" autocomplete="off" data-bind="cu.ml" value="${ml ? toUnit(v.w, ml) : ''}" aria-label="Amount in ${v.w.unit}"><small>${v.w.unit}</small></span>${ibtn(`wt.cstep|${RULES.customStep}`, 'plus', `${RULES.customStep} ml more`)}</div>` +
      chips('Sizes', [100, 150, 200, 330, 750].map((x) => [String(x), fmt(v.w, x)]), String(ml), 'wt.cset') +
      `<div class="frow"><span class="lab">When did you drink it?</span>${input('cu.at', D.at, 'When did you drink it? Time, 24-hour', ' inputmode="numeric" maxlength="8"')}</div>` +
      `<p class="wsub cafter" style="text-align:center">${afterText(v, D)}</p><p class="wsub cnote" style="text-align:center">${esc(drinkNote(v, D))}</p>`,
    f: `<button type="button" class="btn btn--primary" data-act="wt.clog"${ml > 0 ? '' : ' disabled'}>${logLabel(v, ml)}</button>` };
}

// what one planned drink can do, by its state (live waterPaint: now, skip, un-skip, untick, bell, remove)
export function rowActs(v, p, nx, rm = true) {
  const id = esc(p.id), at = timeText(p.time); let h = '';
  if (p.s !== 'done' && p.fill > 0) h += act('wt.untick|' + id, 'Untick', 'Untick ' + at);
  if (p.skipped && p.s !== 'done') h += act('wt.skip|' + id, 'Un-skip', 'Un-skip ' + at);
  if (p.s === 'missed') h += act('wt.ptnow|' + id, 'Now', `Drank the ${at} drink now`);
  if (nx) h += ibtn('wt.later', 'clock', `Move ${at} ${v.w.snooze} minutes later`);
  if (p.s === 'missed' || p.s === 'due' || (nx && p.s === 'up')) h += ibtn('wt.skip|' + id, 'x', 'Skip ' + at);
  if (p.s === 'up') h += ibtn('wt.premind|' + id, p.remind !== false ? 'bell' : 'bell-off', `Reminder for ${at} ${p.remind !== false ? 'on' : 'off'}`, '', p.remind !== false);
  return rm ? h + ibtn('wt.rm|' + id, 'trash-2', `Remove ${at} from the plan`) : h;
}
export function plan(v, D) {
  const done = v.plan.filter((p) => p.s === 'done').length, d = D.plan;
  const rows = v.plan.map((p) => { const nx = !!v.next && p.id === v.next.id; return planItem(v, p, nx, `<span class="pacts">${rowActs(v, p, nx)}</span>`); }).join('');
  return { t: "Today's plan", sub: `${done} of ${v.plan.length} drinks${paceText(v) ? ' · ' + paceText(v) : ''}`,
    b: `<div class="slist plist">${rows || '<p class="wsub" style="padding:12px 0">No drinks planned yet</p>'}</div>` +
      `<div class="frow"><span class="lab">Plan a drink</span><div class="setname">${input('plan.t', d.t, 'Time, 24-hour', ' inputmode="numeric" maxlength="8" placeholder="14:00"')}${input('plan.ml', d.ml, 'Amount in ' + v.w.unit, ' inputmode="decimal"')}</div>` +
      seg('Amount', [250, 300, 500].map((x) => [String(toUnit(v.w, x)), fmt(v.w, x)]), d.ml, 'wt.pml', 'seg--block') + btn('wt.addplan', 'Add to plan', 'btn--primary', 'plus') + '</div>' +
      `<div class="wrow2">${btn('wt.auto', 'Auto-plan the rest of the day', 'btn--secondary', 'wand-sparkles')}</div>` +
      `<ul class="list" role="list"><li><label class="row"><span class="row-text"><span class="row-title">Reminders</span></span><input type="checkbox" class="toggle" role="switch" data-act="wt.bellset"${v.w.rem ? ' checked' : ''}></label></li>` +
      `<li><button type="button" class="row" data-act="wt.settings" style="width:100%;text-align:start"><span class="row-text"><span class="row-title">Water settings</span></span>${ic('chevron-right', 'icon--s')}</button></li></ul>` };
}

export function days(v) {
  return { t: 'Last 30 days', sub: `${on(v, 'showStreak') ? v.streak + '-day streak · ' : ''}goal ${big(v, v.goal)}`,
    b: chart30(v, false) + `<div class="wrow2">${on(v, 'showPattern') ? btn('wt.pattern', 'When you drink', 'btn--secondary', 'clock') : ''}${btn('wt.insights', 'Insights', 'btn--secondary', 'chart-column')}${btn('wt.year', 'This year', 'btn--secondary', 'calendar-days')}${btn('wt.settings', 'Water settings', 'btn--plain', 'settings')}</div>` };
}

// a past day: its drinks, its plan, logging and Undo on that day (live waterView). D.day = {date, total, goal, plan, sips, first}
export function day(v, D) {
  const d = D.day, short = d.goal - d.total;
  const rows = d.plan.map((p) => planItem(v, p, false, `<span class="pacts">${p.s !== 'done' && p.fill > 0 ? act('wt.duntick|' + esc(p.id), 'Untick', 'Untick ' + timeText(p.time)) : ''}${p.s === 'done' ? '' : p.skipped ? act('wt.dskip|' + esc(p.id), 'Un-skip', 'Un-skip ' + timeText(p.time)) : ibtn('wt.dskip|' + esc(p.id), 'x', 'Skip ' + timeText(p.time))}</span>`, true, 'wt.dtick')).join('');
  const sips = d.sips.slice().sort((a, b) => a.at - b.at).map((s) => `<div class="wl"><span class="t">${s.at == null ? '' : timeText(s.at) + ' · '}${s.name ? esc(s.name) + ' ' : ''}${amt(v, s.vol || s.ml)}</span></div>`).join('');
  return { t: dlabel(d.date), sub: `${big(v, d.total)} of ${big(v, d.goal)} · ${short > 0 ? amt(v, short) + ' short' : 'goal hit'}`,
    b: `<div class="daynav">${ibtn('wt.dayto|-1', 'chevron-left', 'Previous day', '', null, d.date <= d.first ? ' disabled' : '')}${act('wt.daytoday', 'Today')}${ibtn('wt.dayto|1', 'chevron-right', 'Next day')}</div>` +
      btnRow(v, 'wt.dadd', 'wt.dcustom') +
      (d.sips.length ? `<div class="wrow2">${btn('wt.dundo', 'Undo last drink', 'btn--plain', 'undo-2')}</div><p class="wsec">Drinks</p><div class="slist">${sips}</div>` : '<p class="wsub">No drinks that day</p>') +
      (on(v, 'showPlan') ? `<p class="wsec">Plan</p>` + (rows ? `<div class="slist plist">${rows}</div>` : '<p class="wsub">Nothing planned that day</p>') : '') };
}

// "When you drink": ml per hour, 6:00 to 22:00, over the last 7 days (engine.pattern)
export function pattern(v, D) {
  const p = D.pattern, max = Math.max(1, ...p.hours), H = RULES.hourFrom;
  return { t: 'When you drink', sub: 'Last 7 days',
    b: p.top.length ? `<div class="hours" role="img" aria-label="${esc(p.hours.map((ml, i) => (ml ? `${i + H}:00 ${fmt(v.w, ml)}` : '')).filter(Boolean).join(', '))}">${p.hours.map((ml, i) => `<i class="${ml > 0 && p.top.includes(i + H) ? 'pk' : ''}" style="height:${Math.max(3, ml / max * 100).toFixed(1)}%"></i>`).join('')}</div>` +
      `<div class="hours-ax" aria-hidden="true"><span>${H}:00</span><span>14:00</span><span>${RULES.hourTo}:00</span></div><p class="t-subhead"><b>Busiest around ${p.top[0]}:00</b></p>` : '<p class="wsub">No timed drinks yet</p>' };
}

// one explanation behind an info button: the name stays, the text shows on tap
const info = (D, key, label) => ibtn('wt.info|' + key, 'info', 'About ' + label, '', D.info === key);
const why = (D, key, text) => (D.info === key ? `<span class="row-sub">${esc(text)}</span>` : '');
const sw = (D, label, key, checked, about, note) => `<li class="setrow"><label class="row"><span class="row-text"><span class="row-title">${label}</span>${note ? `<span class="row-sub">${esc(note)}</span>` : ''}${about ? why(D, key, about) : ''}</span><input type="checkbox" class="toggle" role="switch" data-act="wt.set|${key}"${checked ? ' checked' : ''}></label>${about ? info(D, key, label) : ''}</li>`;
const num = (label, key, val, mode = 'numeric') => `<li><label class="row"><span class="row-text"><span class="row-title">${label}</span></span>${input('set.' + key, val, label, ` inputmode="${mode}" style="max-width:96px"`)}</label></li>`;
const svc = (st, okText) => (!st || st.code === 'off' ? '' : st.ok ? okText(st) : MESSAGES[st.code] || st.message || '');
const group = (title, rows) => `<div class="frow"><span class="lab">${title}</span></div><ul class="list" role="list">${rows}</ul>`;
export function settings(v, D = {}) {
  const w = v.w;
  const btnRow = (n, k, label, about) => `<li><div class="row rowstack"><span class="row-text"><span class="row-title">${label}${about ? info(D, k, label) : ''}</span>${about ? why(D, k, about) : ''}</span><div class="setname"><input class="input" type="text" maxlength="12" data-bind="set.${n}" value="${esc(w[n])}" aria-label="${label} name"><input class="input" type="text" inputmode="decimal" data-bind="set.${k}" value="${esc(toUnit(w, w[k]))}" aria-label="${label} size, ${w.unit}"></div></div></li>`;
  return { t: 'Water settings', sub: '',
    b: `<div class="frow"><span class="lab">Daily goal</span><div class="stepline">${ibtn(`wt.gstep|-${RULES.goalStep}`, 'minus', `${RULES.goalStep} ml less`)}<span class="bigfield"><input class="input big-ml goal" type="text" inputmode="decimal" autocomplete="off" data-bind="set.goal" value="${toUnit(w, w.goal)}" aria-label="Daily goal in ${w.unit}"><small>${w.unit}</small></span>${ibtn(`wt.gstep|${RULES.goalStep}`, 'plus', `${RULES.goalStep} ml more`)}</div></div>` +
      `<div class="frow"><span class="lab">Units</span>${seg('Units', [['ml', 'ml'], ['oz', 'oz']], w.unit, 'wt.unit', 'seg--block')}</div>` +
      `<ul class="list" role="list">${btnRow('ncup', 'cup', 'First button')}${btnRow('nbottle', 'bottle', 'Second button')}${btnRow('nthird', 'third', 'Third button', 'Size 0 hides it')}</ul>` +
      `<ul class="list" role="list">${num('Start drinking', 'start', w.start)}${num('Aim to finish by', 'end', w.end)}` +
      sw(D, 'Match drinks to my plan', 'match', w.match, 'A drink ticks the planned one closest in time') + sw(D, 'Reminders', 'rem', w.rem) +
      sw(D, 'Browser notifications', 'notif', w.notif, 'Only while the app is open') + sw(D, 'Repeat the plan every day', 'repeat', w.repeat) +
      num('Snooze minutes', 'snooze', w.snooze) + num('Auto-plan every (hours)', 'every', w.every) + '</ul>' +
      group('Show', sw(D, 'Pace line', 'pace', w.pace !== false) + sw(D, 'Plan for the day', 'showPlan', on(v, 'showPlan')) + sw(D, '30-day chart', 'showChart', on(v, 'showChart')) +
        sw(D, 'When you drink', 'showPattern', on(v, 'showPattern')) + sw(D, 'Streak', 'showStreak', on(v, 'showStreak')) + sw(D, 'Drinking animation', 'anim', on(v, 'anim'))) +
      `<ul class="list" role="list">${sw(D, 'Hot-day goal', 'weatherGoal', w.weatherGoal, 'Adds water on hot days, using your place', svc(v.status.weather, (x) => x.why))}${sw(D, 'Import from Health', 'healthImport', w.healthImport, 'Adds water logged in your health app', svc(v.status.health, (x) => x.days + ' day' + (x.days === 1 ? '' : 's') + ' updated from ' + x.source))}</ul>` +
      (w.weatherGoal || w.healthImport ? `<div class="wrow2">${w.weatherGoal ? btn('wt.weather', 'Check the weather', 'btn--secondary', 'refresh-cw') : ''}${w.healthImport ? btn('wt.import', 'Import now', 'btn--secondary', 'refresh-cw') : ''}</div>` : '') +
      (v.products.length ? `<div class="frow"><span class="lab">Take water from my pantry</span><select class="input" data-bind="set.pantryProduct" aria-label="Pantry product"><option value="">Off</option>${v.products.map((p) => `<option value="${esc(p.id)}"${w.pantryProduct === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>${v.pantryStatus && !v.pantryStatus.ok ? `<p class="ferr">${esc(MESSAGES[v.pantryStatus.code] || 'Try again later.')}</p>` : ''}</div>` : '') +
      group('Automations', [['follow', 'Follow my day', 'Start and finish follow your wake and sleep'], ['replan', 'Re-plan when behind', 'Spreads what is left over later drinks'], ['goal', 'Higher goal on a hot day or after a workout', 'Up to 1 L more, today only']].map(([k, t, about]) => `<li><div class="row rowstack"><span class="row-text"><span class="row-title">${t}${info(D, k, t)}</span>${why(D, k, about)}</span>${seg(t, [['do', 'Do it'], ['ask', 'Ask me'], ['off', 'Off']], v.modes[k], 'wt.mode|' + k, 'seg--block')}</div></li>`).join('')) +
      moreSettings(v, D) +
      `<div class="wrow2">${btn('wt.reset', 'Reset', 'btn--plain', 'rotate-ccw', 'Reset water settings')}</div>` };
}
