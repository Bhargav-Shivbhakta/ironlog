// Training laptop page, Today and one exercise (design/laptop-pages-b.html: training-today, training-detail). Three columns: the day's plan and exercises,
// the open exercise with its sets and the rest timer, and the check-in, goals and week. Every control is the widget's own data-act (t.*), so a tap here does
// exactly what the same tap does in the widget and its sheets; the page redraws when the widget does.
import { ic, esc, btn, ib, seg, chip, tile, tk, bar, gr, gl, gh2, st, ring, lineCh, num, fmtN, empty } from './laptop-kit.js';
import { mmss } from './html-core.js';
import { n2, wdDayMon, nice, exerciseHistory } from './laptop-data.js';
import { demo } from './demos.js';

const dots = (e) => `<span class="dots" role="img" aria-label="${e.sets.filter((s) => s.d).length} of ${e.sets.length} sets done">${e.sets.map((s) => `<i class="${s.d ? 'on' : ''}"></i>`).join('')}</span>`;
const effort = (s) => (s.rpe ? 'RPE ' + s.rpe : s.e || '');
const TYPE = { warmup: 'Warm-up', drop: 'Drop set', failure: 'To failure' };

function exList(m) {
  const S = m.state, cur = m.curEx();
  return gl(m.live().map((e) => { const i = S.ex.indexOf(e);
    return gr({ act: 't.jump|' + i, x: e === cur ? 'on' : '', cur: e === cur, t: esc(e.name), s: `${e.sets.length} × ${e.rr[0]}–${e.rr[1]}${e.sets[0] && e.sets[0].w ? ', ' + n2(e.sets[0].w) + ' ' + e.unit : ''}${e.skip ? ', skipped' : ''}`, trail: dots(e), label: `${e.name}, ${e.sets.filter((s) => s.d).length} of ${e.sets.length} sets done` }); }), 'exl');
}
function left(m, X) {
  const S = m.state, wd = S.warm.filter((w) => w[1]).length, sched = S.sched || {};
  const head = `<div class="h2">${esc(S.planName)}</div><div class="sub" style="margin:2px 0 14px">${esc(X.when)}</div>`;
  if (S.restDay) return head + gl([gr({ act: 't.plan', icon: 'undo-2', t: 'Back to the plan', s: S.swappedFrom ? 'Swapped from ' + esc(S.swappedFrom) : 'Today is a rest day', cv: 1 })], 'ico');
  const cardio = [...(sched.cardio ? [gr({ act: 't.sheet|cardio', icon: 'footprints', t: esc(sched.cardio), s: 'Planned', cv: 1 })] : []),
    ...S.cardio.map((c) => gr({ act: 't.sheet|cardio', icon: 'activity', t: esc(c.machine || 'Cardio'), s: (c.duration || 0) + ' min, logged', cv: 1 })),
    gr({ act: 't.sheet|add', lead: `<span class="ai" style="display:flex">${ic('plus')}</span>`, t: '<span class="ai">Add exercise or cardio</span>' })];
  return head + gl([gr({ act: 't.sheet|warm', icon: 'list-checks', t: 'Warm-up', s: `${wd} of ${S.warm.length} done`, cv: 1 })], 'ico') +
    gh2('Exercises', 'margin-top:16px') + exList(m) + gh2('Cardio', 'margin-top:16px') + gl(cardio, 'ico');
}
function setRows(m, e) {
  const S = m.state, x = S.ex.indexOf(e), cur = m.nextSet(e), ci = cur ? e.sets.indexOf(cur) : -1, reps = e.repUnit === 'sec' ? 'Seconds' : 'Reps';
  return e.sets.map((s, i) => { const last = e.last[i], d = s.d;
    const w = `<input class="fld${i === ci ? ' cur' : ''}${d ? ' done' : ''}" inputmode="decimal" autocomplete="off" value="${n2(s.w)}" data-chg="w|${x}|${i}" aria-label="Weight in ${e.unit}, set ${i + 1}">`;
    const r = `<input class="fld${d ? ' done' : ''}" inputmode="numeric" autocomplete="off" value="${s.r || ''}" placeholder="${last ? last[1] : e.prog.reps || e.rr[1]}" data-chg="r|${x}|${i}" aria-label="${reps}, set ${i + 1}">`;
    const eff = d && effort(s) ? `<button type="button" class="chip" data-act="t.sheet|setopt|${x}|${i}" aria-label="Set ${i + 1} options: ${esc(effort(s))}">${esc(effort(s))}</button>` : `<button type="button" class="dd" data-act="t.sheet|setopt|${x}|${i}" aria-label="Effort and options, set ${i + 1}">${esc(effort(s) || 'Effort')}${ic('chevron-down')}</button>`;
    return `<tr class="${i === ci ? 'cur' : ''}"><td><button type="button" class="sn" data-act="t.sheet|setopt|${x}|${i}" aria-label="Set ${i + 1} options${TYPE[s.type] ? ', ' + TYPE[s.type] : ''}">${i + 1}${TYPE[s.type] ? `<small>${TYPE[s.type]}</small>` : ''}</button></td><td class="mut">${last ? n2(last[0]) + ' × ' + last[1] : 'New'}</td><td>${w}</td><td>${r}${s.pr ? ` <span class="pr" style="margin-left:6px">${ic('trophy')}Record</span>` : ''}</td><td>${eff}</td><td class="r">${tk('t.tick|' + x + '|' + i, d, 'Set ' + (i + 1) + ' done')}</td></tr>`; }).join('');
}
function centre(m, X) {
  const S = m.state, e = m.curEx();
  if (S.restDay) return `<section aria-label="Rest day">${empty('moon', 'Rest day', S.swappedFrom ? 'Swapped from ' + esc(S.swappedFrom) + '. A walk and a stretch are enough.' : 'Recovery is training too. A walk and a stretch are enough.', btn('t.plan', 'Back to the plan', 'pri', '', ' l') + btn('t.sheet|cardio', 'Log cardio', 'sec', 'activity', ' l'))}</section>`;
  if (S.saved) return `<section aria-label="Workout saved"><div class="h2" style="font-size:var(--type-title-1-size);line-height:var(--type-title-1-line)">${esc(S.planName)} saved</div><div class="sub">${S.savedAt ? 'At ' + S.savedAt + ', ' : ''}${m.setsDone()[0]} sets, ${fmtN(m.vol())} kg, ${m.prs().length} new ${m.prs().length === 1 ? 'best' : 'bests'}</div>` +
    `<div class="hr" style="margin-top:16px">${btn('t.sheet|finished', 'Summary', 'pri', '', ' l')}${btn('t.sheet|cardio', 'Log cardio', 'sec', 'activity', ' l')}</div></section>`;
  if (!e) return `<section aria-label="No exercises">${empty('dumbbell', m.live().length ? 'No exercises left today' : 'No workout planned today', 'Add one, or pick another day.', btn('t.sheet|add', 'Add exercise', 'pri', 'plus', ' l') + btn('t.sheet|swap', 'Swap today', 'sec', 'replace', ' l'))}</section>`;
  const x = S.ex.indexOf(e), s = m.nextSet(e), restHere = S.rest.on && S.rest.ex === x;
  const rest = restHere ? (() => { const left = m.restLeft(), tot = S.rest.total || e.rest; return `<div class="rest" role="group" aria-label="Rest timer" style="margin:18px 0 6px">${ring(tot ? 100 * (1 - left / tot) : 0, 44, 5)}<div><div class="mn" data-rest>${mmss(left)}</div><div class="s13" style="color:var(--ink2)">Rest after set ${S.rest.set + 1}. Suggested ${mmss(tot)}.</div></div><div class="sp-a hr">${btn('t.rest.add', '+15 s')}${btn('t.rest.skip', 'Skip rest')}</div></div>`; })() : '';
  const sup = S.ex.slice(x + 1).find((y) => !y.removed);
  return `<section aria-label="${esc(e.name)}"><div class="hr exh" style="align-items:flex-start"><div style="min-width:0"><button type="button" class="h2 lnk" data-tl="detail|${x}" style="font-size:var(--type-title-1-size);line-height:var(--type-title-1-line)">${esc(e.name)}</button><div class="sub">${esc(X.about(e))}</div></div>` +
    `<div class="sp-a hr">${seg([['t.unit|kg', 'kg', e.unit === 'kg'], ['t.unit|lb', 'lb', e.unit === 'lb']], 'Unit for ' + e.name)}${ib('t.same', 'copy-plus', 'Same as last time')}${ib('t.skip', 'skip-forward', 'Skip ' + e.name + ' today')}${ib('t.sheet|pick', 'replace', 'Swap exercise')}${ib('info|' + x, 'info', 'About this exercise')}${ib('t.sheet|workout', 'ellipsis', 'Exercise options')}</div></div>` + rest +
    `<table class="tb setr" style="margin-top:14px"><thead><tr><th>Set</th><th>Last time</th><th>${e.unit}</th><th>${e.repUnit === 'sec' ? 'Seconds' : 'Reps'}</th><th>Effort</th><th class="r">Done</th></tr></thead><tbody>${setRows(m, e)}</tbody></table>` +
    `<div class="hr setbar" style="margin-top:12px;flex-wrap:wrap">${btn('t.addset', 'Add set', 'pl', 'plus')}${ib('t.rmset', 'minus', 'Remove a set', '', e.sets.length > 1 ? '' : ' disabled')}${btn('t.sheet|plates', 'Plates', 'pl', 'calculator')}${sup && e.supersetId == null ? btn('t.superset|' + x, 'Superset with next', 'pl', 'layers') : ''}<span class="sp-a"></span>${s ? btn('t.logset', 'Log set ' + (e.sets.indexOf(s) + 1), 'pri', '', ' l') : btn('t.save', 'Save workout', 'pri', 'check', ' l')}</div>` +
    (e.prog && e.prog.reason ? `<div class="cd tight" style="margin-top:20px;display:flex;gap:12px;align-items:center">${ic('lightbulb')}<div class="tx s14" style="flex:1">${esc(e.prog.reason)}</div></div>` : '') + '</section>';
}
function right(m, X) {
  const S = m.state, c = S.checkin, rd = m.readiness();
  const ck = c ? `<div class="cd"><div class="hr">${tile('gauge')}<div><div style="font-size:var(--type-headline-size);font-weight:600">${esc(rd.lab === 'Ready' ? 'Ready to train' : rd.lab)}</div><div class="s13">Readiness ${rd.sc} of 100</div></div></div>` +
      `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px">${[[c.sleep != null ? n2(c.sleep) + ' h' : '–', 'Sleep'], [c.energy != null ? c.energy : '–', 'Energy'], [c.knee != null ? c.knee : '–', 'Soreness']].map(([v, l]) => `<div><div style="font-size:var(--type-title-3-size);font-weight:600">${v}</div><div class="s13">${l}</div></div>`).join('')}</div>` +
      `<div style="margin-top:14px" class="hr">${btn('t.sheet|checkin', 'Change check-in', 'sec', '', ' wide')}${ib('t.sheet|ready', 'chevron-right', 'Readiness reasons, goals and streaks')}</div></div>`
    : `<div class="cd"><div class="hr">${tile('clipboard-check')}<div><div style="font-size:var(--type-headline-size);font-weight:600">Not checked in</div></div></div><div style="margin-top:14px">${btn('t.sheet|checkin', 'Check in', 'pri', '', ' wide')}</div></div>`;
  const goals = (S.goals || []).map((g) => gr({ t: esc(g[0]), s: `${fmtN(g[2])} of ${fmtN(g[3])}${g[1] && g[1] !== 'this week' ? ' ' + g[1] : g[1] ? ' ' + g[1] : ''}`, x: 's', trail: `<div style="width:70px">${bar(g[3] ? (100 * g[2]) / g[3] : 0)}</div>` }));
  const week = X.week.map((d) => { const done = X.lifted.has(d.date); return `<div title="${esc(d.day + ': ' + (d.rest ? 'rest' : d.name))}">${d.short[0]}<i class="${done ? 'd' : d.today ? 't' : ''}" role="img" aria-label="${esc(d.day + (done ? ', trained' : d.today ? ', today' : d.rest ? ', rest' : ''))}">${done ? ic('check') : ''}</i></div>`; }).join('');
  const streak = S.streak ? `<div class="s13" style="margin-top:10px">${ic('flame')} ${S.streak[0]} days in a row${S.streak[1] != null && S.partner ? ', ' + esc(S.partner) + ' ' + S.streak[1] : ''}</div>` : '';
  return `<aside class="stack" style="gap:20px" aria-label="Check-in and goals">${ck}<div>${st('Today’s goals', '', ib('t.sheet|ready', 'pencil', 'Edit targets', 'sp-a'))}${goals.length ? gl(goals) : '<p class="s13">Goals show after the first check-in.</p>'}</div>` +
    `<div>${st('This week')}<div class="wk7">${week}</div>${streak}</div></aside>`;
}
export function today(m, X) {
  return `<div class="cols c3" style="grid-template-columns:280px minmax(0,1fr) 264px;gap:28px"><div>${left(m, X)}</div>${centre(m, X)}${right(m, X)}</div>`;
}
export const todayTools = (m, X) => {
  const S = m.state, prev = X.prevDay, nextOk = S.past;
  const dn = `<div class="dn">${ib('t.day.open|' + prev, 'chevron-left', 'Previous day')}<b>${esc(S.past ? wdDayMon(S.date) : 'Today, ' + wdDayMon(S.date))}</b>${nextOk ? ib('t.day.today', 'chevron-right', 'Back to today') : ib('', 'chevron-right', 'Next day', '', ' disabled')}</div>`;
  const go = S.saved ? btn('t.sheet|finished', 'Summary', 'pri', 'check', ' l') : S.restDay ? btn('t.sheet|cardio', 'Log cardio', 'pri', 'activity', ' l') : btn('t.sheet|guided', S.guided ? 'Resume guided session' : 'Start guided session', 'pri', 'play', ' l');
  return dn + go;
};
// the library's how-to, cut after the last whole sentence that fits (the exercise sheet has all of it)
const shortHow = (t) => { t = String(t); if (t.length <= 420) return t; const cut = t.slice(0, 420), end = cut.lastIndexOf('. '); return end > 120 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…'; };
// one exercise: its best lifts and every session (training-detail)
export function detail(m, X, x) {
  const S = m.state, e = S.ex[x]; if (!e) return '<p class="sub">This exercise is not in today’s list any more.</p>';
  const h = exerciseHistory(X.rows, S.date, e), u = e.unit, lib = X.lib ? X.lib.match(e.name) : null;
  const head = `<div class="h2" style="font-size:var(--type-title-1-size);line-height:var(--type-title-1-line)">${esc(e.name)}</div><div class="sub" style="margin:4px 0 18px">${esc(X.about(e))}</div>`;
  const nums = `<div class="hr" style="gap:40px;flex-wrap:wrap"><div><div class="hn">${h.now != null ? num(h.now) : '–'}<small>${u}</small></div><div class="s13">Estimated best single</div></div><div><div class="mn">${h.bestSet ? esc(h.bestSet.text) : '–'}</div><div class="s13">Best set this month${h.bestSet ? ', ' + esc(nice(h.bestSet.date, S.date)) : ''}</div></div><div><div class="mn">${h.change > 0 ? '+' : ''}${num(h.change)} ${u}</div><div class="s13">In 12 weeks</div></div></div>`;
  const lo = h.series.length ? Math.floor(Math.min(...h.series) / 5) * 5 : 0, hi = h.series.length ? Math.ceil(Math.max(...h.series) / 5) * 5 : 10;
  const chart = h.series.length > 1 ? `<div style="margin-top:22px">${lineCh(h.series, { h: 180, w: 740, min: lo, max: hi === lo ? hi + 5 : hi, grid: [lo, (lo + hi) / 2, hi], gfmt: (g) => num(g) + ' ' + u, labels: ['12 weeks ago', 'Today'], area: 1, label: 'Estimated best single, 12 weeks' })}</div>` : '<p class="s13" style="margin-top:22px">The chart shows after two sessions.</p>';
  const list = gl(h.list.slice(0, 12).map((q) => gr({ t: esc(nice(q.date, S.date)), s: esc(q.text), trail: h.best != null && q.v === h.best ? `<span class="pr">${ic('trophy')}Best</span>` : '' })));
  const how = lib ? lib.how : null;
  const fig = demo(e.name, 220);
  const side = `<aside class="stack">${fig ? `<div class="insp trdemo-box" style="padding:12px">${fig}</div>` : ''}${how ? `<div class="insp"><div class="st" style="font-size:var(--type-subhead-size)">How to do it</div><p class="s14" style="margin:0;color:var(--ink2);line-height:var(--type-subhead-line)">${esc(shortHow(how))}</p></div>` : ''}` +
    gl([gr({ icon: 'dumbbell', t: 'Equipment', v: esc(e.equip || 'Not set') }), gr({ icon: 'timer', t: 'Rest', v: mmss(e.rest) }), gr({ icon: 'scale', t: 'Unit', trail: seg([['t.unit|kg', 'kg', u === 'kg'], ['t.unit|lb', 'lb', u === 'lb']], 'Unit') }), gr({ icon: 'target', t: 'Rep range', v: `${e.rr[0]} to ${e.rr[1]}` }), gr({ icon: 'list-ordered', t: 'Sets', v: e.sets.length })], 'ico') +
    gl([gr({ act: 't.remove', icon: 'eye-off', t: 'Hide from today only' }), gr({ act: 't.remove.good', icon: 'trash-2', x: 'danger', t: `Remove from ${esc(S.day)}s for good` })], 'ico') + '</aside>';
  return `<div class="cols" style="grid-template-columns:minmax(0,1fr) 360px"><div>${head}${nums}${chart}${st('Sessions', '', '').replace('class="st"', 'class="st" style="margin-top:22px"')}${list}</div>${side}</div>`;
}
export const detailTools = (x) => `${btn('t.sheet|pick', 'Swap', 'sec', 'replace')}${btn('t.sheet|library', 'Library', 'sec', 'book-open')}${ib('t.sheet|workout', 'ellipsis', 'Exercise options')}`;
