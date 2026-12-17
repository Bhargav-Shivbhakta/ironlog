// The sheets: Custom amount, Today's plan, Last 30 days (all three from design/widgets/water.html APP.sheets) and Water settings (new, see README "Added").
// Each returns {t, sub, b, f, cls}; widget.js draws it into the kit sheet.
import { ic, esc, btn, ibtn, tk, seg, chips } from './html.js';
import { fmt, litres, clock, hhmm, toUnit, RULES, MESSAGES } from '../../engines/water/index.js';
import { big, paceText, chart30, statsInner, planItem } from './views.js';

const pctOf = (ml, goal) => Math.min(999, Math.round(ml / goal * 100));
export function custom(v, D) {
  const ml = +D.ml || 0;
  return { t: 'Custom amount', sub: `${big(v, v.total)} of ${big(v, v.goal)} so far`,
    b: `<div class="stepline">${ibtn(`wt.cstep|-${RULES.customStep}`, 'minus', `${RULES.customStep} ml less`)}<p class="big-ml" aria-live="polite">${ml}<small>ml</small></p>${ibtn(`wt.cstep|${RULES.customStep}`, 'plus', `${RULES.customStep} ml more`)}</div>` +
      chips('Sizes', [100, 150, 200, 330, 750].map((x) => [String(x), x + ' ml']), String(ml), 'wt.cset') +
      `<p class="wsub" style="text-align:center">After this: ${big(v, v.total + ml)}, ${pctOf(v.total + ml, v.goal)} % of today's goal</p>`,
    f: `<button type="button" class="btn btn--primary" data-act="wt.clog"${ml > 0 ? '' : ' disabled'}>${ic('check', 'icon--s')}Log ${ml} ml</button>` };
}
export function plan(v, D) {
  const done = v.plan.filter((p) => p.s === 'done').length, d = D.plan;
  const rows = v.plan.map((p) => { const nx = v.next && p.id === v.next.id;
    return planItem(v, p, nx, (nx ? ibtn('wt.snooze', 'clock', `Snooze ${clock(p.time)} ${v.w.snooze} minutes`) + ibtn('wt.skip', 'x', 'Skip ' + clock(p.time)) : '') + ibtn('wt.rm|' + esc(p.id), 'trash-2', `Remove ${clock(p.time)} from the plan`)); }).join('');
  return { t: "Today's plan", sub: `${done} of ${v.plan.length} drinks${paceText(v) ? ' · ' + paceText(v) : ''}`,
    b: `<div class="slist">${rows || '<p class="wsub" style="padding:12px 0">No drinks planned yet</p>'}</div>` +
      `<div class="frow"><span class="lab">Plan a drink</span><input class="input timein" type="text" inputmode="numeric" autocomplete="off" maxlength="5" aria-label="Time, 24-hour" placeholder="14:00" data-bind="plan.t" value="${esc(d.t)}">` +
      seg('Amount', [250, 300, 500].map((x) => [String(x), fmt(v.w, x)]), d.ml, 'wt.pml', 'seg--block') + btn('wt.addplan', 'Add to plan', 'btn--primary', 'plus') + '</div>' +
      `<div class="wrow2">${btn('wt.auto', 'Auto-plan the rest of the day', 'btn--secondary', 'wand-sparkles')}</div>` +
      `<ul class="list" role="list"><li><label class="row"><span class="row-text"><span class="row-title">Reminders</span><span class="row-sub">A nudge at each planned time</span></span><input type="checkbox" class="toggle" role="switch" data-act="wt.bellset"${v.w.rem ? ' checked' : ''}></label></li>` +
      `<li><button type="button" class="row" data-act="wt.settings" style="width:100%;text-align:start"><span class="row-text"><span class="row-title">Water settings</span><span class="row-sub">Goal, units, drink sizes</span></span>${ic('chevron-right', 'icon--s')}</button></li></ul>` };
}
export function days(v) {
  return { t: 'Last 30 days', sub: `${v.streak}-day streak · goal ${big(v, v.goal)}`,
    b: chart30(v, false) + `<div class="wrow2">${btn('wt.insights', 'Insights', 'btn--secondary', 'chart-column')}</div><p class="wsub">Goal, units and drink sizes are set in <button type="button" class="btn btn--plain btn--s btn--flush" data-act="wt.settings">Water settings</button>.</p>` };
}
const num = (label, sub, key, val, unit) => `<li><div class="row"><span class="row-text"><span class="row-title">${label}</span>${sub ? `<span class="row-sub">${sub}</span>` : ''}</span><input class="input timein" style="max-width:96px" type="text" inputmode="numeric" data-bind="set.${key}" value="${esc(val)}" aria-label="${esc(label)}${unit ? ', ' + unit : ''}"></div></li>`;
const sw = (label, sub, key, on) => `<li><label class="row"><span class="row-text"><span class="row-title">${label}</span>${sub ? `<span class="row-sub">${sub}</span>` : ''}</span><input type="checkbox" class="toggle" role="switch" data-act="wt.set|${key}"${on ? ' checked' : ''}></label></li>`;
const svc = (st, okText) => (!st ? '' : st.ok ? okText(st) : MESSAGES[st.code] || st.message || '');
export function settings(v) {
  const w = v.w, goalU = toUnit(w, w.goal) + (w.unit === 'oz' ? ' oz' : '<small>ml</small>');
  const btnRow = (n, k, label) => `<li><div class="row rowstack"><span class="row-text"><span class="row-title">${label}</span></span><div class="setname"><input class="input" type="text" maxlength="12" data-bind="set.${n}" value="${esc(w[n])}" aria-label="${label} name"><input class="input" type="text" inputmode="numeric" data-bind="set.${k}" value="${esc(toUnit(w, w[k]))}" aria-label="${label} size, ${w.unit}"></div></div></li>`;
  return { t: 'Water settings', sub: 'Saved as you change them',
    b: `<div class="frow"><span class="lab">Daily goal</span><div class="stepline">${ibtn(`wt.gstep|-${RULES.goalStep}`, 'minus', `${RULES.goalStep} ml less`)}<p class="big-ml" aria-live="polite" style="font-size:2.25rem">${goalU}</p>${ibtn(`wt.gstep|${RULES.goalStep}`, 'plus', `${RULES.goalStep} ml more`)}</div></div>` +
      `<div class="frow"><span class="lab">Units</span>${seg('Units', [['ml', 'ml'], ['oz', 'oz']], w.unit, 'wt.unit', 'seg--block')}</div>` +
      `<ul class="list" role="list">${btnRow('ncup', 'cup', 'First button')}${btnRow('nbottle', 'bottle', 'Second button')}${btnRow('nthird', 'third', 'Third button (0 hides it)')}</ul>` +
      `<ul class="list" role="list">${num('Start drinking', '24-hour time', 'start', w.start)}${num('Aim to finish by', '24-hour time', 'end', w.end)}` +
      sw('Match drinks to my plan', 'A button press ticks the open planned drink closest to that time', 'match', w.match) + sw('Reminders', 'A nudge at each planned time', 'rem', w.rem) +
      sw('Browser notifications', 'Only while the app is open. Not a phone push.', 'notif', w.notif) + sw('Repeat the plan every day', null, 'repeat', w.repeat) + sw('Pace line', 'Ahead or behind, on the widget', 'pace', w.pace !== false) + '</ul>' +
      `<ul class="list" role="list">${sw('Hot-day goal', svc(v.status.weather, (x) => x.why) || 'Adds water to today\'s goal when it is hot. Needs your place.', 'weatherGoal', w.weatherGoal)}${sw('Import from Health', svc(v.status.health, (x) => x.days + ' day' + (x.days === 1 ? '' : 's') + ' updated from ' + x.source) || 'Fills in water you drank that was logged in your health app. Never lowers what you logged.', 'healthImport', w.healthImport)}</ul>` +
      (w.weatherGoal || w.healthImport ? `<div class="wrow2">${w.weatherGoal ? btn('wt.weather', 'Check the weather', 'btn--secondary', 'refresh-cw') : ''}${w.healthImport ? btn('wt.import', 'Import now', 'btn--secondary', 'refresh-cw') : ''}</div>` : '') +
      (v.products.length ? `<div class="frow"><span class="lab">Take water from my pantry</span><select class="input" data-bind="set.pantryProduct" aria-label="Pantry product"><option value="">Off</option>${v.products.map((p) => `<option value="${esc(p.id)}"${w.pantryProduct === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>${v.pantryStatus && !v.pantryStatus.ok ? `<p class="ferr">${esc(MESSAGES[v.pantryStatus.code] || 'Try again later.')}</p>` : ''}</div>` : '') +
      '<div class="frow"><span class="lab">Automations</span></div><ul class="list" role="list">' + [['follow', 'Follow my day', 'Start and finish follow your wake and sleep'], ['replan', 'Re-plan when behind', 'Spreads what is left over the drinks left'], ['goal', 'Higher goal on a hot day or after a workout', 'Up to 1 L more, for today only']].map(([k, t, sub]) => `<li><div class="row rowstack"><span class="row-text"><span class="row-title">${t}</span><span class="row-sub">${sub}</span></span>${seg(t, [['do', 'Do it'], ['ask', 'Ask me'], ['off', 'Off']], v.modes[k], 'wt.mode|' + k, 'seg--block')}</div></li>`).join('') + '</ul>' +
      `<div class="frow"><span class="lab">Snooze by</span>${seg('Snooze minutes', [[10, '10 min'], [15, '15 min'], [30, '30 min']], w.snooze, 'wt.snz', 'seg--block')}</div>` +
      `<div class="frow"><span class="lab">Auto-plan a drink every</span>${seg('Auto-plan hours', [[1, '1 h'], [2, '2 h'], [3, '3 h']], w.every, 'wt.every', 'seg--block')}</div>` };
}
export { statsInner, hhmm, litres };
