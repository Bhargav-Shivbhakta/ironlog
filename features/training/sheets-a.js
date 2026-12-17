// Sheets, part 1: Check-in, Readiness / goals / streaks, Workout, More, Swap, Set options. Ported from design/widgets/training.html sheetContent().
// Each returns {t: title, sub, b: body HTML, f: footer HTML}. D is the draft state of the open sheet (widget.js).
import { readinessFor } from '../../engines/training/index.js';
import { ic, esc, btn, ring, stepRow, fmtN, mmss } from './html.js';
import { n2, SET_TYPE_NAMES } from './model.js';
import { exList } from './widget-views.js';

const DAYS = ['Today', 'Yesterday', '2 days ago'];
const fh = (c, k) => (c.fromHealth && c.fromHealth[k] ? ' <small class="fh">from Health</small>' : '');
export function checkin(m, D) {
  const c = D.ck, S = m.state; let b = '';
  b += `<div class="datenav"><button type="button" class="icon-btn" data-act="t.ck.day|1" aria-label="Previous day"${c.day >= 2 ? ' disabled' : ''}>${ic('chevron-left', 'icon--s')}</button><span>${DAYS[c.day]} <small>· ${D.dates[c.day]}</small></span><button type="button" class="icon-btn" data-act="t.ck.day|-1" aria-label="Next day"${c.day === 0 ? ' disabled' : ''}>${ic('chevron-right', 'icon--s')}</button></div>`;
  b += `<div class="seg seg--block" role="radiogroup" aria-label="Part of the day">${['Morning', 'Night'].map((x) => `<button type="button" role="radio" aria-checked="${c.seg === x}" data-act="t.ck.seg|${x}">${ic(x === 'Morning' ? 'sun' : 'moon', 'icon--s')}${x}</button>`).join('')}</div>`;
  if (c.seg === 'Morning') {
    b += `<div class="fld"><label for="ck-w">Weight${fh(c, 'weight')}</label><div class="input-wrap"><input class="input" id="ck-w" inputmode="decimal" autocomplete="off" value="${n2(c.weight)}" data-chg="ck|weight"><span class="affix">kg</span></div><span class="help">Filled in from yesterday. Change it only if it moved.</span></div>`;
    b += `<div class="grp">${stepRow('Sleep', 'Hours asleep' + (c.fromHealth && c.fromHealth.sleep ? ', from Health' : ''), 'ck.step|sleep', n2(c.sleep), 'h')}${stepRow('Energy', '0 is empty, 10 is great', 'ck.step|energy', c.energy, '/ 10')}${stepRow('Soreness', '0 is fine, 10 is very sore or painful', 'ck.step|knee', c.knee, '/ 10')}</div>`;
    b += c.showWaist ? `<div class="fld"><label for="ck-wa">Waist (weekly)</label><div class="input-wrap"><input class="input" id="ck-wa" inputmode="decimal" autocomplete="off" value="${c.waist || ''}" placeholder="84" data-chg="ck|waist"><span class="affix">cm</span></div></div>` : btn('ck.waist', 'Add waist (weekly)', 'btn--plain', 'plus', ' style="justify-self:start;margin-left:-12px"');
  } else {
    b += `<div class="grp">${stepRow('Hunger', '0 is not hungry, 10 is starving', 'ck.step|hunger', c.hunger, '/ 10')}</div>`;
    b += `<div class="fld"><label for="ck-st">Steps${fh(c, 'steps')}</label><div class="input-wrap"><input class="input" id="ck-st" inputmode="numeric" autocomplete="off" value="${c.steps || ''}" data-chg="ck|steps"><span class="affix">steps</span></div><span class="help">From your phone, if it counts them</span></div>`;
    b += `<ul class="list grp"><li><label class="row"><span class="row-text"><span class="row-title">On period</span><span class="row-sub">Lighter plan suggestions when on</span></span><input type="checkbox" class="toggle" role="switch" ${c.period ? 'checked ' : ''}data-act="t.ck.period" aria-label="On period"></label></li></ul>`;
    b += `<div class="fld"><label for="ck-no">Notes</label><textarea class="input" id="ck-no" data-chg="ck|notes" placeholder="Anything about today">${esc(c.notes)}</textarea></div>`;
  }
  const r2 = readinessFor({ sleep: c.sleep, energy: c.energy, knee: c.knee, hunger: c.hunger });
  b += `<p class="wsub" style="font-size:var(--type-subhead-size)">Readiness with these numbers: <b style="color:var(--color-ink)">${r2.label === 'Recovery focus' ? 'Recovery' : r2.label} · ${r2.score}</b></p>`;
  return { t: 'Check in', sub: D.who + ' · ' + (c.seg === 'Morning' ? 'morning' : 'night') + ' check-in', b, f: btn('ck.save', c.existing ? 'Save changes' : 'Save check-in', 'btn--primary btn--block', 'check') };
}
export function ready(m, D) {
  const S = m.state, rd = m.readiness(); let b = '';
  if (rd) b += `<div class="score ${rd.tone}">${ring(rd.sc / 100, 92, rd.sc, 'of 100')}<div><h4><i class="tone"></i>${rd.lab}</h4><p>${esc(rd.adv)}</p></div></div><p class="lh">Why</p><ul class="list grp">${rd.R.map((r) => `<li class="row">${ic(r[0], 'icon--s')}<span class="row-text"><span class="row-title">${r[1]}</span></span><span class="row-trail">${r[2]}</span></li>`).join('')}</ul>`;
  else b += `<div class="score">${ring(0, 92, '—', '')}<div><h4>No check-in yet</h4><p>Check in to see how ready you are to train today.</p></div></div>`;
  b += `<p class="lh"><span>Today's goals</span></p><div class="grp">${S.goals.map((g) => `<div class="meter"><div class="meter-top"><b>${g[0]}${g[5] ? ' <small>(changed)</small>' : ''}</b><span>${fmtN(g[2])} of ${fmtN(g[3])}${g[1] ? ' ' + g[1] : ''}</span><button type="button" class="icon-btn" data-act="t.tg|${g[4]}" aria-label="Change the ${g[0]} target">${ic('pencil', 'icon--s')}</button></div><div class="bar"><span style="--v:${Math.round(Math.min(1, g[3] ? g[2] / g[3] : 0) * 100)}%"></span></div></div>`).join('')}</div><p class="wsub">Calories and protein come from Diet. Tap the pencil to change a target.</p>`;
  const others = (S.streaks || []).slice(0, 8);
  b += `<p class="lh">Streaks</p><ul class="list grp"><li class="row"><span class="avatar" aria-hidden="true">${esc((D.who || 'Y')[0])}</span><span class="row-text"><span class="row-title">You</span><span class="row-sub">Checked in or trained every day</span></span><span class="row-trail">${S.streak[0]} days</span></li>` +
    others.map((x, i) => `<li class="row"><span class="avatar avatar--${(i % 4) + 2}" aria-hidden="true">${esc((x.name || '?')[0])}</span><span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">Shared with you</span></span><span class="row-trail">${x.days} days</span></li>`).join('') + '</ul>';
  return { t: 'Today', sub: 'Readiness, goals and streaks', b, f: btn('sheet|checkin', S.checkin ? 'Edit check-in' : 'Check in', 'btn--neutral btn--block', 'clipboard-check') };
}
export function workout(m, D = {}) {
  const S = m.state, e = m.curEx(); let b = '';
  if (e && !S.saved && !S.restDay) {
    const sup = S.ex.slice(S.ex.indexOf(e) + 1).find((y) => !y.removed), paired = sup && e.supersetId != null && e.supersetId === sup.supersetId;
    b += `<p class="lh">This exercise</p><div class="grp"><div class="row"><span class="row-text"><span class="row-title" style="font-weight:600">${esc(e.name)}</span><span class="row-sub">${e.sets.length} sets of ${e.rr[0]} to ${e.rr[1]} reps · rest ${mmss(e.rest)}</span></span></div>` +
      `<div class="row"><span class="row-text"><span class="row-title">Next time</span><span class="row-sub">${esc(e.prog.reason)}</span></span></div>` +
      `<div class="row"><span class="row-text"><span class="row-title">Unit</span><span class="row-sub">Remembered for this exercise</span></span><div class="seg" role="radiogroup" aria-label="Unit">${['kg', 'lb'].map((u) => `<button type="button" role="radio" aria-checked="${e.unit === u}" data-act="t.unit|${u}">${u}</button>`).join('')}</div></div>` +
      (sup ? `<div class="row"><span class="row-text"><span class="row-title">Superset with ${esc(sup.name)}</span><span class="row-sub">Alternate sets, rest after each pair</span></span><input type="checkbox" class="toggle" role="switch" ${paired ? 'checked ' : ''}data-act="t.superset|${S.ex.indexOf(e)}" aria-label="Superset with ${esc(sup.name)}"></div>` : '') + '</div>';
    const cur = D.lib && D.lib.match(e.name), alt = cur ? D.lib.alternatives(cur, D.eq, { limit: 3 }) : [];
    if (alt.length) b += `<p class="lh">Swap for</p><div class="chips">${alt.map((x) => `<button type="button" class="chip" data-act="t.pick.go|${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`;
    b += `<div class="wrow2">${btn('sheet|plates', 'Plates', 'btn--neutral', 'disc')}${btn('remove', 'Remove for today', 'btn--neutral', 'x')}${btn('sheet|pick', 'Swap exercise', 'btn--neutral', 'arrow-left-right')}</div>`;
  }
  b += `<p class="lh"><span>${esc(S.planName)}${S.swappedFrom ? ' · swapped in' : ''}</span><span>${S.mode === 'period' ? 'Period plan · ' : ''}${m.live().length} exercises · about 55 min</span></p><div class="grp drag" style="padding:0 8px">${D_exDrag(m)}</div>`;
  const rem = S.ex.filter((x) => x.removed);
  if (rem.length) b += `<p class="lh">Removed for today</p><ul class="list grp">${rem.map((x) => `<li class="row"><span class="row-text"><span class="row-title">${esc(x.name)}</span></span>${btn('restore|' + S.ex.indexOf(x), 'Restore', 'btn--plain')}</li>`).join('')}</ul>`;
  return { t: S.planName, sub: 'Tap an exercise to go to it', b, f: btn('sheet|add', 'Add an exercise', 'btn--neutral', 'plus') + btn('sheet|swap', 'Swap or rest', 'btn--neutral', 'arrow-left-right') };
}
const D_exList = (m) => exList(m, 99).replace(/ xr/g, '');
// each row has a grip; dragging it onto another row calls t.move (engine order tool, TRN-076)
const D_exDrag = (m) => { const rows = D_exList(m).split(/(?=<button )/); return m.live().map((x, i) => `<div class="dragrow" data-id="${esc(x.id)}">${rows[i]}<button type="button" class="grip" data-grip="${esc(x.id)}" aria-label="Drag ${esc(x.name)} to change the order">${ic('grip-vertical')}</button></div>`).join(''); };
export function more(m) {
  const S = m.state, M = [['list', 'Preview the workout', 'All exercises, sets and weights', 'sheet|workout'], ['arrow-left-right', 'Swap today or rest', 'Do another day\'s workout today', 'sheet|swap'], ['flame', 'Warm-up', S.warm.filter((w) => w[1]).length + ' of ' + S.warm.length + ' done', 'sheet|warm'],
    ['play', 'Guided session', 'Big buttons, one set at a time', 'sheet|guided'], ['activity', 'Log cardio', S.cardio.length ? S.cardio.length + ' today' : 'Machine, minutes, speed, incline', 'sheet|cardio'], ['disc', 'Plate calculator', 'Plates for each side of the bar', 'sheet|plates'],
    ['plus', 'Add an exercise', 'Just for today', 'sheet|add'], ['clipboard-check', S.checkin ? 'Edit check-in' : 'Check in', 'Weight, sleep, energy, soreness', 'sheet|checkin'], ['sparkles', 'Insights', 'Plain advice from your last 8 weeks', 'sheet|insights'], ['history', 'History and volume', 'Past sessions and what you lifted', 'sheet|history'], ['calendar-days', 'Programme start date', 'Move the whole plan to another start', 'sheet|start'], ['list-checks', 'My programme', 'Phases and the workout for each weekday', 'sheet|programme'], ['search', 'Exercise library', 'How to, pictures and swaps', 'sheet|library'], ['dumbbell', 'My equipment', 'What swaps may suggest', 'sheet|equipment'], ['users', 'My circle', 'Buddies, groups and your trainer', 'sheet|circle'], ['timer', 'Quick workout', 'Fit today into 10 to 45 minutes', 'sheet|quick'], ['mic', 'Voice logging', 'Say a set and it is logged', 'sheet|voice'], ['camera', 'Progress photos', 'Private, side by side', 'sheet|photos'], ['file-spreadsheet', 'Import and export', 'A spreadsheet file of your data', 'sheet|csv'], ['link', 'Connect a watch or app', 'Strava, Garmin', 'sheet|connect']];
  return { t: 'Training', sub: S.planName + ' · ' + S.day, b: `<ul class="list grp">${M.map((x) => `<li><button type="button" class="row" data-act="t.${x[3]}">${ic(x[0], 'icon--s')}<span class="row-text"><span class="row-title">${x[1]}</span><span class="row-sub">${x[2]}</span></span>${ic('chevron-right', 'icon--s')}</button></li>`).join('')}</ul>`,
    f: `<a class="btn btn--plain btn--block" href="#training" data-act="open|training">Open the Training app${ic('chevron-right')}</a>` };
}
export function swap(m, D) {
  const S = m.state, wk = D.week || [];
  const b = `<p class="wsub" style="font-size:var(--type-subhead-size)">Changes today only. The weekly plan stays as it is.</p><ul class="list grp">${wk.map((w) => { const off = w.today || w.rest || w.past;
    return `<li>${off ? '<div class="row">' : `<button type="button" class="row" data-act="t.swap|${w.day}">`}<span class="row-text"><span class="row-title"${w.today ? ' style="font-weight:600;color:var(--color-accent-ink)"' : ''}>${w.short} · ${w.rest ? 'Rest' : esc(w.name)}</span><span class="row-sub">${w.today ? 'Today' + (S.swappedFrom || S.restDay ? ' in the plan' : '') : w.past ? 'Done' : w.rest ? 'Rest day' : 'Do this today instead'}</span></span>${off ? '</div>' : ic('arrow-left-right', 'icon--s') + '</button>'}</li>`; }).join('')}</ul>`;
  return { t: 'Swap today', sub: S.day + ' · ' + (S.restDay ? 'rest day' : S.planName), b, f: (S.swappedFrom || S.restDay ? btn('plan', 'Back to the plan', 'btn--neutral', 'undo-2') : '') + btn('restday', 'Take a rest day', 'btn--neutral', 'bed') };
}
export function setopt(m, D) {
  const e = m.state.ex[D.so[0]], s = e.sets[D.so[1]], rp = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];
  const b = `<p class="lh">Type of set</p><div class="chips" role="radiogroup" aria-label="Type of set">${Object.entries(SET_TYPE_NAMES).map(([k, v]) => `<button type="button" class="chip" role="radio" aria-checked="${s.type === k}" data-act="t.settype|${k}">${v}</button>`).join('')}</div>` +
    `<p class="wsub">Warm-up sets stay out of your volume, records and next-time weights.</p><p class="lh">How hard it felt (RPE)</p><div class="chips" role="radiogroup" aria-label="RPE">${rp.map((v) => `<button type="button" class="chip" role="radio" aria-checked="${s.rpe === v}" data-act="t.rpe|${v}">${v}</button>`).join('')}<button type="button" class="chip" role="radio" aria-checked="${!s.rpe}" data-act="t.rpe|0">None</button></div><p class="wsub">10 is nothing left, 8 is two reps left.</p>`;
  return { t: e.name + ' · set ' + (D.so[1] + 1), sub: 'Type and effort for this set', b, f: btn('close', 'Done', 'btn--primary btn--block') };
}
