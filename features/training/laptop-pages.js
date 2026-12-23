// Training laptop page, the other tabs (design/laptop-pages-b.html): Progress (Training, Body and Food views), History (sessions by week with the selected
// session on the right), Programme (phases, the week, the selected day), the empty start and Ready programmes. Pure drawing from what laptop.js read.
// Controls: the widget's data-act (t.*), the app pages' (tp.*), or data-tl for what only this page does (which view, which row is selected).
import { ic, esc, btn, ib, seg, chip, chips, tile, bar, gr, gl, gh2, st, bars, lineCh, spark, empty, num, fmtN } from './laptop-kit.js';
import { weeklyVolume, liftTrends, records, session, weekGroups, phaseBar, minutesOf, dayMon, nice, longDate, wdDayMon } from './laptop-data.js';
import { KITS, GOALS } from '../../engines/training/programmes.js';
import { inlineEdit } from './pages-history.js';
import { timeText } from '../../core/ui/time-text.js';

const RANGE = [['4w', '4 weeks', 28], ['12w', '12 weeks', 84], ['1y', '1 year', 365]];
export const rangeDays = (U) => (RANGE.find((r) => r[0] === U.range) || RANGE[1])[2];
export const progressTools = (U) => seg([['show|training', 'Training', U.show === 'training'], ['show|body', 'Body', U.show === 'body'], ['show|food', 'Food', U.show === 'food']], 'What to show') +
  seg(RANGE.map(([k, l]) => ['range|' + k, l, U.range === k]), 'Range');

// ---- Progress: Training ----
function trainingView(m, X, U) {
  const today = m.state.date, days = rangeDays(U), weeks = Math.max(4, Math.min(52, Math.round(days / 7)));
  const vol = weeklyVolume(X.rows, today, weeks, X.units), now = vol[vol.length - 1].kg, prev = vol[vol.length - 2] ? vol[vol.length - 2].kg : 0;
  const avg = Math.round(vol.slice(0, -1).reduce((a, x) => a + x.kg, 0) / Math.max(1, vol.length - 1)), mx = Math.max(...vol.map((x) => x.kg));
  const lab = vol.map((x, i) => (i === vol.length - 1 ? 'This week' : i % Math.max(1, Math.round(vol.length / 4)) === 0 ? dayMon(x.week) : ''));
  const light = vol.findIndex((x, i) => i > 0 && i < vol.length - 1 && x.kg > 0 && x.kg < 0.65 * avg);
  const chg = prev ? Math.round(((now - prev) / prev) * 100) : null;
  const lifts = liftTrends(X.rows, today, days, 4, X.units).map((l) => gr({ act: 'full|progress', label: esc(l.name) + ': the strength chart', t: esc(l.name), s: `${l.change > 0 ? '+' : ''}${num(l.change)} ${l.unit} in ${RANGE.find((r) => r[2] === days)[1]}`, trail: `${spark(l.series)}<span class="v k" style="width:76px;text-align:right">${num(l.now)} ${l.unit}</span>`, cv: 1 }));
  const rec = records(X.rows, today, 30).map((r) => gr({ lead: tile('trophy'), t: esc(r.name), s: esc(r.set), v: esc(nice(r.date, today)) }));
  const adv = (X.cards || []).slice(0, 3).map((c) => gr({ t: esc(c.label || c.title || ''), s: esc(c.headline || ''), trail: btn('t.sheet|insights', 'Why?', 'pl', '', '', ` aria-label="Why? ${esc(c.label || '')}"`) }));
  const totals = X.an ? `<div class="kv3">${[[fmtN(X.an.totals.workouts), 'workouts'], [fmtN(X.an.totals.sets), 'sets'], [fmtN(X.an.totals.days), 'check-ins']].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>` : '';
  return `<div class="cols" style="grid-template-columns:minmax(0,1fr) 360px"><div>` +
    `<div class="hn">${fmtN(now)}<small>kg lifted this week</small></div><div class="sub" style="margin-top:4px">${chg == null ? 'Nothing lifted last week' : `${Math.abs(chg)}% ${chg >= 0 ? 'more' : 'less'} than last week`}, ${weeks}-week average ${fmtN(avg)} kg</div>` +
    (mx ? `<div style="margin-top:22px">${bars(vol.map((x) => x.kg), { h: 190, w: 740, labels: lab, hi: vol.length - 1, lo: (i) => i === light, label: `Weekly volume, ${weeks} weeks` })}</div>` : '<p class="sub" style="margin-top:22px">Log a workout to see your weekly volume.</p>') +
    (light >= 0 ? `<div class="s13" style="margin-top:4px">The light week is the week of ${dayMon(vol[light].week)}.</div>` : '') +
    `<div class="st" style="margin-top:26px">Lifts <span class="m">Estimated best single</span></div>${lifts.length ? gl(lifts) : '<p class="s13">Lift the same exercise twice to see it climb.</p>'}` +
    `<div class="st" style="margin-top:26px">Totals</div>${totals}${btn('full|progress', 'Medals, consistency, recovery and cardio', 'sec', 'chart-column', '', ' style="margin-top:12px"')}</div>` +
    `<aside class="stack"><div>${st('Records', 'Last 30 days')}${rec.length ? gl(rec) : '<p class="s13">No new records in the last 30 days.</p>'}</div><div>${st('Advice')}${adv.length ? gl(adv) : '<p class="s13">Log a few sessions and advice shows up here.</p>'}</div></aside></div>`;
}
// ---- Progress: Body ----
function bodyView(m, X, U) {
  const today = m.state.date, from = (() => { const d = rangeDays(U); return new Date(Date.parse(today + 'T00:00:00Z') - d * 864e5).toISOString().slice(0, 10); })();
  const w = ((X.an && X.an.weightTrend) || []).filter((p) => p.x >= from), last = w[w.length - 1], first = w[0];
  const ck = (X.daily || []).map((r) => r.doc && r.doc.data).filter((d) => d && d.date >= from);
  const waist = ck.filter((d) => d.waist).sort((a, b) => (a.date < b.date ? -1 : 1)), sleep = ck.filter((d) => d.sleep != null);
  const lo = w.length ? Math.floor(Math.min(...w.map((p) => p.y)) - 0.5) : 0, hi = w.length ? Math.ceil(Math.max(...w.map((p) => p.y)) + 0.5) : 1;
  const ch = w.length > 1 ? lineCh(w.map((p) => p.y), { h: 180, w: 740, min: lo, max: hi, grid: [lo, Math.round((lo + hi) / 2), hi], gfmt: (g) => g + ' kg', labels: [dayMon(first.x), 'Today'], area: 1, label: 'Weight, ' + (RANGE.find((r) => r[0] === U.range) || RANGE[1])[1] }) : '';
  const d = last && first ? Math.round((last.y - first.y) * 10) / 10 : 0;
  const side = gl([gr({ act: 't.sheet|checkin', t: 'Waist', s: waist.length ? `${num(waist[waist.length - 1].waist)} cm${waist.length > 1 ? `, ${waist[waist.length - 1].waist <= waist[0].waist ? 'down' : 'up'} ${num(Math.abs(waist[waist.length - 1].waist - waist[0].waist))} cm` : ''}` : 'Not logged yet', v: 'Weekly' }),
    gr({ act: 't.sheet|checkin', t: 'Sleep', s: sleep.length ? `${num(Math.round((sleep.reduce((a, x) => a + x.sleep, 0) / sleep.length) * 10) / 10)} h average` : 'Not logged yet', v: 'Check-in' }),
    gr({ act: 'show|food', t: 'Energy', s: 'From Diet: eaten and burned', cv: 1 }), gr({ act: 'full|progress', t: 'Body details', s: 'Height, year of birth, activity', cv: 1 })]);
  return `<div class="cols" style="grid-template-columns:minmax(0,1fr) 360px"><div>${last ? `<div class="hn">${num(last.y)}<small>kg, trend</small></div><div class="sub">${d === 0 ? 'No change' : `${d < 0 ? 'Down' : 'Up'} ${num(Math.abs(d))} kg`} in ${(RANGE.find((r) => r[0] === U.range) || RANGE[1])[1]}</div>${ch}` : `<div class="sub">No weigh-ins yet. Add your weight at the check-in.</div><div style="margin-top:14px">${btn('t.sheet|checkin', 'Check in', 'pri', '', ' l')}</div>`}</div><aside class="stack">${side}</aside></div>`;
}
// ---- Progress: Food (the Energy card's numbers, from Diet) ----
function foodView(m, X) {
  const e = X.energy;
  if (!X.diet) return empty('apple', 'Diet is not set up', 'Log food in Diet to see what you ate against what you burned.', btn('tp.diet', 'Open Diet', 'pri', 'apple', ' l'));
  if (!e || e.empty || e.hidden) return empty('apple', 'No food logged today', 'Log a meal in Diet and the energy card fills in here.', btn('tp.diet', 'Log food in Diet', 'pri', 'apple', ' l'));
  const head = e.kind === 'even' ? 'Even' : fmtN(e.big), unit = e.kind === 'deficit' ? 'kcal under today' : e.kind === 'surplus' ? 'kcal over today' : 'today';
  const a = X.avg || { days: 0 };
  return `<div class="cols" style="grid-template-columns:minmax(0,1fr) 360px"><div><div class="hn">${head}<small>${unit}</small></div><div class="sub">${esc(e.statusLabel || '')}</div>` +
    `<div style="margin-top:22px">${gl((e.rows || []).map((r, i) => gr({ t: esc(r.label), s: esc(r.info || ''), v: fmtN(r.kcal) + ' kcal', x: i === 3 ? 'diet' : '' })))}</div><p class="s13" style="margin-top:8px">${esc(e.note || 'All numbers are estimates.')}</p></div>` +
    `<aside class="stack">${gl([gr({ t: 'Calories a day', s: a.days ? 'Last 7 days, ' + a.days + ' logged' : 'No meals logged in the last 7 days', v: a.days ? fmtN(a.kcal) + ' kcal' : '–' }), gr({ t: 'Protein a day', v: a.days ? fmtN(a.protein) + ' g' : '–' })])}${btn('tp.diet', 'Log food in Diet', 'sec', 'apple')}</aside></div>`;
}
export function progress(m, X, U) { return U.show === 'body' ? bodyView(m, X, U) : U.show === 'food' ? foodView(m, X) : trainingView(m, X, U); }

// ---- History ----
export const historyTools = () => `${ib('full|history', 'search', 'Search, filters, check-ins and cardio')}${ib('full|trash', 'trash-2', 'Recently deleted')}${ib('t.sheet|csv', 'download', 'Export as a file')}`;
export function history(m, X, U) {
  const today = m.state.date, rows = X.rows.filter((r) => !r.w.deleted && (r.w.exercises || []).some((e) => (e.sets || []).length));
  if (!rows.length) return empty('history', 'No workouts yet', 'Log a set today and it shows up here, by week.', btn('t.sheet|guided', 'Start a workout', 'pri', 'play', ' l'));
  const sel = rows.find((r) => r.rowId === U.hsel) || rows.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0], sets = rows.reduce((n, r) => n + session(r.w, X.units).sets, 0);
  const first = rows.reduce((a, r) => (r.date < a ? r.date : a), rows[0].date);
  const list = weekGroups(rows, today).slice(0, U.hweeks || 8).map((g) => `${gh2(esc(g.title), 'margin-top:18px')}${gl(g.rows.map((r) => { const s = session(r.w, X.units), live = r.date === today && !m.state.saved && m.state.date === today, pr = X.recordDates.has(r.date);
    return gr({ act: 'hsel|' + r.rowId, x: r === sel ? 'on' : '', cur: r === sel, lead: tile(live ? 'play' : 'dumbbell'), t: esc(r.w.day ? planName(X, r.w) : 'Workout') + (live ? ' <span class="s13">in progress</span>' : ''), s: `${esc(nice(r.date, today))}${s.min ? ', ' + s.min + ' min' : ''}`, trail: `${pr ? `<span class="pr">${ic('trophy')}Record</span>` : ''}<span class="v" style="width:64px;text-align:right">${s.sets} sets</span>`, label: `${planName(X, r.w)}, ${nice(r.date, today)}` }); }))}`).join('');
  const more = weekGroups(rows, today).length > (U.hweeks || 8) ? `<div style="margin-top:14px">${btn('hmore', 'Show older weeks', 'sec')}</div>` : '';
  const s = session(sel.w, X.units), cardio = (X.cardioRows || []).filter((c) => c.date === sel.date);
  const insp = `<aside class="insp" aria-label="Selected session"><div class="ih"><div style="flex:1;min-width:0"><div class="h2">${esc(planName(X, sel.w))}</div><div class="s13">${esc(longDate(sel.date))}${s.from && s.to ? ', ' + timeText(s.from) + ' to ' + timeText(s.to) : ''}</div></div>${ib('hedit|' + sel.rowId, 'pencil', U.hedit === sel.rowId ? 'Stop editing this workout' : 'Edit this workout', '', U.hedit === sel.rowId ? ' aria-pressed="true"' : '')}</div>` +
    `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${[[s.min ? s.min + ' min' : '–', 'Time'], [fmtN(s.kg) + ' kg', 'Volume'], [s.sets, 'Sets']].map(([v, l]) => `<div><div style="font-size:var(--type-title-3-size);font-weight:600">${v}</div><div class="s13">${l}</div></div>`).join('')}</div><div class="line"></div>` +
    (U.hedit === sel.rowId ? inlineEdit('lift', sel, X.units, 'hedit|' + sel.rowId).replace(/ data-act="tp\.eset\|(rm|add)"/g, '') : s.lines.map((l) => `<div style="padding:8px 0"><div style="font-size:var(--type-subhead-size);font-weight:600">${esc(l.name)}</div><div class="s14 ink2" style="margin-top:2px">${esc(l.text)}</div></div>`).join('')) +
    (cardio.length ? `<div class="gl win" style="margin-top:12px">${cardio.map((c) => gr({ icon: 'footprints', t: esc(c.e.machine || 'Cardio'), s: [c.e.duration ? c.e.duration + ' min' : '', c.e.distance ? num(c.e.distance) + ' mi' : '', c.e.activeCal ? 'about ' + fmtN(c.e.activeCal) + ' kcal' : ''].filter(Boolean).join(', '), x: 's' })).join('')}</div>` : '') +
    `<div class="hr" style="margin-top:18px">${btn('t.day.open|' + sel.date, 'Open', 'sec')}${btn('hdel|' + sel.rowId, 'Delete session', 'sec', 'trash-2')}</div></aside>`;
  return `<div class="cols" style="grid-template-columns:minmax(0,1fr) 400px"><div><div class="sub" style="margin-bottom:14px">${fmtN(rows.length)} workouts and ${fmtN(sets)} sets since ${esc(dayMon(first))}</div>${list}${more}</div>${insp}</div>`;
}
const planName = (X, w) => { const ws = X.plan && X.plan.resolved && X.plan.resolved.weekSchedule, d = ws && ws[w.day]; return (d && d.main && d.main !== 'Rest' ? d.main : w.name) || w.day || 'Workout'; };

// ---- Programme ----
export const programmeTools = (X) => (X.plan ? `${btn('t.sheet|start', 'Change start date', 'sec', 'calendar-days')}${btn('ready', 'Ready programmes', 'sec', 'list')}${btn('t.sheet|programme', 'Edit programme', 'sec', 'pencil')}` : `${btn('t.sheet|csv', 'Import', 'sec', 'upload')}`);
const WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export function programme(m, X, U) {
  const P = X.plan, today = m.state.date;
  if (!P) return emptyStart(X);
  const eng = P.engine, R = P.resolved, ph = P.phase, start = eng.effective, wk = Math.floor((Date.parse(today) - Date.parse(ph ? ph.start : start)) / 6048e5) + 1;
  const total = Math.round((Date.parse(eng.end) - Date.parse(start)) / 6048e5) + 1, nowWk = Math.floor((Date.parse(today) - Date.parse(start)) / 6048e5) + 1;
  const segs = phaseBar(eng.phases, eng.deloads, today), name = X.planName || 'My programme';
  const head = `<div class="cd" style="padding:20px 22px"><div class="hr" style="flex-wrap:wrap"><div style="min-width:0"><div class="h2">${esc(name)}</div><div class="sub">Started ${esc(wdDayMon(start))}. Week ${Math.max(1, nowWk)} of ${total}${ph ? ', ' + esc(ph.name) + ' phase' : ''}.</div></div>` +
    `<div class="sp-a hr">${(eng.deloads || []).length || X.deloadEvery ? chip(X.deloadEvery ? `Deload every ${X.deloadEvery} weeks` : 'Deload weeks', 'ac', 'repeat') : ''}${X.dietMenu ? chip('Diet menu per phase', 'ac', 'apple') : ''}</div></div>` +
    `<div class="phs" role="list" aria-label="Phases">${segs.map((s) => `<div role="listitem" class="${s.state}" style="flex:${s.weeks}" title="${esc(s.name)}">${esc(s.name)}</div>`).join('')}</div>` +
    `<div class="phs-l s13"><span>${esc(dayMon(start))}</span><span>Today, week ${Math.max(1, nowWk)}</span><span>${esc(dayMon(eng.end))}</span></div></div>`;
  const sel = WD.includes(U.pday) ? U.pday : m.state.planDay || 'Monday';
  const week = gl(WD.map((d) => { const w = R && R.weekSchedule[d], list = (R && R.workouts[d]) || [], rest = !w || w.status !== 'Train';
    return gr({ act: 'pday|' + d, x: d === sel ? 'on' : '', cur: d === sel, lead: `<span class="wdn">${d}</span>`, t: esc(rest ? 'Rest' : w.main), s: rest ? esc(w && w.cardio ? w.cardio : '') : `${list.length} exercises, about ${minutesOf(list)} min`, cv: 1 }); }));
  const list = (R && R.workouts[sel]) || [], w = R && R.weekSchedule[sel], rest = !w || w.status !== 'Train', warm = eng.warmupFor ? eng.warmupFor(today, sel, 1) : null;
  const insp = `<aside class="insp" aria-label="${esc(sel)}"><div class="ih"><div style="flex:1;min-width:0"><div class="h2">${esc(rest ? 'Rest' : w.main)}</div><div class="s13">${esc(sel)}s${ph ? ', ' + esc(ph.name) + ' phase' : ''}</div></div>${ib('t.sheet|programme', 'pencil', 'Edit this day')}</div>` +
    (rest ? `<p class="s14 ink2">${esc((w && w.cardio) || 'A walk and a stretch are enough.')}</p>` : gl(list.map((e) => gr({ t: esc(e.name), s: `${e.sets} × ${e.repMin}–${e.repMax}, rest ${Math.floor(e.rest / 60)}:${String(e.rest % 60).padStart(2, '0')}` })), 'win exl')) +
    `<div class="hr" style="margin-top:14px">${btn('t.sheet|programme', 'Add exercise', 'sec', 'plus')}${btn('t.sheet|library', 'From the library', 'pl', 'book-open')}</div>` +
    `<div class="line"></div><div class="st" style="font-size:var(--type-subhead-size)">Warm-up and cool-down</div>${gl([gr({ act: 't.sheet|warm', t: 'Warm-up', s: warm ? `${warm.items.length} items: ${esc(warm.items.slice(0, 3).join(', '))}` : 'Not set', cv: 1, x: 's' }), gr({ act: 't.sheet|warm', t: 'Cool-down', s: esc((warm && warm.cool) || 'Not set'), cv: 1, x: 's' })], 'win')}</aside>`;
  const prog = gl([gr({ act: 't.sheet|programme', icon: 'scale', t: 'Progression', s: 'Double progression: add weight when every set reaches the top of the range', cv: 1 })], 'ico');
  return head + `<div class="cols" style="grid-template-columns:minmax(0,1fr) 400px;margin-top:24px"><div>${st('The week', 'Each weekday runs one workout')}${week}<div style="margin-top:16px">${prog}</div></div>${insp}</div>`;
}
function emptyStart(X) {
  const pick = X.starters.map((p) => gr({ act: 'ready|' + p.id, lead: tile('dumbbell'), t: esc(p.name), s: esc(p.summary) + (p.review === 'awaiting' ? ' Awaiting coach review.' : ''), cv: 1 }));
  return empty('dumbbell', 'Build your programme', 'Start from a plan, then change any day, exercise or phase. Training fills in weights as you log.', btn('t.sheet|programme', 'Start empty', 'sec', '', ' l') + btn('ready', 'Use a starter', 'pri', '', ' l'),
    `<div class="gh2" style="align-self:stretch;text-align:left;margin-top:36px">Starters</div>${gl([...pick, gr({ act: 't.sheet|csv', lead: tile('upload'), t: 'Import from Strong, Hevy or a file', s: 'Your sessions and lifts come with it', cv: 1 })])}`);
}

// ---- Ready programmes (same style; not in the drawing) ----
export const readyTools = () => btn('back', 'Programme', 'sec', 'chevron-left');
export function ready(m, X, U) {
  const F = U.rf || (U.rf = { kit: X.kit || 'gym', goal: 'muscle', days: 0 });
  const all = X.ready.filter((p) => p.kit === F.kit && p.goal === F.goal && (!F.days || p.days === F.days)), sel = all.find((p) => p.id === U.rsel) || all[0];
  const filters = `<div class="hr" style="flex-wrap:wrap;gap:12px;margin-bottom:18px">${seg(Object.entries(KITS).map(([k, l]) => ['rf|kit|' + k, l, F.kit === k]), 'Equipment')}${seg(Object.entries(GOALS).map(([k, g]) => ['rf|goal|' + k, g.name, F.goal === k]), 'Goal')}${seg([[0, 'Any'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']].map(([d, l]) => ['rf|days|' + d, l + (d ? ' days' : ' days'), F.days === d]), 'Days a week')}</div>`;
  const list = all.length ? gl(all.map((p) => gr({ act: 'rsel|' + p.id, x: p === sel ? 'on' : '', cur: p === sel, lead: tile('dumbbell'), t: esc(p.name), s: esc(p.summary) + (p.review === 'awaiting' ? ' Awaiting coach review.' : ''), cv: 1 }))) : '<p class="sub">No ready programme fits these choices. Try another number of days.</p>';
  const d = sel && X.draftOf(sel.id);
  const insp = sel ? `<aside class="insp" aria-label="${esc(sel.name)}"><div class="ih"><div style="flex:1;min-width:0"><div class="h2">${esc(sel.name)}</div><div class="s13">${esc(sel.summary)}</div></div></div>` +
    WD.filter((w) => d.days[w].exercises.length).map((w) => `<div style="padding:8px 0"><div style="font-size:var(--type-subhead-size);font-weight:600">${w}: ${esc(d.days[w].name)}</div><div class="s14 ink2" style="margin-top:2px">${esc(d.days[w].exercises.map((e) => `${e.name} ${e.sets} × ${e.a}–${e.b}`).join(', '))}</div></div>`).join('') +
    `<div class="line"></div>${sel.review === 'awaiting' ? `<div style="margin-bottom:8px">${chip('Awaiting coach review', 'ac', 'clock')}</div>` : ''}<p class="s13">Two phases of 8 weeks, a lighter week every 4 weeks. General training, not medical advice. Change any day after you start.</p>` +
    `<div class="hr" style="margin-top:14px">${btn('useready|' + sel.id, X.plan ? 'Use instead of my programme' : 'Use this programme', 'pri', 'check', ' l')}</div></aside>` : '';
  return `<div class="sub" style="margin-bottom:14px">${X.ready.length} ready programmes, awaiting coach review.</div>${filters}<div class="cols" style="grid-template-columns:minmax(0,1fr) 400px"><div>${list}</div>${insp}</div>`;
}
