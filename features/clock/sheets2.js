// The sheets Clock adds to the approved ones: Settings (how reminders ring, snooze, automations), More, Sleep and bedtime, Focus link / goal / together, History, Insights.
import { ic, esc, btn, ibtn, seg } from './html.js';
import { dur, DAYN } from './model.js';
import { groups, totals } from '../../engines/clock/history.js';
import { MODE_LABEL } from '../../engines/schedule/automations.js';
import * as FL from '../../engines/clock/focuslog.js';
import * as SL from '../../engines/clock/sleep.js';
import { ambientList } from '../../engines/clock/sounds.js';
import * as TG from '../../engines/clock/together.js';

const A = (n, a) => 'ck.' + n + (a != null ? '|' + a : '');
const sw = (act, on, label) => `<label class="wl srow"><span class="t"><span class="ell">${label}</span></span><input type="checkbox" class="toggle" role="switch"${on ? ' checked' : ''} data-act="${act}" aria-label="${esc(label)}"></label>`;
export function settings(v, D) {
  const p = v.p, N = v.E.native(), au = D.auto || { rules: [], modes: {}, props: [], runs: [] };
  // Settings v2: snooze, focus rounds and sound are rows of Settings › Clock, the time format is Language and region (one home each, A16)
  return { t: 'Alarms and Clock rules', sub: v.H.note, b:
    `<p class="foot-note"><a href="#settings?p=${encodeURIComponent('app:clock')}">Snooze, focus and the time format: Clock settings</a></p>` +
    `<p class="wsec">How ${v.H.plural.toLowerCase()} ring</p>${sw(A('set.push'), p.push.on, 'Notifications when the app is closed')}${D.pushMsg ? `<p class="foot-note">${esc(D.pushMsg)}</p>` : ''}` +
    (N.available ? sw(A('set.native'), N.on, 'Use the phone\u2019s own alarm') : '') +
    `<p class="wsec">Automations</p><ul class="wlist">${au.rules.map((r) => `<li class="rowstack"><span class="t"><span class="rh"><b class="ttl">${esc(r.title)}</b>${ibtn(A('auto.info', r.id), 'info', 'About ' + r.title)}</span>${D.info === r.id ? `<small>${esc(r.about)}</small>` : ''}${seg(r.title, (r.modes || ['do', 'ask', 'off']).map((m) => [m, MODE_LABEL[m]]), au.modes[r.id], A('auto.mode', r.id), 'seg--block')}</span></li>`).join('')}</ul>` +
    (au.props.length ? `<p class="wsec">Waiting for you</p>${au.props.map((x) => `<div class="wl"><span class="t"><span class="ell">${esc(x.text)}</span></span>${btn(A('auto.yes', x.id), 'Yes', 'btn--primary')}${ibtn(A('auto.no', x.id), 'x', 'Not now')}</div>`).join('')}` : '') +
    (au.runs.length ? `<p class="wsec">Recent</p>${au.runs.filter((r) => !r.undone).slice(0, 3).map((r) => `<div class="wl"><span class="t"><span class="ell">${esc(r.text)}</span></span>${btn(A('auto.undo', r.id), 'Undo', 'btn--plain')}</div>`).join('')}` : ''),
    f: btn(A('sheet', 'clock'), 'Back', 'btn--neutral') + btn(A('sheet.close'), 'Done', 'btn--primary') };
}
export const more = (v) => ({ t: 'More', b: `<div class="rows">${[['sleep', 'bed', 'Sleep and wake'], ['history', 'history', 'History'], ['insights', 'activity', 'Insights'], ['goal', 'target', 'Focus goal', v.goal + ' min'], ['together', 'users', 'Focus together'], ['link', 'link', 'Focus on\u2026']].map((r) => `<button type="button" class="wl rowbtn" data-act="${A('sheet', r[0])}"><span class="lead">${ic(r[1])}</span><span class="t"><span class="ell">${r[2]}</span></span>${r[3] ? `<span class="v">${r[3]}</span>` : ''}${ic('chevron-right', 'icon--s chev')}</button>`).join('')}</div>`, f: btn(A('sheet', 'clock'), 'Back', 'btn--neutral') });
export function sleep(v, D) {
  const s = D.sleep || {}, pl = s.plan, sl = SL.clampSleep(v.p.sleep), bt = pl && pl.wake ? SL.bedtimeFor(pl.wake, sl) : null, log = SL.recent(v.E.C.s.doc.sleepLog, v.E.C.today(), 7), avg = SL.average(v.E.C.s.doc.sleepLog, v.E.C.today(), 7);
  return { t: 'Sleep and wake', sub: pl && pl.wake ? 'Tomorrow: first block at ' + v.disp(pl.first.start) + ', wake at ' + v.disp(pl.wake) : 'Tomorrow has no first block yet', b:
    (pl && pl.wake ? `<div class="wl"><span class="lead">${ic('bell')}</span><span class="t"><span class="ell">Wake ${v.disp(pl.wake)}</span><small class="ell">${esc(pl.why || 'First block minus time to get ready')}</small></span>${btn(A('sleep.wake'), 'Set it', 'btn--secondary')}</div>` : `<p class="empty-line">${ic('info')}Add a block to tomorrow in Schedule, or set a wake time yourself.</p>`) +
    (bt ? `<div class="wl"><span class="lead">${ic('moon')}</span><span class="t"><span class="ell">Bed ${v.disp(bt.bed)}</span><small class="ell">${sl.goalHours} h of sleep \u00b7 reminder at ${v.disp(bt.nudge)}</small></span></div>${sw(A('sleep.bed'), !!sl.bedOn, 'Bedtime reminder')}` : '') +
    `<p class="wsec">Sleep goal</p>${seg('Sleep goal', [7, 7.5, 8, 9].map((h) => [h, h + ' h']), sl.goalHours, A('sleep.goal'))}` +
    `<p class="wsec">Last 7 nights</p><div class="bars7btn" role="img" aria-label="Hours slept, last 7 nights"><div class="bars7">${log.map((n) => `<span style="height:${n.hours ? Math.round((n.hours / 12) * 100) : 4}%;display:inline-block;background:var(--color-graphic);margin-inline:2px;border-radius:var(--radius-xs) var(--radius-xs) 0 0;width:12px"></span>`).join('')}</div><div class="lbls">${log.map((n) => `<span>${DAYN[n.weekday][0]}</span>`).join('')}</div></div><p class="foot-note">${avg ? 'Average ' + avg.hours + ' h over ' + avg.n + ' nights.' : 'No nights logged yet.'}</p>` +
    `<div class="field"><span class="field-label">Log last night</span><div class="chips cgrid4">${[5, 6, 7, 8].map((h) => `<button type="button" class="chip" data-act="${A('sleep.log', h)}">${h} h</button>`).join('')}</div></div>`, f: btn(A('sheet', 'more'), 'Back', 'btn--neutral') + btn(A('night.open'), 'Bedtime mode', 'btn--neutral', 'moon') + btn(A('sheet.close'), 'Done', 'btn--primary') };
}
// Bedtime mode (rating gap 6): the screen stays on and dark, a big quiet clock, the next reminder, and a sound that stops by itself
export function night(v, D) {
  const n = D.night || { sound: '', minutes: 30 }, on = SL.nightOn(n, v.now), left = SL.nightLeftMin(n, v.now);
  const chip = (act, l, sel) => `<button type="button" class="chip" role="radio" aria-checked="${!!sel}" data-act="${act}">${esc(l)}</button>`;
  return { t: 'Bedtime', b: `<div class="night-c"><span class="big" data-live="clock">${esc(v.clock)}</span><span class="lbl">${esc(v.dateL)}</span><p>${esc(v.nextText)}</p></div>` +
    `<div class="field"><span class="field-label" id="nt-s">Sound</span><div class="chips cgrid2" role="radiogroup" aria-labelledby="nt-s">${chip(A('night.snd', ''), 'Off', !n.sound)}${ambientList().map((a) => chip(A('night.snd', a.id), a.label, n.sound === a.id)).join('')}</div></div>` +
    (n.sound ? `<div class="field"><span class="field-label" id="nt-l">Stop the sound after</span><div class="chips cgrid4" role="radiogroup" aria-labelledby="nt-l">${SL.NIGHT_LENGTHS.map((m) => chip(A('night.len', m), m ? m + ' min' : 'Morning', (n.minutes || 0) === m)).join('')}</div>${on ? `<p class="field-help" role="status">${esc('Stops in ' + dur(left * 60))}</p>` : ''}</div>` : '') +
    `<p class="foot-note">${esc(D.lockMsg || 'The screen stays on while this is open.')}</p>`,
    f: btn(A('night.end'), 'Done', 'btn--primary'), label: 'Bedtime mode' };
}
export function link(v, D) {
  const L = D.links || { blocks: [], tasks: [] }, cur = v.prefsFocus;
  const row = (kind, id, title, subt) => `<div class="wl"><span class="lead">${ic(kind === 'block' ? 'calendar-check' : 'check')}</span><span class="t"><span class="ell">${esc(title)}</span><small class="ell">${esc(subt)}</small></span>${btn(A('fo.startlink', kind + ':' + id), 'Start', 'btn--secondary', 'play')}</div>`;
  return { t: 'Focus on\u2026', sub: 'Starts a session. Minutes count for the block or task.', b: `<p class="wsec">Blocks today</p><div class="rows">${L.blocks.map((b) => row('block', b.id, b.activity || b.title, v.disp(b.start) + ' to ' + v.disp(b.end))).join('') || `<p class="empty-line">${ic('info')}No open blocks today.</p>`}</div><p class="wsec">Tasks</p><div class="rows">${L.tasks.map((t) => row('task', t.id, t.title || t.name, 'To-Do')).join('') || `<p class="empty-line">${ic('info')}No open tasks.</p>`}</div>`, f: btn(A('sheet', 'more'), 'Back', 'btn--neutral') };
}
export function goal(v) {
  const w = FL.week(v.E.C.s.sessions, v.E.C.today(), v.zone), mx = Math.max(v.goal, ...w.map((d) => d.minutes), 1), st = FL.streak(v.E.C.s.sessions, v.E.C.today(), v.zone), tr = FL.tree(v.meter.minutes, v.goal);
  return { t: 'Focus goal', sub: v.meter.minutes + ' of ' + v.goal + ' min today', b: `<div class="chips cgrid4" role="group" aria-label="Daily goal">${[60, 120, 180, 240].map((m) => `<button type="button" class="chip" aria-pressed="${v.goal === m}" data-act="${A('goal.set', m)}">${m} min</button>`).join('')}</div>` +
    `<p class="wsec">This week</p><div class="rows">${w.map((d) => `<div class="wl"><span class="t"><span class="ell">${d.date.slice(5)}</span></span><span class="v cnum">${d.minutes} min</span></div>`).join('')}</div>` +
    `<p class="foot-note">Streak: ${st.days} day${st.days === 1 ? '' : 's'} \u00b7 best ${st.best}. Your tree: ${tr.stage}.</p>`, f: btn(A('sheet', 'more'), 'Back', 'btn--neutral') + btn(A('goal.export'), 'Export CSV', 'btn--neutral', 'link') };
}
export function history(v) {
  const g = groups(v.history, v.zone, v.use24), t = totals(v.history, FL.total(v.E.C.s.sessions)), icn = { alarm: 'bell', timer: 'timer', focus: 'target', snooze: 'clock', sleep: 'moon' };
  const tiles = `<div class="tiles3">${[['focusMin', 'focus min', 'focus min'], ['timers', 'timers', 'timer'], ['alarms', v.H.plural.toLowerCase(), v.H.noun.toLowerCase()]].map(([k, l, one]) => `<div><b>${t[k]}</b><span>${t[k] === 1 ? one : l}</span></div>`).join('')}</div>`;
  const row = (h) => `<div class="wl"><span class="lead">${ic(icn[h.type] || 'history')}</span><span class="t"><span class="ell">${esc(h.title)}</span><small class="ell">${esc(h.meta ? h.meta + ' \u00b7 ' + h.time : h.time)}</small></span>${ibtn(A('hist.del', h.at), 'x', 'Remove ' + h.title)}</div>`;
  return { t: 'History', sub: v.history.length + (v.history.length === 1 ? ' thing' : ' things'), b: tiles + (g.length ? g.map((d) => `<p class="wsec">${esc(d.day)}</p><div class="rows">${d.items.map(row).join('')}</div>`).join('') : `<p class="empty-line">${ic('history')}Nothing yet. ${v.H.plural}, timers and focus show here.</p>`),
    f: btn(A('sheet', 'more'), 'Back', 'btn--neutral') + (v.history.length ? btn(A('hist.clear'), 'Clear', 'btn--neutral btn--del', 'trash-2') : '') };
}
export function insights(v, D) {
  const c = D.ins || [];
  return { t: 'Insights', b: c.length ? c.map((x) => `<div class="card insight"><p class="wsec">${esc(x.question)}</p><p class="b">${esc(x.headline)}</p><p class="foot-note">${esc(x.support || '')}</p>${x.badge ? `<p class="foot-note">${esc(x.badge)}</p>` : ''}</div>`).join('') : `<p class="empty-line">${ic('activity')}A few weeks of focus sessions are needed before Clock can say anything useful.</p>`, f: btn(A('sheet', 'more'), 'Back', 'btn--neutral') };
}
export function together(v, D) {
  const r = D.room;
  return { t: 'Focus together', sub: 'Up to ' + TG.MAX + ' people. Only your focus state is shared.', b: r ? `<p class="foot-note">Room ${esc(TG.code(r.id || r))}</p><div class="rows">${Object.entries(r.members || {}).map(([k, m]) => `<div class="wl"><span class="lead">${ic('users')}</span><span class="t"><span class="ell">${esc(m.name || 'Member')}</span><small>${TG.isLive(m, v.now) ? esc(m.state) : 'away'}</small></span></div>`).join('')}</div>` : `<p class="empty-line">${ic('users')}Start a room and share its code with someone in your household, or enter a code you were given.</p><div class="field"><label class="field-label" for="tog-code">Room code</label><input id="tog-code" class="input" data-in="tog.code" maxlength="12" value="${esc(D.togCode || '')}" autocomplete="off"></div>${btn(A('tog.join'), 'Join', 'btn--secondary', 'users')}`,
    f: btn(A('sheet', 'more'), 'Back', 'btn--neutral') + (r ? btn(A('tog.leave'), 'Leave', 'btn--neutral') : btn(A('tog.host'), 'Start a room', 'btn--primary', 'users')) };
}
// After a wake reminder is stopped (rating gap 5): the day's first blocks, the next reminder, and a button that reads it aloud on this device
export function brief(v, D) {
  const b = D.brief; if (!b) return null; const speak = typeof speechSynthesis !== 'undefined';
  return { t: b.title, sub: b.day, b: (b.items.length ? `<div class="rows">${b.items.map((i) => `<div class="wl"><span class="lead">${ic('calendar-clock')}</span><span class="t"><span class="ell">${esc(i.title)}</span></span><span class="v">${esc(i.time)}</span></div>`).join('')}</div>` : `<p class="empty-line">${ic('sun')}${esc(b.lines[0])}</p>`)
    + (v.next ? `<p class="foot-note">${esc('Next: ' + v.nextText)}</p>` : ''),
    f: (speak ? btn(A('brief.say'), D.speaking ? 'Stop reading' : 'Read it out', 'btn--neutral', D.speaking ? 'square' : 'volume-2') : '') + btn(A('sheet.close'), 'Done', 'btn--primary') };
}
export function convertSheet(v, D) {
  const c = D.cv, rows = D.convert({ date: c.date, time: c.time, home: v.zone, cities: v.cities.map((x) => v.E.cities().find((y) => y.id === x.id) || x) });
  const day = (n) => (n > 0 ? 'Next day' : n < 0 ? 'Day before' : 'Same day');
  return { t: 'Convert a time', sub: 'Pick a time here and see it in your cities', b:
    `<div class="two-in"><div class="field"><label class="field-label" for="cv-t">Time here</label><input id="cv-t" class="input" data-in="cv.time" value="${esc(c.time)}" inputmode="numeric" autocomplete="off"></div><div class="field"><label class="field-label" for="cv-d">Day</label><input id="cv-d" class="input" type="date" data-in="cv.date" value="${esc(c.date)}"></div></div>` +
    (!rows ? '<p class="field-error" role="alert">Enter a time like 6:30 or 18:45</p>' : rows.length ? `<div class="rows">${rows.map((r) => `<div class="wl"><span class="lead">${ic(r.night ? 'moon' : 'sun')}</span><span class="t"><span class="ell">${esc(r.label)}</span><small>${day(r.dayDiff)}${r.callOk ? ' · a good time to call' : ''}</small></span><span class="v cnum">${v.disp(r.time)}</span></div>`).join('')}</div>` : `<p class="empty-line">${ic('globe')}Add a city in World time first.</p>`),
    f: btn(A('sheet', 'world'), 'Back', 'btn--neutral') + btn(A('sheet.close'), 'Done', 'btn--primary') };
}
