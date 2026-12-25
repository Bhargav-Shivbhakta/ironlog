// Sheets, part 2: Plates, Add an exercise, Warm-up, Cardio, Guided session, Save now?, Workout finished.
import { demo } from './demos.js';
import { platesPerSide } from '../../engines/training/index.js';
import { plateOpts } from './prefs.js';
import { ic, esc, btn, tk, stepRow, effSeg, mmss, fmtN, dfmt, why } from './html.js';
import { effortName } from './model-view.js';
import { n2 } from './model.js';

export function plates(m, D) {
  const p = D.pl, e = m.curEx(), P = m.prefs ? m.prefs() : null, r = platesPerSide(p.w, p.unit, P ? plateOpts(P, p.unit) : {}), bar = r ? r.bar : p.unit === 'kg' ? 20 : 45, list = r && !r.below ? r.plates : [], big = Math.max(...list, 1);
  const vis = `<div class="plates" aria-hidden="true"><span class="barend"></span>${list.slice().reverse().map((x) => `<i class="${x < 10 ? 'sm' : ''}" style="height:${Math.round(30 + x / Math.max(big, 20) * 60)}px"></i>`).join('')}<span class="collar"></span><span class="barend" style="width:24px"></span></div>`;
  const seg = (act, cur) => ['kg', 'lb'].map((u) => `<button type="button" role="radio" aria-checked="${cur === u}" data-act="t.${act}|${u}">${u}</button>`).join('');
  const note = r && r.below ? `<p class="wsub">That is lighter than the ${bar} ${p.unit} bar.</p>` : r && r.remainder > 0 ? `<p class="wsub">${n2(r.remainder * 2)} ${p.unit} can't be made with ${P && P.plates && P.plates[p.unit] ? 'the plates you have' : 'standard plates'}.</p>` : '';
  return { t: 'Plates', sub: (e ? e.name + ' · ' : '') + 'bar ' + bar + ' ' + p.unit, b: `<div class="f2"><div class="fld"><label for="pl-w">Target weight</label><div class="input-wrap"><input class="input" id="pl-w" inputmode="decimal" autocomplete="off" value="${n2(p.w)}" data-chg="pl|w"><span class="affix">${p.unit}</span></div></div><div class="fld"><span class="l">Unit</span><div class="seg seg--block" role="radiogroup" aria-label="Plate unit">${seg('pl.unit', p.unit)}</div></div></div>${vis}<p class="lh">Each side</p><div class="plate-list" data-plates>${list.length ? list.map((x) => `<span>${n2(x)} ${p.unit}</span>`).join('') : '<span>Just the bar</span>'}</div>${note}<p class="wsub"><a href="#settings?p=training-plates">${ic('settings', 'icon--s')}Your bar and plates</a></p>`, f: '' };
}
const MUSCLES = [['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['legs', 'Legs'], ['core', 'Core'], ['fullbody', 'Full body']];
const segs = (label, act, cur, opts) => `<div class="fld"><span class="l">${label}</span><div class="seg seg--block" role="radiogroup" aria-label="${label}">${opts.map(([v, n]) => `<button type="button" role="radio" aria-checked="${cur === v}" data-act="t.${act}|${v}">${n}</button>`).join('')}</div></div>`;
export function add(m, D) {
  const a = D.add, SUG = ['Lateral raise', 'Dips', 'Push-up', 'Chest press machine'], S = m.state, sec = a.unit === 'sec';
  return { t: 'Add an exercise', sub: S.planName + ' · ' + S.day, b: `<div class="fld"><label for="ad-n">Name</label><input class="input" id="ad-n" autocomplete="off" placeholder="For example, lateral raise" value="${esc(a.name)}" data-chg="add|name"></div><div class="chips" role="group" aria-label="Suggestions">${SUG.map((s) => `<button type="button" class="chip" aria-pressed="${a.name === s}" data-act="t.add.pick|${s}">${s}</button>`).join('')}</div>` +
    `<div class="grp">${stepRow('Sets', '', 'add.step|sets', a.sets, '')}</div>` + segs('Count in', 'add.set|unit', a.unit || 'reps', [['reps', 'Reps'], ['sec', 'Seconds']]) +
    `<div class="f3"><div class="fld"><label for="ad-a">${sec ? 'Seconds' : 'Reps'} from</label><input class="input" id="ad-a" inputmode="numeric" value="${a.rmin}" data-chg="add|rmin"></div><div class="fld"><label for="ad-b">to</label><input class="input" id="ad-b" inputmode="numeric" value="${a.rmax}" data-chg="add|rmax"></div><div class="fld"><label for="ad-w">Weight</label><div class="input-wrap"><input class="input" id="ad-w" inputmode="decimal" placeholder="0" value="${a.w}" data-chg="add|w"><span class="affix">kg</span></div></div></div>` +
    segs('Rest between sets', 'add.rest', a.rest, [60, 90, 120].map((v) => [v, mmss(v)])) + segs('Movement', 'add.set|move', a.move || 'compound', [['compound', 'Compound'], ['isolation', 'Isolation']]) +
    `<div class="fld"><span class="l">Muscle</span><div class="chips" role="radiogroup" aria-label="Muscle">${MUSCLES.map(([v, n]) => `<button type="button" class="chip" role="radio" aria-checked="${a.muscle === v}" data-act="t.add.set|muscle|${v}">${n}</button>`).join('')}</div></div>` +
    `<div class="fld"><label for="ad-t">Target or equipment (optional)</label><input class="input" id="ad-t" autocomplete="off" value="${esc(a.target || '')}" data-chg="add|target"></div>` +
    segs('Keep it', 'add.set|keep', a.keep || 'today', [['today', 'Just today'], ['every', 'Every ' + S.day]]), f: btn('add.save', (a.keep === 'every' ? 'Add every ' + S.day : 'Add to today'), 'btn--primary btn--block', 'plus') };
}
export function warm(m) {
  const S = m.state, wd = S.warm.filter((w) => w[1]).length, e = m.curEx ? m.curEx() : null, R = e && m.warmRamp ? m.warmRamp() : [];
  const sets = R.length ? `<p class="lh">Warm-up sets for ${esc(e.name)}</p>` + rampList(e, R) + btn('warmsets.add', 'Add ' + R.length + ' warm-up ' + (R.length === 1 ? 'set' : 'sets'), 'btn--secondary btn--block', 'plus') : '';
  return { t: 'Warm-up', sub: wd + ' of ' + S.warm.length + ' done', b: `<div class="grp" style="padding:0 6px 0 14px">${S.warm.map((w, i) => `<div class="wl${w[1] ? ' done' : ''}"><span class="t">${esc(w[0])}</span>${tk('warm|' + i, w[1], w[0])}</div>`).join('')}</div>` + sets, f: btn('close', 'Done', 'btn--primary btn--block') };
}
const field = (id, label, val, chg, extra) => `<div class="fld"><label for="${id}">${label}</label><input class="input" id="${id}" autocomplete="off" value="${esc(val ?? '')}" data-chg="${chg}" ${extra || ''}></div>`;
// what the watch said about a saved session (TRN-105)
const extraOf = (c) => [c.distance && c.distance + ' km', c.elevation && c.elevation + ' m up', c.avgPace, c.avgHr && c.avgHr + ' bpm', c.totalCal && c.totalCal + ' kcal total', c.activeCal && c.activeCal + ' active', c.effort && effortName(c.effort), c.notes].filter(Boolean).join(' · ');
export function cardio(m, D) {
  const d = D.cd, S = m.state, MS = ['Treadmill', 'Outdoor walk', 'Outdoor run', 'Cycle', 'Rowing', 'Stairmaster'], est = m.cardioEst(d);
  let b = `<div class="chips" role="radiogroup" aria-label="Machine">${MS.map((x) => `<button type="button" class="chip" role="radio" aria-checked="${d.m === x}" data-act="t.cd.m|${x}">${x}</button>`).join('')}</div>`;
  b += `<div class="f3"><div class="fld"><label for="cd-mi">Minutes</label><input class="input" id="cd-mi" inputmode="numeric" value="${d.min}" data-chg="cd|min"></div><div class="fld"><label for="cd-sp">Speed km/h</label><input class="input" id="cd-sp" inputmode="decimal" value="${d.spd}" data-chg="cd|spd"></div><div class="fld"><label for="cd-in">Incline %</label><input class="input" id="cd-in" inputmode="decimal" value="${d.inc}" data-chg="cd|inc"></div></div>`;
  b += d.splits.map((s, i) => `<div class="f3" style="grid-template-columns:repeat(3,minmax(0,1fr)) 44px;align-items:end"><div class="fld"><label>Split ${i + 1} from min</label><input class="input" inputmode="numeric" value="${s[0]}" data-chg="cd.s|${i}|0"></div><div class="fld"><label>Speed</label><input class="input" inputmode="decimal" value="${s[1]}" data-chg="cd.s|${i}|1"></div><div class="fld"><label>Incline</label><input class="input" inputmode="decimal" value="${s[2]}" data-chg="cd.s|${i}|2"></div><button type="button" class="icon-btn" data-act="t.cd.rms|${i}" aria-label="Remove split ${i + 1}" style="margin-bottom:2px">${ic('x', 'icon--s')}</button></div>`).join('');
  b += `<div class="wrow2" style="flex-wrap:wrap">${btn('cd.split', 'Speed or incline changed', 'btn--neutral', 'plus')}${btn('cd.watch', d.watch ? 'Hide watch details' : 'Watch details', 'btn--plain', 'watch')}</div>`;
  if (d.watch) b += `<div class="f3">${field('cd-di', 'Distance km', d.dist, 'cd|dist', 'inputmode="decimal" placeholder="1.8"')}${field('cd-el', 'Elevation m', d.elev, 'cd|elev', 'inputmode="numeric" placeholder="90"')}${field('cd-pa', 'Avg pace', d.pace, 'cd|pace', 'placeholder="11:30 /km"')}${field('cd-kc', 'Active kcal', d.kcal, 'cd|kcal', `inputmode="numeric" placeholder="${est.kcal}"`)}${field('cd-tc', 'Total kcal', d.total, 'cd|total', 'inputmode="numeric"')}${field('cd-hr', 'Heart rate', d.hr, 'cd|hr', 'inputmode="numeric" placeholder="128"')}</div>` +
    `<div class="fld"><span class="l">Effort</span>${effSeg('cd.eff', d.eff).replace('class="seg"', 'class="seg seg--block"')}</div>`;
  b += field('cd-no', 'Notes', d.notes, 'cd|notes');
  b += `<p class="tip" style="padding:0">${ic('flame')}<span>About <b data-kcal>${fmtN(est.kcal)} kcal</b> and <b>${fmtN(est.steps)} steps</b></span></p>`;
  if ((S.devices || []).length) b += `<p class="lh">From your devices</p><ul class="list grp">${S.devices.map((w) => `<li class="row">${ic('activity', 'icon--s')}<span class="row-text"><span class="row-title">${esc(w.source)}</span><span class="row-sub">${w.minutes} min${w.kcal ? ' · ' + w.kcal + ' kcal' : ''}</span></span></li>`).join('')}</ul>`;
  if (S.periodNote) b += `<p class="tip" style="padding:0">${ic('info')}<span>Period plan: ${esc(S.periodNote)}</span></p>`;
  if (S.cool) b += `<p class="tip" style="padding:0">${ic('info')}<span>Cool-down: <b>${esc(S.cool.text)}</b>${S.cool.note ? ' ' + esc(S.cool.note) : ''}</span></p>`;
  if (S.cardio.length) b += `<p class="lh">${S.past ? dfmt(S.date) : 'Today'}</p><ul class="list grp">${S.cardio.map((c, i) => `<li class="row">${ic('activity', 'icon--s')}<span class="row-text"><span class="row-title">${esc(c.machine)}</span><span class="row-sub">${c.duration} min${c.speed ? ' · ' + c.speed + ' km/h' : ''}${c.incline ? ' · ' + c.incline + ' %' : ''}${c.segments ? ' · ' + (c.segments.length - 1) + ' split' : ''}${extraOf(c) ? ' · ' + esc(extraOf(c)) : ''}</span></span><button type="button" class="icon-btn" data-act="t.cd.rm|${i}" aria-label="Remove ${esc(c.machine)} session">${ic('trash-2')}</button></li>`).join('')}</ul>`;
  // steps: what cardio already counted and what is left of the day's total (TRN-106)
  const st = S.steps;
  if (st && (st.cardioSteps || (S.checkin && S.checkin.steps))) b += `<p class="lh">Steps breakdown</p><ul class="list grp">${[['In cardio', fmtN(st.cardioSteps)], ['Rest of the day', S.checkin && S.checkin.steps ? fmtN(st.remaining) : 'Add in check-in'], ['Active kcal', fmtN(st.grand)]].map((x) => `<li class="row"><span class="row-text"><span class="row-title">${x[0]}</span></span><span class="row-trail">${x[1]}</span></li>`).join('')}</ul>`;
  return { t: 'Cardio', sub: S.day + ' · ' + S.cardio.length + ' session' + (S.cardio.length === 1 ? '' : 's') + ' so far', b, f: btn('cd.save', 'Save cardio', 'btn--primary btn--block', 'check') };
}
export function guided(m, D = {}) {
  const S = m.state, f = m.guided(), L = m.live(), ex = f.e; let b = '';
  if (!ex) return { t: 'Guided session', b: '<p>Nothing left to log.</p>', f: '' };
  const si = ex.sets.indexOf(f.s), last = ex.last[si], el = S.startedAt ? Math.max(0, Math.round((Date.now() - S.startedAt) / 1000)) : 0, step = ex.unit === 'kg' ? 2.5 : 5, sec = ex.repUnit === 'sec';
  b += `<div class="fl-top"><span>Exercise ${L.indexOf(ex) + 1} of ${L.length}</span><span class="grow"></span><span>${ic('clock', 'icon--s')} <span data-el>${mmss(el)}</span></span></div>`;
  const fig = demo(ex.name, 132); if (fig) b += `<div class="trdemo-box fl-demo">${fig}</div>`;          // how it moves (demos.js)
  b += `<h4 class="fl-name">${esc(ex.name)}</h4><p class="fl-sub">${f.s ? 'Set ' + (si + 1) + ' of ' + ex.sets.length + (last ? ' · last time ' + n2(last[0]) + ' × ' + last[1] : '') : 'All sets logged'}</p>`;
  if (!m.anyDone() && S.overlap && S.overlap.length) b += `<p class="tip" style="padding:0">${ic('info')}<span>You trained ${esc(S.overlap.join(' and '))} yesterday too.</span></p>`;
  if (S.rest.on) b += `<div class="fl-rest" role="group" aria-label="Rest"><span class="wsub">Rest</span><b data-rest>${mmss(m.restLeft())}</b><div class="wrow2">${btn('rest.minus', '−15 s', 'btn--neutral')}${btn('rest.add', '+15 s', 'btn--neutral')}${btn('rest.skip', 'Skip', 'btn--neutral')}</div></div>`;
  if (f.s) {
    b += `<div class="seg seg--block" role="radiogroup" aria-label="Unit">${['kg', 'lb'].map((u) => `<button type="button" role="radio" aria-checked="${ex.unit === u}" data-act="t.unit|${u}">${u}</button>`).join('')}</div>`;
    b += `<div class="fl-num"><button type="button" data-act="t.fl.w|-1" aria-label="Weight down ${step}">−${step}</button><div><input class="fl-in" inputmode="decimal" autocomplete="off" aria-label="Weight, ${ex.unit}" value="${f.w === '' ? '' : n2(f.w)}" data-chg="fl|w"><span>${ex.unit}</span></div><button type="button" data-act="t.fl.w|1" aria-label="Weight up ${step}">+${step}</button></div>`;
    b += `<div class="fl-num"><button type="button" data-act="t.fl.r|-1" aria-label="One ${sec ? 'second' : 'rep'} less">−1</button><div><input class="fl-in" inputmode="numeric" autocomplete="off" aria-label="${sec ? 'Seconds' : 'Reps'}" value="${f.r}" data-chg="fl|r"><span>${sec ? 'seconds' : 'reps'}</span></div><button type="button" data-act="t.fl.r|1" aria-label="One ${sec ? 'second' : 'rep'} more">+1</button></div>`;
    b += effSeg('fl.e', f.eff).replace('class="seg"', 'class="seg seg--block"') + btn('fl.log', 'Log set ' + (si + 1), 'btn--primary btn--block fl-big', 'check');
  }
  b += `<div class="fl-nav">${f.s ? btn('fl.clear', 'Clear', 'btn--neutral', 'x') : ''}${btn('fl.add', 'Add a set', 'btn--neutral', 'plus')}</div>`;
  b += `<div class="fl-nav">${btn('fl.prev', 'Previous', 'btn--neutral', 'chevron-left')}${L.indexOf(ex) < L.length - 1 ? btn('fl.next', 'Next exercise', 'btn--neutral') : btn('save', 'Finish', 'btn--primary', 'check')}</div>`;
  if (!S.past && !S.saved) b += btn('fl.end', 'End session', 'btn--plain btn--block', 'x') + (D.wake ? `<p class="wsub" role="status" style="text-align:center">${D.wake}</p>` : '');
  return { t: 'Guided session', sub: S.planName, b, f: '' };
}
export function confirm(m) {
  const miss = []; let half = 0;
  m.live().forEach((x) => { if (x.skip) return; const k = x.sets.filter((s) => !s.d).length; if (k) miss.push([x.name, k]); half += x.sets.filter((s) => !s.d && s.r > 0).length; });
  const tot = miss.reduce((a, x) => a + x[1], 0);
  return { t: 'Save now?', sub: tot + ' set' + (tot === 1 ? '' : 's') + ' not logged', b: `<div class="warnbox">${ic('triangle-alert')}<span>Unticked sets are not saved.${half ? ' ' + half + ' with reps typed: tick to keep.' : ''}</span></div><ul class="list grp">${miss.map((x) => `<li class="row"><span class="row-text"><span class="row-title">${esc(x[0])}</span></span><span class="row-trail">${x[1]} left</span></li>`).join('')}</ul>`, f: btn('close', 'Keep logging', 'btn--neutral') + btn('save.force', 'Save anyway', 'btn--primary') };
}
export function finished(m) {
  const S = m.state, P = m.prs(), mins = Math.max(1, Math.round((S.dur || (S.startedAt ? (Date.now() - S.startedAt) / 1000 : 0)) / 60));
  let b = `<div class="stats"><div class="stat"><b>${mins} min</b><span>Time</span></div><div class="stat"><b>${m.setsDone()[0]}</b><span>Sets</span></div><div class="stat"><b>${fmtN(m.vol())}</b><span>kg lifted</span></div><div class="stat"><b>${P.length}</b><span>New bests</span></div></div>`;
  if (P.length) b += `<p class="lh">New bests</p><ul class="list grp">${P.map((q) => `<li class="row">${ic('trophy', 'icon--s')}<span class="row-text"><span class="row-title">${esc(q[0].name)}</span></span><span class="row-trail">${n2(q[1].w)} ${q[0].unit} × ${q[1].r}</span></li>`).join('')}</ul>`;
  if (S.cool) b += `<p class="tip" style="padding:0">${ic('info')}<span>Cool-down: <b>${esc(S.cool.text)}</b></span></p>`;
  b += `<p class="lh">Next time</p><div class="grp">${m.tips().map((t) => `<p class="tip">${ic('target')}<span><b>${esc(t[0].name)}.</b> ${t[1]}</span></p>`).join('')}</div>`;
  return { t: S.saved ? S.planName + ' done' : 'Summary so far', sub: S.day + (S.savedAt ? ' · saved at ' + S.savedAt : ''), b, f: btn('share|day', 'Share a picture', 'btn--neutral btn--block', 'share') + btn('close', 'Done', 'btn--primary btn--block') };
}

export function target(m, D) {
  const g = (m.state.goals.find((x) => x[4] === D.tg) || []), name = g[0] || D.tg;
  return { t: name + ' target', sub: 'Changes the goal bar and ring', b: `<div class="fld"><label for="tg-v">${esc(name)} per ${g[1] === 'this week' ? 'week' : 'day'}</label><div class="input-wrap"><input class="input" id="tg-v" inputmode="decimal" autocomplete="off" value="${g[3] || ''}" data-chg="tg"></div></div>`, f: btn('tg.save', 'Save target', 'btn--primary btn--block', 'check') };
}
export function start(m, D) {
  const i = D.start || {};
  return { t: 'Programme start date', sub: 'Moves every phase by the same number of days', b: `<p class="wsub">${i.start ? dfmt(i.start, true) + ' to ' + dfmt(i.end, true) : ''}${i.edited ? ' · was ' + dfmt(i.orig, true) : ''}</p><div class="fld"><label for="st-d">New start date</label><input class="input" id="st-d" type="date" value="${esc(i.pick || i.start || '')}" data-chg="st"></div>`,
    f: btn('st.save', 'Move the start', 'btn--primary btn--block', 'check') + (i.edited ? btn('st.reset', 'Back to ' + dfmt(i.orig, true), 'btn--neutral btn--block', 'undo-2') : '') };
}

// Warm-up sets (rating 2026-12-23, Strong's warm-up calculator): the ramp up to the current exercise's working weight with the plates for each side (warm() above shows it)
const rampList = (e, R) => { const work = (e.sets.find((s) => s.type !== 'warmup') || {}).w, side = (p) => (!p ? '' : p.below || !p.plates.length ? 'Bar only' : p.plates.map(n2).join(' + ') + ' ' + e.unit + ' a side');
  return `<ul class="list grp">${R.map((x) => `<li class="row"><span class="row-text"><span class="row-title">${n2(x.weight)} ${e.unit} × ${x.reps}</span><span class="row-sub">${[x.pct == null ? 'Empty bar' : x.pct + '% of ' + n2(work) + ' ' + e.unit, side(x.plates)].filter(Boolean).join(' · ')}</span></span></li>`).join('')}</ul>`; };
