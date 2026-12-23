// The five sheets of the approved mockup: Clock (all tools), World time, Alarm, Timer, and the ringing sheet. Each returns {t: title, sub?, b: body, f?: footer}.
import { ic, esc, btn, ibtn } from './html.js';
import { panel, cityRow } from './views.js';
import { DAYL, DAYN, dur, goodTime, depthOf } from './model.js';
import { presetOf, daysText, parseTime, label as timeLabel } from '../../engines/clock/time.js';
import { ringTones } from '../../engines/clock/sounds.js';
import * as AL from '../../engines/clock/alarms.js';
import * as CT from '../../engines/clock/cities.js';
import { MISSIONS } from '../../engines/clock/missions.js';
import { CFG } from '../../engines/clock/config.js';

const greet = (v) => (v.z.hour < 12 ? 'Good morning' : v.z.hour < 18 ? 'Good afternoon' : 'Good evening');
const A = (n, a) => 'ck.' + n + (a != null ? '|' + a : '');
export const clock = (v, D) => ({ t: 'Clock', sub: greet(v) + ' \u00b7 ' + v.clock + ' \u00b7 ' + v.dateL + ' \u00b7 ' + v.nextText, b: panel(v, 'sheet', true) + `<p class="wsec">World</p><div class="rows">${v.cities.map((c) => cityRow(v, c)).join('')}</div>`,
  f: `<div class="bgrid">${btn(A('settings'), 'Clock settings', 'btn--neutral', 'settings')}${btn(A('sheet', 'settings'), 'Alarms and rules', 'btn--neutral', 'bell')}${btn(A('sheet', 'more'), 'More', 'btn--neutral', 'activity')}</div>` });
export function world(v, D) {
  const q = (D.cityQ || '').trim(), res = q ? CT.search(q).slice(0, 6) : [];
  const list = `<ul class="wlist">${v.cities.map((c) => `<li><span class="lead">${ic(c.night ? 'moon' : 'sun')}</span><span class="t"><b class="ell">${esc(c.label)}</b><small>${c.rel === 'Here' ? 'Here \u00b7 ' + (c.night ? 'night' : 'day') : (c.day === 'tomorrow' ? 'Tomorrow' : c.day === 'yesterday' ? 'Yesterday' : 'Today') + ' \u00b7 ' + c.rel}${c.rel !== 'Here' && c.night ? ' \u00b7 ' + esc(c.callWord) : ''}</small>${depthOf(v, c) ? `<small class="wdepth">${esc(depthOf(v, c))}</small>` : ''}</span><span class="v" data-live="city:${c.id}">${c.text.replace(/^0/, '')}</span>${ibtn(A('city.del', c.id), 'x', 'Remove ' + c.label)}</li>`).join('')}</ul>`;
  const call = goodTime(v);
  return { t: 'World time', b: (v.cities.length ? list : `<p class="empty-line">${ic('globe')}No cities yet. Search for one below.</p>`) +
    (call ? `<p class="foot-note"><b>Good time to call</b> ${esc(call)}</p>` : '') +
    `<div class="field"><label class="field-label" for="city-q">Add a city</label><input id="city-q" class="input" data-in="city.q" value="${esc(q)}" placeholder="Tokyo, Lagos, Lima\u2026" autocomplete="off">${res.length ? `<div class="chips">${res.map((r) => `<button type="button" class="chip" data-act="${A('city.add', r.tz + '|' + r.label)}">${ic('plus', 'icon--s')}${esc(r.label)}</button>`).join('')}</div>` : q ? '<p class="field-help">No match. Try the nearest big city.</p>' : ''}</div>` +
    (v.E.C.ext.trips ? '' : ''), f: btn(A('sheet', 'map'), 'Map', 'btn--neutral', 'globe') + btn(A('sheet', 'convert'), 'Convert', 'btn--neutral', 'clock') + btn(A('sheet.close'), 'Done', 'btn--primary') };
}
export function alarm(v, D) {
  const d = D.al; if (!d) return null; const ok = parseTime(d.tstr), nx = ok ? AL.nextOccurrence({ time: ok, days: d.days, on: true }, v.now, v.zone) : null, H = v.H;
  const help = ok ? 'Rings ' + (nx ? AL.whenWord(nx.ms, v.now, v.zone) : '') + ' at ' + v.disp(ok) + (d.days.length ? ', then ' + daysText(d.days).toLowerCase() : ', once') : '';
  const snz = CFG.snooze.options;
  return { t: d.id ? 'Edit ' + H.noun.toLowerCase() : 'New ' + H.noun.toLowerCase(), b:
    `<div class="field${ok ? '' : ' field--error'}"><label class="field-label" for="al-t">Time</label><input id="al-t" class="input t-in" inputmode="numeric" autocomplete="off" data-in="al.t" value="${esc(d.tstr)}" aria-describedby="al-th"><p class="${ok ? 'field-help' : 'field-error'}" id="al-th">${ok ? help : ic('info', 'icon--s') + 'Enter a time like 6:30 or 18:45'}</p>` +
    `<div class="chips cgrid4">${['6:00', '6:30', '7:00', '7:30'].map((t) => { const L = v.disp(t.padStart(5, '0')); return `<button type="button" class="chip" aria-pressed="${parseTime(d.tstr) === parseTime(t)}" data-act="${A('al.time', L)}">${L}</button>`; }).join('')}</div></div>` +
    `<div class="field"><label class="field-label" for="al-l">Label</label><input id="al-l" class="input" data-in="al.l" maxlength="${CFG.alarm.labelMax}" value="${esc(d.label)}" placeholder="${H.noun}" autocomplete="off"><div class="chips">${['Wake up', 'Gym', 'Medicine'].map((t) => `<button type="button" class="chip" aria-pressed="${d.label === t}" data-act="${A('al.label', t)}">${t}</button>`).join('')}</div></div>` +
    `<div class="field"><span class="field-label" id="al-r">Repeat</span><div class="chips cgrid4 tight" role="group" aria-labelledby="al-r">${[['once', 'Once'], ['wd', 'Weekdays'], ['we', 'Weekends'], ['all', 'Daily']].map((p) => `<button type="button" class="chip" aria-pressed="${presetOf(d.days) === p[0]}" data-act="${A('al.preset', p[0])}">${p[1]}</button>`).join('')}</div>` +
    `<div class="days" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button type="button" aria-pressed="${d.days.includes(i)}" data-act="${A('al.day', i)}" aria-label="${DAYL[i]}">${DAYN[i].slice(0, 2)}</button>`).join('')}</div></div>` +
    `<div class="field"><span class="field-label" id="al-s">Sound</span><ul class="list" role="radiogroup" aria-labelledby="al-s">${ringTones().map((t) => `<li class="tone"><button type="button" class="row" role="radio" aria-checked="${d.sound === t.id}" data-act="${A('al.tone', t.id)}"><span class="row-text"><span class="row-title">${esc(t.label)}</span></span>${d.sound === t.id ? ic('check', 'icon--s ok') : ''}</button>${ibtn(A("al.play", t.id), "volume-2", "Play " + t.label)}</li>`).join('')}${D.own ? `<li class="tone"><button type="button" class="row" role="radio" aria-checked="${d.sound === 'own'}" data-act="${A('al.tone', 'own')}"><span class="row-text"><span class="row-title ell">${esc(D.own.name)}</span></span>${d.sound === 'own' ? ic('check', 'icon--s ok') : ''}</button>${ibtn(A('al.play', 'own'), 'volume-2', 'Play your own sound')}</li>` : ''}</ul><label class="btn btn--s btn--secondary">${ic('upload', 'icon--s')}<span>${D.own ? 'Choose another file' : 'Use your own sound'}</span><input type="file" accept="audio/*" class="sr-only" data-chg="ck.al.file"></label></div>` +
    `<div class="field"><span class="field-label" id="al-m">To stop it</span><div class="chips cgrid2" role="group" aria-labelledby="al-m">${MISSIONS.map(([k, l]) => `<button type="button" class="chip" aria-pressed="${(d.mission || 'none') === k}" data-act="${A('al.mission', k)}">${l}</button>`).join('')}</div></div>` +
    `<div class="field"><span class="field-label" id="al-z">Snooze length</span><div class="chips cgrid4" role="group" aria-labelledby="al-z">${snz.map((m) => `<button type="button" class="chip" aria-pressed="${+d.snooze === m}" data-act="${A('al.snz', m)}">${m} min</button>`).join('')}</div></div>` +
    `<div class="field"><span class="field-label" id="al-x">Snoozes</span><div class="chips cgrid4" role="radiogroup" aria-labelledby="al-x">${[[0, 'No limit'], ...AL.SNOOZE_MAX.map((n) => [n, String(n)])].map(([n, l]) => `<button type="button" class="chip" role="radio" aria-checked="${(d.snoozeMax || 0) === n}" data-act="${A('al.smax', n)}">${l}</button>`).join('')}</div></div>` +
    `<div class="field"><span class="field-label" id="al-v">Volume</span><div class="chips cgrid2" role="radiogroup" aria-labelledby="al-v">${[[0, 'Full at once'], [1, 'Get louder slowly']].map(([n, l]) => `<button type="button" class="chip" role="radio" aria-checked="${!!d.ramp === !!n}" data-act="${A('al.ramp', n)}">${l}</button>`).join('')}</div></div>` +
    `<div class="field"><span class="field-label" id="al-b">After it stops</span><div class="chips cgrid2" role="radiogroup" aria-labelledby="al-b">${[[0, 'Nothing'], [1, 'Show my day']].map(([n, l]) => `<button type="button" class="chip" role="radio" aria-checked="${!!d.brief === !!n}" data-act="${A('al.brief', n)}">${l}</button>`).join('')}</div></div>` +
    (d.id && d.days.length ? `<div class="field">${btn(A('al.skip'), 'Skip the next one', 'btn--secondary', 'skip-forward')}<p class="field-help">The ${H.noun.toLowerCase()} stays; only that day is skipped.</p></div>` : '') +
    `<p class="foot-note">${esc(H.note)}</p>`,
    f: (d.id ? btn(A('al.del'), 'Delete', 'btn--neutral btn--del', 'trash-2') : btn(A('sheet.close'), 'Cancel', 'btn--neutral')) + `<button type="button" class="btn btn--s btn--primary" data-act="${A('al.save')}"${ok ? '' : ' disabled'}>${ic('check', 'icon--s')}Save</button>` };
}
export function timer(v, D) {
  const d = D.tm; if (!d) return null; const secs = (+d.min || 0) * 60 + Math.min(59, +d.sec || 0);
  return { t: 'New timer', b:
    `<div class="field"><label class="field-label" for="tm-n">Name</label><input id="tm-n" class="input" data-in="tm.name" maxlength="40" value="${esc(d.name)}" placeholder="Timer" autocomplete="off"><div class="chips cgrid2">${v.suggestions.map((s, i) => `<button type="button" class="chip" aria-pressed="${d.name === s[0] && (+d.min * 60 + +d.sec) === s[1]}" data-act="${A('tm.sug', i)}"><span class="ell">${esc(s[0])}</span> <span class="muted">${Math.round(s[1] / 60)} min</span></button>`).join('')}</div></div>` +
    `<div class="field"><span class="field-label" id="tm-l">Length</span><div class="chips cgrid4" role="group" aria-labelledby="tm-l">${[1, 3, 5, 10, 15, 20, 30, 60].map((m) => `<button type="button" class="chip" aria-pressed="${+d.min === m && !+d.sec}" data-act="${A('tm.min', m)}">${m} min</button>`).join('')}</div></div>` +
    `<div class="two-in"><div class="field"><label class="field-label" for="tm-m">Minutes</label><input id="tm-m" class="input" inputmode="numeric" data-in="tm.m" value="${esc(d.min)}" autocomplete="off"></div><div class="field"><label class="field-label" for="tm-s">Seconds</label><input id="tm-s" class="input" inputmode="numeric" data-in="tm.s" value="${esc(d.sec)}" autocomplete="off"></div></div>` +
    `<div class="field"><label class="field-label" for="tm-say">Or type it</label><input id="tm-say" class="input" data-in="tm.say" placeholder="simmer 12 minutes" autocomplete="off"></div>`,
    f: `<button type="button" class="btn btn--s btn--primary btn--block" data-act="${A('tm.start')}"${secs > 0 ? '' : ' disabled'}>${ic('play', 'icon--s')}<span>Start ${secs ? dur(secs) : ''} timer</span></button>` };
}
export function ring(v, D) {
  const r = v.ring; if (!r) return null; const H = v.H;
  if (r.kind === 'alarm') { const a = v.E.C.alarmById(r.id) || { time: r.time || '00:00', label: r.title, days: [], sound: r.sound }, m = v.p.snooze, ms = D.mission && D.mission.ring === r.key ? D.mission : null;
    const task = !ms ? '' : `<div class="field"><p class="wsec">To stop it</p><p class="t-title-2" role="status">${esc(ms.q)}</p>` + (ms.kind === 'steps' ? `<p>${Math.min(ms.count, ms.answer)} of ${ms.answer} steps</p>${btn(A('ring.walk'), 'Start counting', 'btn--secondary', 'footprints')}` : `<label class="field-label" for="ring-a">${ms.kind === 'puzzle' ? 'Answer' : 'Type it here'}</label><input id="ring-a" class="input" data-in="ring.answer" autocomplete="off" autocapitalize="off"${ms.kind === 'puzzle' ? ' inputmode="numeric"' : ''} value="${esc(D.answer || '')}">`) + (D.motionMsg ? `<p class="field-help">${esc(D.motionMsg)}</p>` : '') + '</div>';
    return { t: H.noun, scrim: 'ring.stop', b: `<div class="ring-c" role="alert"><span class="mk">${ic('alarm-clock')}</span><span class="big">${v.disp(a.time)}</span><span class="lbl ell">${esc(a.label || H.noun)}</span><p>${daysText(a.days || [])}</p>${AL.snoozeLeftText(a) ? `<p>${esc(AL.snoozeLeftText(a))}</p>` : ''}</div>` + task,
      f: (AL.canSnooze(a) ? btn(A('ring.snooze'), 'Snooze ' + m + ' min', 'btn--neutral', 'clock') : '') + btn(A('ring.stop'), 'Stop', 'btn--primary', 'square') };
  }
  if (r.kind === 'focus') return { t: 'Focus', scrim: 'ring.stop', b: `<div class="ring-c" role="alert"><span class="mk">${ic('target')}</span><span class="lbl">${esc(r.title)}</span><p>${v.f.phase === 'idle' ? 'Your minutes are saved.' : 'Next: ' + (v.f.phase === 'break' ? 'a break' : 'round ' + v.f.round)}</p></div>`, f: btn(A('ring.stop'), 'OK', 'btn--primary', 'check') };
  const t = v.timers.find((x) => x.id === r.id) || { name: r.title, total: 600 };
  return { t: 'Timer', scrim: 'ring.stop', b: `<div class="ring-c" role="alert"><span class="mk">${ic('timer')}</span><span class="big">0:00</span><span class="lbl">${esc(t.name)} is done</span><p>${dur(t.total)} timer</p></div>`, f: btn(A('ring.more'), '1 min more', 'btn--neutral', 'plus') + btn(A('ring.stop'), 'Stop', 'btn--primary', 'square') };
}
export { timeLabel };
