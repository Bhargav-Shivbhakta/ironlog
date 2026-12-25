// The Clock widget bodies and rows, taken from the approved mockup (design/widgets/clock.html): S, M, L, Wide, Tall and the tabbed panel. Pure: view in, HTML out.
import * as FL from '../../engines/clock/focuslog.js';
import { ic, esc, btn, ibtn } from './html.js';
import { DAYL, DAYN, dur } from './model.js';
import { daysText, presetOf } from '../../engines/clock/time.js';
import { relText } from '../../engines/clock/alarms.js';
import { STARTERS, NAPS } from './starts.js';

const A = (n, a) => 'ck.' + n + (a != null ? '|' + a : '');
const fitA = (n) => (n ? ` data-fit="${n}"` : '');
export const sub = (v, a) => esc(a.label || v.H.noun) + ' \u00b7 ' + daysText(a.days || []);
export function alarmRow(v, a, fit) {
  const lab = esc(a.label || v.H.noun), t = v.disp(a.time);
  return `<div class="wl arow${a.on ? '' : ' off'}"${fitA(fit)}><button type="button" class="hit" data-act="${A('al.edit', a.id)}" aria-label="Edit ${v.H.noun.toLowerCase()} ${t}, ${lab}"><span class="lead">${ic(a.on ? 'bell' : 'bell-off')}</span><span class="t"><span class="cd">${t}</span><small class="ell">${sub(v, a)}</small></span></button><input type="checkbox" class="toggle" role="switch"${a.on ? ' checked' : ''} data-act="${A('al.tog', a.id)}" aria-label="${v.H.noun} ${t} ${lab}"></div>`;
}
export function timerRow(v, t, fit) {
  return `<div class="wl live"${fitA(fit)}><span class="lead">${ic('timer')}</span><span class="t"><span class="cd" data-live="t:${t.id}">${dur(v.tLeft(t))}</span><small class="ell" data-live="te:${t.id}">${esc(t.name)}${t.run ? ' \u00b7 ends ' + v.tEnds(t) : ' \u00b7 paused'}</small></span>` +
    (t.run ? ibtn(A('tm.pause', t.id), 'pause', 'Pause ' + t.name + ' timer', 'icon-btn--tinted') : ibtn(A('tm.resume', t.id), 'play', 'Resume ' + t.name + ' timer', 'icon-btn--tinted')) + ibtn(A('tm.del', t.id), 'x', 'Delete ' + t.name + ' timer') + '</div>';
}
export function focusRow(v) {
  const f = v.f;
  return `<div class="wl live"><span class="lead">${ic('target')}</span><span class="t"><span class="cd" data-live="focus">${dur(v.fLeft)}</span><small class="ell">${f.phase === 'work' ? 'Focus \u00b7 ' + esc(f.label || 'Focus') : 'Break'}${f.paused ? ' \u00b7 paused' : ''}</small></span>` +
    (f.paused ? ibtn(A('fo.resume'), 'play', 'Resume focus', 'icon-btn--tinted') : ibtn(A('fo.pause'), 'pause', 'Pause focus', 'icon-btn--tinted')) + ibtn(A('fo.end'), 'square', 'End focus') + '</div>';
}
export function todayMeter(v, fit) {
  const m = v.meter;
  return `<div class="meter2"${fitA(fit)}><div class="today-line"><span>Focus today</span><span><b class="cnum">${m.minutes}</b> of ${m.goal} min</span></div><div class="t-bar" role="img" aria-label="${m.minutes} of ${m.goal} focus minutes today"><i style="width:${m.pct}%"></i></div></div>`;
}
export function cityRow(v, c, fit) {
  return `<div class="wl city"${fitA(fit)}><span class="lead">${ic(c.night ? 'moon' : 'sun')}</span><span class="t"><span class="ell">${esc(c.label)}</span><small>${c.rel === 'Here' ? 'Here' : (c.day === 'tomorrow' ? 'Tomorrow' : c.day === 'yesterday' ? 'Yesterday' : 'Today') + ' \u00b7 ' + c.rel}</small></span><span class="v" data-live="city:${c.id}">${c.text.replace(/^0/, '')}</span></div>`;
}
const recent = (v, big) => v.suggestions.filter((s) => !v.timers.some((t) => t.name === s[0])).slice(0, 3).map((s, i) => `<div class="wl"${big || !i ? '' : fitA(32 + i)}><span class="lead">${ic('history')}</span><span class="t"><span class="ell">${esc(s[0])}</span><small>${Math.round(s[1] / 60)} min</small></span>${ibtn(A('tm.go', v.suggestions.indexOf(s)), 'play', 'Start ' + s[0] + ' timer, ' + Math.round(s[1] / 60) + ' min', 'icon-btn--tinted')}</div>`).join('');
// the tabbed panel: L, Wide, Tall and the Clock sheet
// Clock's own page with no reminders: the two most set ones, each opening the reminder sheet filled in (nothing is saved until Save). Clock's page only
// (clock.css: .ck-start), so Today's widget keeps its one line.
const starters = (v) => `<div class="ck-start"><p class="wsec">Start with</p><div class="rows">${Object.entries(STARTERS).map(([k, [name, t, d]]) => `<div class="wl"><button type="button" class="hit" data-act="${A('al.start', k)}" aria-label="New ${v.H.noun.toLowerCase()}: ${name}, ${v.disp(t)}, ${d === 'wd' ? 'weekdays' : 'every day'}"><span class="lead">${ic(k === 'wake' ? 'sunrise' : 'bed')}</span><span class="t"><span class="ell">${name}</span><small>${v.disp(t)} \u00b7 ${d === 'wd' ? 'Weekdays' : 'Every day'}</small></span><span class="v">${ic('plus', 'icon--s')}</span></button></div>`).join('')}</div></div>`;
// nap timers (rating gap 7): a short rest, a long one, one sleep cycle. Clock's page only (clock.css: .ck-naps)
const naps = () => `<div class="qchips ck-naps" role="group" aria-label="Nap timers">${NAPS.map(([m, n], i) => `<button type="button" class="chip" data-act="${A('tm.nap', i)}">${ic('bed', 'icon--s')}${n} ${m} min</button>`).join('')}</div>`;
export function panel(v, key, big, col, nom) {
  const tab = v.tabOf(key), f = v.f, T = [['alarms', v.H.plural, false], ['timers', 'Timers', v.run.length > 0], ['focus', 'Focus', v.focusOn], ['sw', 'Stopwatch', v.sw.run]];
  let o = `<div class="seg seg--block tabs4" role="tablist" aria-label="Clock tools">${T.map((t) => `<button type="button" role="tab" aria-selected="${tab === t[0]}" data-act="${A('tab', key + ':' + t[0])}">${t[1]}${t[2] ? '<i class="dot" aria-hidden="true"></i><span class="sr-only"> (running)</span>' : ''}</button>`).join('')}</div><div class="pbody" role="tabpanel" aria-label="${T.find((t) => t[0] === tab)[1]}">`;
  if (tab === 'alarms') o += `<div class="rows">${v.byTime.map((a, i) => alarmRow(v, a, big ? 0 : 10 + i)).join('')}</div>${v.byTime.length ? '' : `<p class="empty-line">${ic('bell')}No ${v.H.plural.toLowerCase()} yet.</p>${starters(v)}`}<div class="pfoot">${btn(A('al.new'), v.H.noun, 'btn--secondary', 'plus')}${big ? '' : btn(A('sheet', 'clock:alarms:' + key), 'All ' + v.H.plural.toLowerCase(), 'btn--plain')}</div>`;
  else if (tab === 'timers') {
    o += naps();
    o += `<div class="qchips">${[5, 10, 20].map((m) => `<button type="button" class="chip" data-act="${A('tm.quick', m)}">${m} min</button>`).join('')}<button type="button" class="chip" data-act="${A('tm.new')}">${ic('plus', 'icon--s')}Named</button></div>`;
    o += v.timers.length ? `<div class="rows">${v.timers.map((t, i) => timerRow(v, t, big ? 0 : 12 + i)).join('')}</div>` : `<p class="empty-line">${ic('timer')}No timers. Tap a length to start one.</p>`;
    const r = recent(v, big); o += r ? `<div class="tsec"${big ? '' : fitA(31)}><p class="wsec">Recent</p><div class="rows">${r}</div></div>` : '';
  } else if (tab === 'focus') {
    const ownOn = !!v.prefsFocus.own || !v.presets.some((p) => p[0] === v.prefsFocus.work);
    if (!v.focusOn) {
      o += `<div class="seg seg--block" role="radiogroup" aria-label="Focus length">${v.presets.map((p, i) => `<button type="button" role="radio" aria-checked="${!ownOn && v.prefsFocus.work === p[0]}" data-act="${A('fo.preset', i)}">${p[0]} min</button>`).join('')}<button type="button" role="radio" aria-checked="${ownOn}" data-act="${A('fo.own')}">Own</button></div>` +
        (ownOn ? `<div class="fo-own"><label>Work <input class="input mini-input" data-in="fo.work" inputmode="numeric" value="${v.prefsFocus.work}" aria-label="Work minutes"></label><label>Break <input class="input mini-input" data-in="fo.brk" inputmode="numeric" value="${v.prefsFocus.brk}" aria-label="Break minutes"></label></div>` : '') +
        `<input class="input mini-input" id="fo-label-${key}" data-in="fo.label" data-enter="fo.start" value="${esc(v.prefsFocus.label)}" maxlength="80" placeholder="What are you focusing on?" aria-label="What are you focusing on?">` +
        `<div class="chips fo-tags" role="radiogroup" aria-label="Tag">${FL.TAGS.concat(v.prefsFocus.tag && !FL.TAGS.includes(v.prefsFocus.tag) ? [v.prefsFocus.tag] : []).map((g) => `<button type="button" class="chip" role="radio" aria-checked="${v.prefsFocus.tag === g}" data-act="${A('fo.tag', g)}">${esc(g)}</button>`).join('')}</div>` +
        `<div class="pfoot">${btn(A('fo.start'), 'Start focus', 'btn--primary', 'play')}${btn(A('sheet', 'link'), 'Block or task', 'btn--plain', 'link')}</div>` + (nom ? '' : todayMeter(v, big ? 0 : 5));
    } else {
      o += `<div class="frun"><p class="t-big" data-live="focus">${dur(v.fLeft)}</p><p class="wsub ell">${f.phase === 'work' ? 'Focus \u00b7 ' + esc(f.label || 'Focus') : 'Break'} \u00b7 round ${f.round} of ${f.rounds}${f.paused ? ' \u00b7 paused' : ''}</p></div><div class="t-bar" role="img" aria-label="Session progress"><i data-live="fbar" style="width:${v.fProg}%"></i></div>` +
        `<div class="bgrid">${f.paused ? btn(A('fo.resume'), 'Resume', 'btn--primary', 'play') : btn(A('fo.pause'), 'Pause', 'btn--primary', 'pause')}${btn(A('fo.end'), 'End', 'btn--secondary', 'square')}</div><div class="bgrid">${btn(A('fo.add1'), '1 min more', 'btn--secondary', 'plus')}${btn(A('fo.skip'), f.phase === 'work' ? 'Skip to break' : 'Skip break', 'btn--secondary', 'skip-forward')}</div>` + (nom ? '' : todayMeter(v, big ? 0 : 5));
    }
  } else {
    const ms = v.swMs;
    o += `<p class="sw-t" data-live="sw">${v.swFmt(ms)}</p><div class="bgrid">${v.sw.run ? btn(A('sw.stop'), 'Stop', 'btn--primary', 'pause') : btn(A('sw.start'), ms ? 'Resume' : 'Start', 'btn--primary', 'play')}${v.sw.run ? btn(A('sw.lap'), 'Lap', 'btn--secondary', 'flag-lap') : `<button type="button" class="btn btn--s btn--secondary" data-act="${A('sw.reset')}"${ms ? '' : ' disabled'}>${ic('rotate-ccw', 'icon--s')}Reset</button>`}</div>`;
    o += v.sw.laps.length ? `<div class="rows">${v.splits.map((l, i) => `<div class="wl lap"${big ? '' : fitA(10 + i)}><span class="t">Lap ${l.n}${l.best ? ' \u00b7 best' : l.worst ? ' \u00b7 slowest' : ''}</span><span class="v cnum">${v.swFmt(l.split)}</span></div>`).join('')}</div>` : `<p class="empty-line">${ic('flag-lap')}Laps show here while it runs.</p>`;
  }
  return `<div class="panel${col ? ' fitcol' : ''}">${o}</div></div>`;
}
function lhead(v) {
  const n = v.next, c = v.cities[0];
  return `<div class="lhd"><button type="button" class="hit" data-act="${A('sheet', 'world')}" aria-label="World time"><span class="t-big" data-live="clock">${v.clock}</span><span class="wsub">${v.dateS}${c ? ' \u00b7 ' + esc(c.label) + ' <span data-live="city:' + c.id + '">' + c.text.replace(/^0/, '') + '</span>' : ''}</span></button>` +
    (n ? `<button type="button" class="nx" data-act="${A('al.edit', n.alarm.id)}" aria-label="Next ${v.H.noun.toLowerCase()} ${v.when(n)} ${v.disp(n.alarm.time)}, edit">${ic('bell')}<span>${v.when(n) === 'today' ? '' : v.when(n) === 'tomorrow' ? 'Tmrw ' : v.when(n) + ' '}${v.disp(n.alarm.time)}</span></button>` : '') + '</div>';
}
// The phone door's hero (CEO approved 2026-12-25, MOCKUP-clock-door-hero-390): the time inside a ring that fills toward the next reminder (a day out
// is empty, the minute it rings is full), the next reminder as a pill, the world strip, and what is running as chips. Shown only on Clock's own page
// (clock.css: [data-app-page="clock"]); everywhere else L keeps its compact header, so Today's board is unchanged. Same actions as the compact header.
// the hero is drawn only on Clock's own page (the shell's landing, [data-app-page="clock"]) or the dev page with ?hero=1; one header, never two in the page
export const heroOn = () => typeof document !== 'undefined' && !!document.documentElement && (document.documentElement.hasAttribute('data-clock-hero') || !!document.querySelector('[data-app-page="clock"]'));
export const RING_R = 104, RING_C = 2 * Math.PI * RING_R;
export const ringOf = (v) => { const n = v.next, diff = n ? Math.max(0, n.ms - v.now) : null; return { pct: diff == null ? 0 : Math.max(0, Math.min(1, 1 - diff / 86400000)), inText: diff == null ? '' : relText(diff) }; };
function lhero(v) {
  const n = v.next, r = ringOf(v), wd = n ? (v.when(n) === 'today' ? '' : v.when(n) === 'tomorrow' ? 'Tmrw ' : v.when(n) + ' ') : '';
  const dial = `<button type="button" class="hd-dial" data-act="${A('sheet', 'world')}" aria-label="${esc(v.clock + ', ' + v.dateL + '. World time')}"><svg viewBox="0 0 236 236" aria-hidden="true"><circle cx="118" cy="118" r="${RING_R}" class="trk"/><circle cx="118" cy="118" r="${RING_R}" class="val" data-live="ring" stroke-dasharray="${RING_C.toFixed(1)}" stroke-dashoffset="${(RING_C * (1 - r.pct)).toFixed(1)}"/></svg><span class="hd-t"><b data-live="clock">${v.clock}</b><small>${esc(v.dateL)}</small></span></button>`;
  const pill = n ? `<button type="button" class="btn btn--s btn--secondary hd-next" data-act="${A('al.edit', n.alarm.id)}" aria-label="${esc('Next ' + v.H.noun.toLowerCase() + ' ' + wd + v.disp(n.alarm.time) + ', ' + r.inText + ', edit')}">${ic('bell', 'icon--s')}<span>${esc(wd + v.disp(n.alarm.time))} · <span data-live="next-in">${esc(r.inText)}</span></span></button>` : '';      // no reminder on: the list below has its own "+ Reminder" (A16, once per screen)
  const strip = v.cities.length ? `<div class="hd-strip" role="group" aria-label="World time">${v.cities.map((c) => `<button type="button" class="hd-city" data-act="${A('sheet', 'world')}" aria-label="${esc(c.label + ', ' + c.text + ', ' + (c.night ? 'night' : 'day'))}"><small>${ic(c.night ? 'moon' : 'sun', 'icon--s')}<span class="ell">${esc(c.label)}</span></small><b data-live="city:${c.id}">${esc(c.text.replace(/^0/, ''))}</b></button>`).join('')}</div>` : '';
  const f = v.f, run = v.run.map((t) => `<button type="button" class="chip hd-run" data-act="${A('sheet', 'clock:timers')}" aria-label="${esc(t.name + ' timer, open Timers')}">${ic('timer', 'icon--s')}${esc(t.name)} <span data-live="t:${t.id}">${dur(v.tLeft(t))}</span></button>`).join('')
    + (v.focusOn ? `<button type="button" class="chip hd-run" data-act="${A('sheet', 'clock:focus')}" aria-label="Focus, open Focus">${ic('target', 'icon--s')}${esc(f.phase === 'work' ? f.label || 'Focus' : 'Break')} <span data-live="focus">${dur(v.fLeft)}</span></button>` : '');
  return `<div class="lhero">${dial}${pill}${strip}${run ? `<div class="hd-runs">${run}</div>` : ''}</div>`;
}
function wcol(v, tall) {
  const n = v.next, w = n && v.when(n), wd = w === 'tomorrow' ? 'Tomorrow' : w === 'today' ? 'Today' : w;
  return `<div class="wcol${tall ? '' : ' fitcol'}"><button type="button" class="hit" style="display:grid;align-content:start" data-act="${A('sheet', 'world')}" aria-label="World time"><span class="hero-t" data-live="clock">${v.clock}</span><span class="hero-d">${v.dateL}</span></button>` +
    (n ? `<div class="wl arow" data-fit="3"><span class="lead">${ic('bell')}</span><button type="button" class="hit" data-act="${A('al.edit', n.alarm.id)}"><span class="t"><span class="ell">${wd} ${v.disp(n.alarm.time)}</span><small class="ell">${sub(v, n.alarm)}</small></span></button></div>` : '') +
    `<p class="wsec">World</p><div class="rows">${v.cities.map((c, i) => cityRow(v, c, 8 - i)).join('')}${v.cities.length ? '' : `<p class="empty-line">${ic('globe')}Add a city in World time.</p>`}</div>${todayMeter(v, 2)}</div>`;
}
export function body(v, size, key) {
  const f = v.f;
  if (size === 'S') {
    if (v.focusOn) return `<button type="button" class="tap" data-act="${A('sheet', 'clock:focus')}" aria-label="Focus, open Clock"><p class="t-big" data-live="focus">${dur(v.fLeft)}</p><p class="wsub">${f.phase === 'work' ? esc(f.label || 'Focus') : 'Break'}${f.paused ? ' \u00b7 paused' : ''}</p></button><div class="t-bar"><i data-live="fbar" style="width:${v.fProg}%"></i></div><div class="wfoot">${f.paused ? btn(A('fo.resume'), 'Resume', 'btn--secondary', 'play') : btn(A('fo.pause'), 'Pause', 'btn--secondary', 'pause')}</div>`;
    const t = v.run[0] || v.timers[0];
    if (t) return `<button type="button" class="tap" data-act="${A('sheet', 'clock:timers')}" aria-label="${esc(t.name)} timer, open Clock"><p class="t-big" data-live="t:${t.id}">${dur(v.tLeft(t))}</p><p class="wsub">${esc(t.name)}${t.run ? ' \u00b7 ends ' + v.tEnds(t) : ' \u00b7 paused'}</p></button><div class="t-bar"><i data-live="tbar:${t.id}" style="width:${v.tProg(t)}%"></i></div><div class="wfoot">${t.run ? btn(A('tm.pause', t.id), 'Pause', 'btn--secondary', 'pause') : btn(A('tm.resume', t.id), 'Resume', 'btn--secondary', 'play')}</div>`;
    return `<button type="button" class="tap" data-act="${A('sheet', 'clock:alarms')}" aria-label="Time and next ${v.H.noun.toLowerCase()}, open Clock"><p class="t-big" data-live="clock">${v.clock}</p><p class="wsub">${v.dateS}</p><p class="wsub">${ic('bell', 'icon--s')} ${v.nextShort}</p></button><div class="wfoot">${btn(A('fo.start'), 'Focus ' + v.prefsFocus.work, 'btn--secondary', 'play')}</div>`;
  }
  if (size === 'M') {
    // everything that runs lives in the one footer line, so a reminder row always has room: one item shows its name, time and controls; two or more show "N running"
    const t0 = v.timers[0], n = v.timers.length + (v.focusOn ? 1 : 0), top = v.alarms.slice(0, 2); let o = '';
    top.forEach((a, i) => { o += alarmRow(v, a, i ? 9 : 7); });
    if (!o && !n) o = `<p class="empty-line">${ic('bell')}Nothing running. Start a timer or a focus.</p>`;
    const chip = (act, icon, name, time, live, aria, more) => `<button type="button" class="tpause" data-act="${act}" aria-label="${esc(aria)}">${ic(icon, 'icon--s')}<span class="tx"><span class="nm">${esc(name)}</span><span class="tl"><span class="cd" data-live="${live}">${time}</span>${more ? '<span class="more">' + more + '</span>' : ''}</span></span></button>`;
    let tf;
    if (n >= 2) tf = (v.focusOn ? chip(A('sheet', 'clock:focus'), 'target', f.phase === 'work' ? f.label || 'Focus' : 'Break', dur(v.fLeft), 'focus', n + ' running, open Focus', ' \u00b7 ' + n + ' running') : chip(A('sheet', 'clock:timers'), 'timer', t0.name, dur(v.tLeft(t0)), 't:' + t0.id, n + ' running, open Timers', ' \u00b7 ' + n + ' running')) + ibtn(A('tm.new'), 'plus', 'New timer', 'icon-btn--tinted');
    else if (v.focusOn) tf = chip(f.paused ? A('fo.resume') : A('fo.pause'), f.paused ? 'play' : 'pause', f.phase === 'work' ? f.label || 'Focus' : 'Break', dur(v.fLeft), 'focus', (f.paused ? 'Resume' : 'Pause') + ' focus') + ibtn(A('fo.end'), 'square', 'End focus') + ibtn(A('tm.new'), 'plus', 'New timer', 'icon-btn--tinted');
    else if (t0) tf = chip(t0.run ? A('tm.pause', t0.id) : A('tm.resume', t0.id), t0.run ? 'pause' : 'play', t0.name, dur(v.tLeft(t0)), 't:' + t0.id, (t0.run ? 'Pause ' : 'Resume ') + t0.name + ' timer') + (t0.run ? ibtn(A('tm.new'), 'plus', 'New timer', 'icon-btn--tinted') : ibtn(A('tm.del', t0.id), 'x', 'Delete ' + t0.name + ' timer'));   // running: + for another; paused: x to delete (both with Focus, one line)
    else tf = btn(A('tm.new'), 'Timer', 'btn--secondary', 'timer');
    return `<p class="wsub ell" data-fit="8"><span data-live="clock">${v.clock}</span> \u00b7 ${v.dateS}</p><div class="rows">${o}</div><div class="wfoot" data-fit="1">${tf}${v.focusOn ? '' : btn(A('fo.start'), 'Focus ' + v.prefsFocus.work, 'btn--secondary', 'play')}</div>`;
  }
  if (size === 'L') return (heroOn() ? lhero(v) : lhead(v)) + panel(v, key);
  if (size === 'W') return wcol(v) + panel(v, key, false, true, true);
  const tb = v.tabOf(key); let extra = '';
  if (tb !== 'alarms') extra = `<div class="tsec" data-fit="40"><p class="wsec">${v.H.plural}</p><div class="rows">${v.byTime.map((a, i) => alarmRow(v, a, i ? 41 + i : 0)).join('')}</div></div>`;
  else if (v.timers.length) extra = `<div class="tsec" data-fit="40"><p class="wsec">Timers</p><div class="rows">${v.timers.map((t, i) => timerRow(v, t, i ? 41 + i : 0)).join('')}</div></div>`;
  return wcol(v, true) + panel(v, key, false, false, true) + extra;
}
export { DAYL, DAYN, presetOf };
