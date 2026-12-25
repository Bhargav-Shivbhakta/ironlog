// Sheets, part 1: Check-in, Readiness / goals / streaks, Workout, More, Swap, Set options. Ported from design/widgets/training.html sheetContent().
// Each returns {t: title, sub, b: body HTML, f: footer HTML}. D is the draft state of the open sheet (widget.js).
import { readinessFor } from '../../engines/training/index.js';
import { ic, esc, btn, ring, stepRow, fmtN, mmss, dfmt, why } from './html.js';
import { muscleGroupFor, exercisePriority } from '../../engines/training/muscles.js';
import { stepsBreakdown } from '../../engines/training/cardio.js';
import { addDays } from '../../engines/time/civil.js';
import { n2, SET_TYPE_NAMES } from './model.js';
import { exList } from './widget-views.js';

const dayWord = (n) => (n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n + ' days ago');
const fh = (c, k) => (c.fromHealth && c.fromHealth[k] ? ' <small class="fh">from Health</small>' : '');
export function checkin(m, D) {
  const c = D.ck, S = m.state; let b = '';
  const date = addDays(m.today(), -c.day);
  b += `<div class="datenav"><button type="button" class="icon-btn" data-act="t.ck.day|1" aria-label="Previous day">${ic('chevron-left', 'icon--s')}</button><input class="input" type="date" aria-label="Check-in date" value="${date}" max="${m.today()}" data-chg="ck.date"><button type="button" class="icon-btn" data-act="t.ck.day|-1" aria-label="Next day"${c.day === 0 ? ' disabled' : ''}>${ic('chevron-right', 'icon--s')}</button></div>`;
  b += `<div class="seg seg--block" role="radiogroup" aria-label="Part of the day">${['Morning', 'Night'].map((x) => `<button type="button" role="radio" aria-checked="${c.seg === x}" data-act="t.ck.seg|${x}">${ic(x === 'Morning' ? 'sun' : 'moon', 'icon--s')}${x}</button>`).join('')}</div>`;
  if (c.seg === 'Morning') {
    b += `<div class="fld"><label for="ck-w">Weight${fh(c, 'weight')}</label><div class="input-wrap"><input class="input" id="ck-w" inputmode="decimal" autocomplete="off" value="${n2(c.weight)}" data-chg="ck|weight"><span class="affix">kg</span></div></div>`;
    b += `<div class="grp">${stepRow('Sleep', c.fromHealth && c.fromHealth.sleep ? 'From Health' : '', 'ck.step|sleep', n2(c.sleep), 'h')}${stepRow('Energy', '', 'ck.step|energy', c.energy, '/ 10')}${stepRow('Soreness', '', 'ck.step|knee', c.knee, '/ 10')}</div>`;
    b += c.showWaist ? `<div class="fld"><label for="ck-wa">Waist (weekly)</label><div class="input-wrap"><input class="input" id="ck-wa" inputmode="decimal" autocomplete="off" value="${c.waist || ''}" placeholder="84" data-chg="ck|waist"><span class="affix">cm</span></div></div>` : btn('ck.waist', 'Add waist (weekly)', 'btn--plain', 'plus', ' style="justify-self:start;margin-left:-12px"');
  } else {
    b += `<div class="grp">${stepRow('Hunger', '', 'ck.step|hunger', c.hunger, '/ 10')}${c.waterMl != null ? stepRow('Water', '', 'ck.step|waterMl', n2(c.waterMl / 1000), 'L') : ''}</div>`;
    b += `<div class="fld"><label for="ck-st">Steps${fh(c, 'steps')}</label><div class="input-wrap"><input class="input" id="ck-st" inputmode="numeric" autocomplete="off" value="${c.steps || ''}" data-chg="ck|steps"><span class="affix">steps</span></div>${date === S.date && c.steps && S.cardio.length ? `<span class="help">${esc(stepsBreakdown(c.steps, S.cardio).text)}</span>` : ''}</div>`;
    b += `<ul class="list grp"><li><label class="row"><span class="row-text"><span class="row-title">On period</span></span><input type="checkbox" class="toggle" role="switch" ${c.period ? 'checked ' : ''}data-act="t.ck.period" aria-label="On period"></label></li></ul>`;
    b += `<div class="fld"><label for="ck-no">Notes</label><textarea class="input" id="ck-no" data-chg="ck|notes" placeholder="Anything about today">${esc(c.notes)}</textarea></div>`;
  }
  const r2 = readinessFor({ sleep: c.sleep, energy: c.energy, knee: c.knee, hunger: c.hunger });
  b += `<p class="wsub" style="font-size:var(--type-subhead-size)">Readiness with these numbers: <b style="color:var(--color-ink)">${r2.label === 'Recovery focus' ? 'Recovery' : r2.label} · ${r2.score}</b></p>` + why('Sleep, energy, soreness and hunger set the score. Energy and soreness run 0 to 10.');
  return { t: 'Check in', sub: dayWord(c.day) + ' · ' + dfmt(date) + ' · ' + (c.seg === 'Morning' ? 'morning' : 'night'), b, f: btn('ck.save', c.existing ? 'Save changes' : 'Save check-in', 'btn--primary btn--block', 'check') };
}
export function ready(m, D) {
  const S = m.state, rd = m.readiness(); let b = '';
  if (rd) b += `<div class="score ${rd.tone}">${ring(rd.sc / 100, 92, rd.sc, 'of 100')}<div><h4><i class="tone"></i>${rd.lab}</h4><p>${esc(rd.adv)}</p></div></div><p class="lh">Why</p><ul class="list grp">${rd.R.map((r) => `<li class="row">${ic(r[0], 'icon--s')}<span class="row-text"><span class="row-title">${r[1]}</span></span><span class="row-trail">${r[2]}</span></li>`).join('')}</ul>`;
  else b += `<div class="score">${ring(0, 92, '—', '')}<div><h4>No check-in yet</h4><p>Check in to see how ready you are to train today.</p></div></div>`;
  b += `<p class="lh"><span>Today's goals</span></p><div class="grp">${S.goals.map((g) => `<div class="meter"><div class="meter-top"><b>${g[0]}${g[5] ? ' <small>(changed)</small>' : ''}</b><span>${fmtN(g[2])} of ${fmtN(g[3])}${g[1] ? ' ' + g[1] : ''}</span><button type="button" class="icon-btn" data-act="t.tg|${g[4]}" aria-label="Change the ${g[0]} target">${ic('pencil', 'icon--s')}</button></div><div class="bar"><span style="--v:${Math.round(Math.min(1, g[3] ? g[2] / g[3] : 0) * 100)}%"></span></div></div>`).join('')}</div>${why('Calories and protein come from Diet. The pencil changes a target.')}`;
  if (D.nums && D.nums.length) b += `<p class="lh">Numbers</p><ul class="list grp">${D.nums.map((x) => `<li class="row"><span class="row-text"><span class="row-title">${x[0]}</span></span><span class="row-trail">${x[1]}</span></li>`).join('')}</ul>`;
  const others = (S.streaks || []).slice(0, 8);
  b += `<p class="lh">Streaks</p><ul class="list grp"><li class="row"><span class="avatar" aria-hidden="true">${esc((D.who || 'Y')[0])}</span><span class="row-text"><span class="row-title">You</span></span><span class="row-trail">${S.streak[0]} days</span></li>` +
    others.map((x, i) => `<li class="row"><span class="avatar avatar--${(i % 4) + 2}" aria-hidden="true">${esc((x.name || '?')[0])}</span><span class="row-text"><span class="row-title">${esc(x.name)}</span></span><span class="row-trail">${x.days} days</span></li>`).join('') + '</ul>';
  return { t: 'Today', sub: 'Readiness, goals and streaks', b, f: btn('sheet|checkin', S.checkin ? 'Edit check-in' : 'Check in', 'btn--neutral btn--block', 'clipboard-check') };
}
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
// muscle group, movement, equipment (TRN-064)
function tags(e) {
  const g = muscleGroupFor(e), p = exercisePriority(e);
  return [g !== 'Other' && g, p === 0 && 'Compound', p === 2 && 'Isolation', e.equip && cap(e.equip), e.repUnit === 'sec' && 'Timed'].filter(Boolean);
}
export function workout(m, D = {}) {
  const S = m.state, e = m.curEx(); let b = '';
  if (S.overlap && S.overlap.length && !S.saved) b += `<p class="tip" style="padding:0">${ic('info')}<span>You trained <b>${esc(S.overlap.join(' and '))}</b> yesterday too. Go by how it feels.</span></p>`;
  if (e && !S.saved && !S.restDay) {
    const sup = S.ex.slice(S.ex.indexOf(e) + 1).find((y) => !y.removed), paired = sup && e.supersetId != null && e.supersetId === sup.supersetId, t = tags(e);
    b += `<p class="lh">This exercise</p><div class="grp"><div class="row"><span class="row-text"><span class="row-title" style="font-weight:600">${esc(e.name)}</span><span class="row-sub">${e.sets.length} sets of ${e.rr[0]} to ${e.rr[1]} ${e.repUnit === 'sec' ? 'seconds' : 'reps'} · rest ${mmss(e.rest)}</span></span></div>` +
      (t.length ? `<div class="tags">${t.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '') +
      `<div class="row"><span class="row-text"><span class="row-title">Next time</span><span class="row-sub">${esc(e.prog.reason)}</span></span></div>` +
      `<div class="row"><span class="row-text"><span class="row-title">Unit</span></span><div class="seg" role="radiogroup" aria-label="Unit">${['kg', 'lb'].map((u) => `<button type="button" role="radio" aria-checked="${e.unit === u}" data-act="t.unit|${u}">${u}</button>`).join('')}</div></div>` +
      (sup ? `<div class="row"><span class="row-text"><span class="row-title">Superset with ${esc(sup.name)}</span></span><input type="checkbox" class="toggle" role="switch" ${paired ? 'checked ' : ''}data-act="t.superset|${S.ex.indexOf(e)}" aria-label="Superset with ${esc(sup.name)}"></div>` : '') + '</div>';
    const cur = D.lib && D.lib.match(e.name), alt = cur ? D.lib.alternatives(cur, D.eq, { limit: 3 }) : [];
    if (alt.length) b += `<p class="lh">Swap for</p><div class="chips">${alt.map((x) => `<button type="button" class="chip" data-act="t.pick.go|${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`;
    b += `<div class="wrow2" style="flex-wrap:wrap">${btn('sheet|plates', 'Plates', 'btn--neutral', 'disc')}${btn('remove', 'Remove for today', 'btn--neutral', 'x')}${btn('remove.good', 'Remove for good', 'btn--neutral', 'trash-2')}${btn('sheet|pick', 'Swap exercise', 'btn--neutral', 'arrow-left-right')}</div>`;
  }
  b += `<p class="lh"><span>${esc(S.planName)}${S.swappedFrom ? ' · swapped in' : ''}</span><span>${S.mode === 'period' ? 'Period plan · ' : ''}${m.live().length} exercises · about 55 min</span></p><div class="grp drag" style="padding:0 8px">${D_exDrag(m)}</div>`;
  const rem = S.ex.filter((x) => x.removed);
  if (rem.length) b += `<p class="lh">Removed</p><ul class="list grp">${rem.map((x) => `<li class="row"><span class="row-text"><span class="row-title">${esc(x.name)}</span></span>${btn('restore|' + S.ex.indexOf(x), 'Restore', 'btn--plain')}</li>`).join('')}</ul>`;
  if (S.cool) b += `<p class="lh">Cool-down</p><p class="tip" style="padding:0">${ic('activity')}<span><b>${esc(S.cool.text)}</b>${S.cool.note ? ' ' + esc(S.cool.note) : ''}</span></p>`;
  if (S.rules && S.rules.length) b += `<p class="lh">Training rules</p><ul class="list grp">${S.rules.map((r) => `<li class="row"><span class="row-text"><span class="row-sub" style="color:var(--color-ink)">${esc(r)}</span></span></li>`).join('')}</ul>`;
  return { t: S.planName, sub: S.past ? dfmt(S.date) : 'Tap an exercise to go to it', b, f: btn('sheet|add', 'Add an exercise', 'btn--neutral', 'plus') + btn('sheet|swap', 'Swap or rest', 'btn--neutral', 'arrow-left-right') };
}
const D_exList = (m) => exList(m, 99).replace(/ xr/g, '');
// each row has a grip; dragging it onto another row calls t.move (engine order tool, TRN-076)
const D_exDrag = (m) => { const rows = D_exList(m).split(/(?=<button )/); return m.live().map((x, i) => `<div class="dragrow" data-id="${esc(x.id)}">${rows[i]}<button type="button" class="grip" data-grip="${esc(x.id)}" aria-label="Drag ${esc(x.name)} to change the order">${ic('grip-vertical')}</button></div>`).join(''); };
export function more(m) {
  // Settings v2: "Training settings" first; the programme start, programme, equipment and circle are its rows (one home each)
  const S = m.state, M = [['settings', 'Training settings', '', 'settings'], ['list', 'Preview the workout', '', 'sheet|workout'], ['arrow-left-right', 'Swap today or rest', '', 'sheet|swap'], ['flame', 'Warm-up', S.warm.filter((w) => w[1]).length + ' of ' + S.warm.length, 'sheet|warm'],
    ['play', 'Guided session', '', 'sheet|guided'], ['activity', 'Log cardio', S.cardio.length ? S.cardio.length + ' today' : '', 'sheet|cardio'], ['disc', 'Plate calculator', '', 'sheet|plates'],
    ['plus', 'Add an exercise', '', 'sheet|add'], ['calendar-days', 'Log another day', S.past ? dfmt(S.date) : '', 'sheet|day'], ['clipboard-check', S.checkin ? 'Edit check-in' : 'Check in', '', 'sheet|checkin'], ['sparkles', 'Insights', '', 'sheet|insights'], ['history', 'History', '', 'tp.page|history'], ['search', 'Exercise library', '', 'sheet|library'], ['wand-sparkles', 'Make me a session', '', 'sheet|gen'], ['timer', 'Quick workout', '', 'sheet|quick'], ['mic', 'Voice logging', '', 'sheet|voice'], ['camera', 'Progress photos', '', 'sheet|photos'], ['file-spreadsheet', 'Import, export and backup', '', 'sheet|csv'], ['link', 'Connect a watch or app', '', 'sheet|connect']];
  return { t: 'Training', sub: S.planName + ' · ' + S.day, b: `<ul class="list grp">${M.map((x) => `<li><button type="button" class="row" data-act="${x[3].startsWith('tp.') ? x[3] : 't.' + x[3]}">${ic(x[0], 'icon--s')}<span class="row-text"><span class="row-title">${x[1]}</span></span>${x[2] ? `<span class="row-trail">${x[2]}</span>` : ''}${ic('chevron-right', 'icon--s')}</button></li>`).join('')}</ul>`,
    f: `<button type="button" class="btn btn--plain btn--block" data-act="tp.page|progress">Open the Training app${ic('chevron-right')}</button>` };
}
export function swap(m, D) {
  const S = m.state, wk = D.week || [];
  // a row previews that day's workout (TRN-034); the arrows swap it into today
  const b = `<p class="wsub" style="font-size:var(--type-subhead-size)">${S.past ? 'Changes ' + dfmt(S.date) + ' only.' : 'Changes today only.'}</p><ul class="list grp">${wk.map((w) => { const off = w.today || w.rest || w.past, title = `<span class="row-title"${w.today ? ' style="font-weight:600;color:var(--color-accent-ink)"' : ''}>${w.short} · ${w.rest ? 'Rest' : esc(w.name)}</span><span class="row-sub">${w.today ? (S.past ? dfmt(w.date) : 'Today') : w.past ? 'Done' : dfmt(w.date)}</span>`;
    return `<li class="row">${w.rest || w.today ? `<span class="row-text">${title}</span>` : `<button type="button" class="row-main" data-act="t.sheet|preview|${w.day}">${title}</button>`}${off ? '' : `<button type="button" class="icon-btn" data-act="t.swap|${w.day}" aria-label="Do ${esc(w.name)} today instead">${ic('arrow-left-right', 'icon--s')}</button>`}</li>`; }).join('')}</ul>`;
  return { t: 'Swap today', sub: S.day + ' · ' + (S.restDay ? 'rest day' : S.planName), b, f: (S.swappedFrom || S.restDay ? btn('plan', 'Back to the plan', 'btn--neutral', 'undo-2') : '') + btn('restday', 'Take a rest day', 'btn--neutral', 'bed') };
}
export function setopt(m, D) {
  const e = m.state.ex[D.so[0]], s = e.sets[D.so[1]], rp = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];
  if (!s) return { t: e.name, sub: '', b: '<p class="wsub">That set was deleted.</p>', f: btn('close', 'Done', 'btn--primary btn--block') };
  const b = `<p class="lh">Type of set</p><div class="chips" role="radiogroup" aria-label="Type of set">${Object.entries(SET_TYPE_NAMES).map(([k, v]) => `<button type="button" class="chip" role="radio" aria-checked="${s.type === k}" data-act="t.settype|${k}">${v}</button>`).join('')}</div>` +
    `<p class="lh">How hard it felt (RPE)</p><div class="chips" role="radiogroup" aria-label="RPE">${rp.map((v) => `<button type="button" class="chip" role="radio" aria-checked="${s.rpe === v}" data-act="t.rpe|${v}">${v}</button>`).join('')}<button type="button" class="chip" role="radio" aria-checked="${!s.rpe}" data-act="t.rpe|0">None</button></div>` + why('Warm-up sets stay out of volume and records. RPE 10 is nothing left, 8 is two reps left.');
  return { t: e.name + ' · set ' + (D.so[1] + 1), sub: 'Type and effort', b, f: (e.sets.length > 1 ? btn('delset|' + D.so[0] + '|' + D.so[1], 'Delete set ' + (D.so[1] + 1), 'btn--neutral', 'trash-2') : '') + btn('close', 'Done', 'btn--primary') };
}
