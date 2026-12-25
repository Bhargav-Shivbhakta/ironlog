// Clock on a laptop, as drawn in design/laptop-pages-a.html (clock-*): Overview, Reminders, Timers, Focus, Stopwatch, World, History. Every control is the
// widget's own data-act="ck.<name>"; detail, new, settings, map, converter and ringing are the widget's sheets, which sit on the right.
import { mountPage, ic, esc, btn, ibtn, ring, empty } from '../laptop/shell.js';
import { STARTERS, NAPS } from './starts.js';
import { viewOf, dur, DAYL, goodTime, depthOf } from './model.js';
import { daysText } from '../../engines/clock/time.js';
import { CFG } from '../../engines/clock/config.js';
import * as FL from '../../engines/clock/focuslog.js';

const UI = { tab: {}, coords: null };
const dayLong = (key) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(key + 'T12:00:00Z'));
const clockHM = (t) => { const m = /^(\S+)\s?(AM|PM)?$/i.exec(t) || [null, t, '']; return `${esc(m[1])}${m[2] ? `<small>${m[2]}</small>` : ''}`; };
const addBtn = (label, act) => btn(act, label, 'pri', 'plus');
const reminders = (v) => v.byTime.map((a) => `<div class="lp-krem${a.on ? '' : ' off'}"><button type="button" class="lp-tx" data-act="ck.al.edit|${a.id}" aria-label="Edit ${esc(v.H.noun.toLowerCase())} ${esc(v.disp(a.time))}"><b>${clockHM(v.disp(a.time))}</b><span>${esc(a.label || v.H.noun)}, ${esc(daysText(a.days || []).toLowerCase())}</span></button><input type="checkbox" class="toggle" role="switch"${a.on ? ' checked' : ''} data-act="ck.al.tog|${a.id}" aria-label="${esc(v.H.noun)} ${esc(v.disp(a.time))} ${esc(a.label || '')}"></div>`).join('');
const citiesStrip = (v) => (v.cities.length ? `<div class="lp-blk"><div class="lp-blkh"><h2 class="lp-hh">World</h2><button type="button" class="lp-btn lp-btn--ghost" data-lp="world">See all</button></div><div class="lp-kv">${v.cities.slice(0, 3).map((c) => `<div><b data-live="city:${c.id}">${esc(c.text.replace(/^0/, ''))}</b><span>${esc(c.label)}, ${esc(c.rel)}</span></div>`).join('')}</div></div>` : '');
const running = (v) => {
  const rows = v.timers.filter((t) => t.run).map((t) => `<div class="lp-rw">${ring(44, 100 * v.tLeft(t) / Math.max(1, t.total), 5)}<div class="lp-tx"><b>${esc(t.name)}</b><span><i data-live="t:${t.id}" style="font-style:normal">${dur(v.tLeft(t))}</i> left of ${dur(t.total)}</span></div>${ibtn('ck.tm.pause|' + t.id, 'pause', 'Pause ' + t.name + ' timer')}</div>`);
  if (v.focusOn) rows.push(`<div class="lp-rw">${ring(44, v.fProg, 5)}<div class="lp-tx"><b>Focus${v.f.label && v.f.label !== 'Focus' ? ', ' + esc(v.f.label) : ''}</b><span><i data-live="focus" style="font-style:normal">${dur(v.fLeft)}</i> left, round ${v.f.round} of ${v.f.rounds}</span></div>${v.f.paused ? ibtn('ck.fo.resume', 'play', 'Resume focus') : ibtn('ck.fo.pause', 'pause', 'Pause focus')}</div>`);
  return rows.length ? `<div class="lp-card"><h2 class="lp-hh">Running</h2>${rows.join('')}</div>` : '';
};
const pages = {
  settings: () => '<div data-sv-tab="clock"></div>',          // Settings › Clock, drawn in the tab (features/settings/page.js mountTab)
  overview(v, x) {
    const n = v.next, bed = x.sleep && x.sleep.plan;
    const next = n ? `<div class="lp-rw"><span class="lp-ci a">${ic('bell')}</span><div class="lp-tx"><b>Next: ${esc(n.alarm.label || v.H.noun)} at ${esc(v.disp(n.alarm.time))}</b><span>${esc(v.when(n))}</span></div>${btn('ck.al.edit|' + n.alarm.id, 'Open')}</div>` : '';
    const sleep = `<div class="lp-rw"><span class="lp-ci">${ic('bed')}</span><div class="lp-tx"><b>${bed && bed.bed ? 'Bedtime ' + esc(v.disp(bed.bed)) : 'Sleep and wake'}</b><span>${bed && bed.wake ? 'Before wake up at ' + esc(v.disp(bed.wake)) : 'Set a wake time and a bedtime reminder'}</span></div>${btn('ck.sheet|sleep', 'Sleep and wake')}</div>`;
    const focus = `<div class="lp-rw" style="border:0">${ring(84, v.meter.pct, 8, `<b style="font-size:var(--type-title-2-size)">${v.meter.minutes}</b><small style="font-size:var(--type-footnote-size)">min</small>`)}<div class="lp-tx"><b style="font-weight:600;font-size:var(--type-headline-size)">Focus today</b><span>${v.meter.minutes} of ${v.meter.goal} min goal</span></div></div>`;
    return `<div class="lp-cols"><div><p class="lp-hero" data-live="clock">${esc(v.clock)}</p><p class="lp-heroDate">${esc(dayLong(x.today))}</p>${next}${sleep}${citiesStrip(v)}</div><div class="lp-stack">${running(v)}${focus}</div></div>`;
  },
  reminders(v) {
    if (!v.byTime.length) return empty('alarm-clock', `No ${v.H.plural.toLowerCase()} yet`, 'Set one to wake up, take medicine or leave on time.', addBtn('New ' + v.H.noun.toLowerCase(), 'ck.al.new') + Object.entries(STARTERS).map(([k, [name, t]]) => btn('ck.al.start|' + k, esc(name) + ' ' + v.disp(t), 'sec', k === 'wake' ? 'sunrise' : 'bed')).join('') + btn('ck.sheet|sleep', 'Sleep and wake', 'sec', 'bed'));
    return `<div class="lp-cols"><div>${reminders(v)}</div><div class="lp-stack"><div class="lp-card"><h2 class="lp-hh">When the app is closed</h2><p class="lp-lead" style="margin-bottom:12px">Notifications ring when the app is not open, once you switch them on.</p>${btn('ck.sheet|settings', 'Notifications', 'sec', 'bell')}</div><div class="lp-form"><button type="button" class="lp-fr" data-act="ck.sheet|settings"><span>Snooze length</span><span class="v">${v.snooze || ''} min</span>${ic('chevron-right')}</button></div></div></div>`;
  },
  timers(v) {
    const cards = v.timers.map((t) => `<div class="lp-ktimer">${ring(150, 100 * v.tLeft(t) / Math.max(1, t.total), 8, `<b style="font-size:var(--type-title-1-size)" data-live="t:${t.id}">${dur(v.tLeft(t))}</b><small>of ${dur(t.total)}</small>`)}<b class="lp-kl">${esc(t.name)}</b><div class="lp-ka">${t.run ? btn('ck.tm.pause|' + t.id, 'Pause', 'sec', 'pause') : btn('ck.tm.resume|' + t.id, 'Start', 'pri', 'play')}${ibtn('ck.tm.del|' + t.id, 'x', 'Delete ' + t.name + ' timer')}</div></div>`).join('');
    const sug = v.suggestions.filter((s) => !v.timers.some((t) => t.name === s[0])).slice(0, 6);
    return (cards ? `<div class="lp-tm">${cards}</div>` : `<p class="lp-lead">No timers. Tap a length to start one.</p>`) +
      `<div class="lp-blk"><h2 class="lp-hh">Quick start</h2><div class="lp-chips">${[1, 3, 5, 10, 15, 25, 60].map((m) => `<button type="button" class="lp-chip" data-act="ck.tm.quick|${m}">${m === 60 ? '1 hour' : m + ' min'}</button>`).join('')}</div></div>` +
      `<div class="lp-blk"><h2 class="lp-hh">Nap</h2><div class="lp-chips">${NAPS.map(([m, n], i) => `<button type="button" class="lp-chip" data-act="ck.tm.nap|${i}">${n} ${m} min</button>`).join('')}</div></div>` +
      (sug.length ? `<div class="lp-blk"><h2 class="lp-hh">Suggested</h2><div class="lp-chips">${sug.map((s) => `<button type="button" class="lp-chip" data-act="ck.tm.go|${v.suggestions.indexOf(s)}">${ic('timer')}${esc(s[0])}, ${Math.round(s[1] / 60)} min</button>`).join('')}</div></div>` : '');
  },
  focus(v) {
    const f = v.f, on = v.focusOn;
    const left = `<div class="lp-kfocus">${ring(300, on ? v.fProg : 0, 14, `<b class="lp-big"${on ? ' data-live="focus"' : ''}>${on ? dur(v.fLeft) : dur(v.prefsFocus.work * 60)}</b><small>${on ? (f.phase === 'work' ? 'left' : 'break') : 'ready'}</small>`)}` +
      (on ? `<b class="lp-kl">${esc(f.label || 'Focus')}</b><span class="lp-lead">Round ${f.round} of ${f.rounds}${f.paused ? ', paused' : ''}</span><div class="lp-ka">${f.paused ? btn('ck.fo.resume', 'Resume', 'pri', 'play') : btn('ck.fo.pause', 'Pause', 'pri', 'pause')}${btn('ck.fo.skip', f.phase === 'work' ? 'Skip to break' : 'Skip break', 'sec', 'skip-forward')}${btn('ck.fo.end', 'End focus')}</div>`
        : `<div class="lp-ka">${btn('ck.fo.start', 'Start focus', 'pri', 'play')}</div>`) + '</div>';
    const right = `<div class="lp-stack"><div><h2 class="lp-hh">Length</h2><div class="lp-chips">${CFG.focus.presets.map((p, i) => `<button type="button" class="lp-chip" data-act="ck.fo.preset|${i}" aria-pressed="${v.prefsFocus.work === p[0]}">${p[0]} and ${p[1]} min</button>`).join('')}</div></div>` +
      `<div class="lp-form">${[['Rounds', v.prefsFocus.rounds || ''], ['Goal a day', v.meter.goal + ' min'], ['Sound', v.prefsFocus.ambient || 'None']].map(([l, val]) => `<button type="button" class="lp-fr" data-act="ck.sheet|${l === 'Goal a day' ? 'goal' : 'settings'}"><span>${l}</span><span class="v">${esc(String(val))}</span>${ic('chevron-right')}</button>`).join('')}</div>` +
      `<div>${[['target', 'Focus on a block or task', 'link'], ['users', 'Focus together', 'together']].map(([i, t, s]) => `<button type="button" class="lp-rw" style="width:100%" data-act="ck.sheet|${s}"><span class="lp-ci">${ic(i)}</span><span class="lp-tx"><b>${t}</b></span>${ic('chevron-right')}</button>`).join('')}</div></div>`;
    return `<div class="lp-cols">${left}${right}</div>`;
  },
  stopwatch(v) {
    const ms = v.swMs, laps = v.splits || [];
    return `<div class="lp-cols"><div class="lp-kfocus" style="padding-top:60px"><div class="lp-kbig" data-live="sw">${v.swFmt(ms)}</div><span class="lp-lead">${v.sw.run ? (laps[0] ? 'Lap ' + laps[0].n + ', ' + v.swFmt(laps[0].split) : 'Running') : ms ? 'Stopped' : 'Ready'}</span><div class="lp-ka" style="margin-top:30px">` +
      (v.sw.run ? btn('ck.sw.lap', 'Lap', 'sec lp-btn--big') + btn('ck.sw.stop', 'Stop', 'red lp-btn--big') : btn('ck.sw.reset', 'Reset', 'sec lp-btn--big', '', ms ? '' : ' disabled') + btn('ck.sw.start', ms ? 'Resume' : 'Start', 'pri lp-btn--big')) +
      `</div></div><div><h2 class="lp-hh">Laps</h2>${laps.length ? `<table class="lp-tbl"><thead><tr><th>Lap</th><th class="n">Time</th></tr></thead><tbody>${laps.map((l) => `<tr><td>Lap ${l.n}${l.best ? ', best' : l.worst ? ', slowest' : ''}</td><td class="n">${v.swFmt(l.split)}</td></tr>`).join('')}</tbody></table>` : '<p class="lp-lead">Laps show here while it runs.</p>'}</div></div>`;
  },
  world(v) {
    const call = goodTime(v);
    const row = (c) => `<div class="lp-krem"><span class="lp-ci${c.night ? '' : ' a'}">${ic(c.night ? 'moon' : 'sun')}</span><div class="lp-tx"><b class="city">${esc(c.label)}</b><span>${c.rel === 'Here' ? 'Here' : (c.day === 'tomorrow' ? 'Tomorrow' : c.day === 'yesterday' ? 'Yesterday' : 'Today') + ', ' + esc(c.rel)}</span>${depthOf(v, c) ? `<span>${esc(depthOf(v, c))}</span>` : ''}</div><b class="lp-kt" data-live="city:${c.id}">${clockHM(c.text.replace(/^0/, ''))}</b>${c.rel === 'Here' ? '<span style="width:32px"></span>' : ibtn('ck.city.del|' + c.id, 'x', 'Remove ' + c.label)}</div>`;
    return `<div class="lp-cols"><div>${v.cities.map(row).join('') || '<p class="lp-lead">No cities yet.</p>'}</div><div class="lp-stack"><div class="lp-row">${btn('ck.sheet|map', 'World map', 'sec', 'globe')}${btn('ck.sheet|convert', 'Convert a time', 'sec', 'clock')}</div>${call ? `<div class="lp-card"><h2 class="lp-hh">Good time to call</h2><p class="lp-lead">${esc(call)}</p></div>` : ''}</div></div>`;
  },
  history(v, x) {
    const h = x.history, days = new Map(); h.forEach((e) => { const k = e.day; if (!days.has(k)) days.set(k, []); days.get(k).push(e); });
    const week = x.week, top = Math.max(1, ...week.map((w) => w.min)), total = week.reduce((n, w) => n + w.min, 0);
    return `<div class="lp-cols"><div>${h.length ? `<table class="lp-tbl"><thead><tr><th>When</th><th>What</th><th class="n">Minutes</th><th></th></tr></thead><tbody>${[...days].map(([k, l]) => `<tr class="grp"><td colspan="4">${esc(k === x.today ? 'Today' : dayLong(k))}</td></tr>` + l.map((e) => `<tr><td class="lite">${esc(e.time)}</td><td>${esc(e.what)}</td><td class="n">${e.min != null ? Number(e.min) || 0 : ''}</td><td class="n">${e.at ? ibtn('ck.hist.del|' + e.at, 'trash-2', 'Delete this entry') : ''}</td></tr>`).join('')).join('')}</tbody></table>` : '<p class="lp-lead">Nothing has rung or run yet.</p>'}</div>` +
      `<div><h2 class="lp-hh">Focus, last 7 days</h2><div class="lp-bars" role="img" aria-label="Focus minutes: ${week.map((w) => w.min).join(', ')}">${week.map((w) => `<div><span class="g"><i style="height:${Math.round(100 * w.min / top)}%"></i></span>${w.label}</div>`).join('')}</div><div class="lp-kv" style="margin-top:14px"><div><b>${Math.floor(total / 60)} h ${total % 60} min</b><span>This week</span></div><div><b>${Math.round(total / 7)} min</b><span>A day on average</span></div></div></div></div>`;
  },
};

// what the history page shows: finished focus sessions and the log of what rang
function historyData(E) {
  const C = E.C, zone = C.zone(), fmt = (at, l, o) => new Intl.DateTimeFormat(l, { timeZone: zone, ...o }).format(new Date(at));
  const day = (at) => fmt(at, 'en-CA'), time = (at) => fmt(at, 'en-GB', { hour: '2-digit', minute: '2-digit' });
  const sessions = (C.s.sessions || []).map((s) => ({ t: s.startedAt || null, day: s.date, what: s.task || 'Focus', min: s.minutes }));
  const rang = E.history().filter((h) => h.type !== 'focus').map((h) => ({ t: h.at, day: day(h.at), what: [h.title, h.meta].filter(Boolean).join(', ') || h.type, at: h.at }));
  const history = [...sessions, ...rang].filter((e) => e.day).sort((a, b) => String(b.day).localeCompare(String(a.day)) || new Date(b.t || 0) - new Date(a.t || 0)).slice(0, 60).map((e) => ({ ...e, time: e.t ? time(e.t) : '' }));
  const week = FL.week(C.s.sessions || [], C.today(), zone).map((d) => ({ label: DAYL[(new Date(d.date + 'T12:00:00Z').getUTCDay() + 6) % 7][0], min: d.minutes }));
  return { history, week };
}

export async function mountLaptop(el, { handle, tab }) {
  const { widget, engine: E } = handle;
  const page = mountPage(el, { app: 'clock', title: 'Clock', tab: tab || 'overview',
    tabs: [['overview', 'Overview'], ['reminders', 'Reminders'], ['timers', 'Timers'], ['focus', 'Focus'], ['stopwatch', 'Stopwatch'], ['world', 'World'], '|', ['history', 'History'], ['settings', ic('settings') + '<span class="sr-only">Settings</span>']],     // the gear: Clock settings (Settings v2)
    draw: async (t) => {
      await widget.ensure(); if (t === 'world' && !UI.coords) { try { UI.coords = (await import('../../engines/clock/geo-data.js')).TZ_COORDS; } catch { UI.coords = null; } }
      const v = viewOf(E, UI), x = { today: E.C.today(), sleep: null, ...(t === 'history' ? historyData(E) : {}) };
      v.snooze = E.C.prefs().snooze; v.prefsFocus = { ...v.prefsFocus, rounds: E.C.prefs().focus.rounds, ambient: E.C.prefs().focus.ambient };
      if (t === 'overview') x.sleep = { plan: await E.sleepPlan().catch(() => null) };
      const primary = t === 'timers' ? addBtn('New timer', 'ck.tm.new') : t === 'world' ? addBtn('Add a city', 'ck.sheet|world') : t === 'history' ? btn('ck.goal.export', 'Export CSV', 'sec', 'download') + btn('ck.hist.clear', 'Clear') : t === 'focus' || t === 'stopwatch' ? '' : addBtn('New ' + v.H.noun.toLowerCase(), 'ck.al.new');
      return { body: pages[t](v, x), tools: primary, counts: { reminders: v.byTime.filter((a) => a.on).length, timers: v.timers.length },
        more: [[['globe', 'World time', 'ck.sheet|world'], ['bed', 'Sleep and wake', 'ck.sheet|sleep'], ['users', 'Focus together', 'ck.sheet|together']], [['chart-column', 'Insights', 'ck.sheet|insights']], [['settings', 'Clock settings', 'ck.settings']]] };
    } });
  widget.setHost({ inspect: () => (el.isConnected && page.S.tab === 'reminders' ? page.panel : null), refresh: () => (el.isConnected ? page.draw() : null), live: (set) => el.isConnected && set(el) });
  await page.draw();
  return page;
}
