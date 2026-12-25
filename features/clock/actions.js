// Every control of the Clock feature: data-act="ck.<name>|<arg>" -> a function here. Names are the mockup's (al.*, tm.*, fo.*, sw.*, ring.*), plus the sheets Clock adds.
// `X` is the widget's toolbox: {E, auto, UI, D, change, show, closeSheet, redraw, refresh, say, audio, today}. A change returns the engine's {msg, undo}; an {error, message} shows plainly.
import { parseTime, PRESETS, dur } from '../../engines/clock/time.js';
import { parseDuration, suggestions } from '../../engines/clock/timers.js';
import { csv } from '../../engines/clock/focuslog.js';
import * as AL from '../../engines/clock/alarms.js';
import { CFG } from '../../engines/clock/config.js';
import { setHours } from '../../core/ui/time-text.js';
import { STARTERS, NAPS } from './starts.js';

export function createActions(X) {
  const { E, UI, D } = X, C = E.C, nm = (a) => String(a).split('|');
  const sug = () => suggestions(C.s.doc.recents, E.timers());
  const secsOf = (d) => (+d.min || 0) * 60 + Math.min(59, +d.sec || 0);
  const blank = () => ({ id: null, tstr: '7:00', label: '', days: [1, 2, 3, 4, 5], sound: 'chime', snooze: null, mission: 'none', snoozeMax: null, ramp: false, brief: false, pre: null, nag: null, code: '' });
  const act = {
    sheet: (arg, el) => { const p = String(arg).split(':'); if (p[0] === 'clock') UI.tab.sheet = p[1] || UI.tab.sheet || null; return X.show(p[0], el); },
    'sheet.close': () => X.closeSheet(),
    tab: (v) => { const p = v.split(':'); UI.tab[p[0]] = p[1]; return X.refresh(); },
    undo: () => {},
    openapp: () => X.openApp(),
    // alarms (reminders until the phone app exists)
    // a quick start: the new-reminder sheet with its name, time and days filled in
    'al.start': (k) => { const st = STARTERS[k]; if (!st) return; D.al = { ...blank(), tstr: st[1], label: st[0], days: [...PRESETS[st[2]]] }; return X.show('alarm'); },
    'al.new': () => { D.al = blank(); return X.show('alarm'); },
    'al.edit': (id) => { const a = C.alarmById(id); if (!a) return; D.al = { id: a.id, tstr: a.time.replace(/^0/, ''), label: a.label || '', days: [...(a.days || [])], sound: a.sound || 'chime', snooze: a.snooze || null, mission: a.mission || 'none', snoozeMax: a.snoozeMax || null, ramp: !!a.ramp, brief: !!a.brief, pre: a.pre || null, nag: a.nag || null, code: a.code || '' }; return X.show('alarm'); },
    'al.tog': (id) => X.change(() => E.toggleAlarm(id)),
    'al.time': (v) => { D.al.tstr = v; X.redraw(); }, 'al.label': (v) => { D.al.label = D.al.label === v ? '' : v; X.redraw(); },
    'al.day': (i) => { const d = D.al.days, k = d.indexOf(+i); if (k >= 0) d.splice(k, 1); else d.push(+i); X.redraw(); },
    'al.preset': (p) => { D.al.days = [...PRESETS[p]]; X.redraw(); }, 'al.tone': (t) => { D.al.sound = t; X.redraw(); }, 'al.snz': (m) => { D.al.snooze = D.al.snooze === +m ? null : +m; X.redraw(); }, 'al.smax': (m) => { D.al.snoozeMax = +m || null; X.redraw(); }, 'al.ramp': (v) => { D.al.ramp = v === '1'; X.redraw(); }, 'al.brief': (v) => { D.al.brief = v === '1'; X.redraw(); }, 'al.pre': (v) => { D.al.pre = +v || null; X.redraw(); }, 'al.nag': (v) => { D.al.nag = +v || null; X.redraw(); },
    'al.play': (t) => { if (t === 'own' && D.own) X.audio.setOwn(D.own.data); if (!X.audio.preview(t)) X.say('Sound is not available here'); },
    'al.mission': (m) => { D.al.mission = m; X.redraw(); },
    'al.file': (v, el) => { const f = el.files && el.files[0]; if (!f) return; if (!/^audio\//.test(f.type) || f.size > 3e6) return X.say('Pick a sound file under 3 MB', null, 'error');
      const rd = new FileReader(); rd.onload = async () => { D.own = { name: f.name, data: rd.result }; await C.kv.set('clock.ownSound', D.own); D.al.sound = 'own'; X.redraw(); }; rd.readAsDataURL(f); },
    'ring.walk': async () => { const M = await import('../../engines/clock/missions.js'), m = D.mission; if (!m) return; const count = m.kind === 'shake' ? M.shakeCounter() : M.stepCounter();
      const sum = () => { removeEventListener('devicemotion', move); if (D.mission === m) { D.mission = { ...M.makeMission('puzzle'), ring: m.ring }; D.motionMsg = m.kind === 'shake' ? 'This device did not feel the shakes. Solve the sum instead.' : 'This device did not count steps. Solve the sum instead.'; X.redraw(); } };
      let seen = false; const move = (e) => { const g = e.accelerationIncludingGravity; if (!g || g.x == null || D.mission !== m) return; seen = true; const n = count(g.x, g.y, g.z, e.timeStamp); if (n !== m.count) { m.count = n; X.redraw(); } if (n >= m.answer) removeEventListener('devicemotion', move); };
      try { const R = globalThis.DeviceMotionEvent; if (!R) return sum(); if (R.requestPermission && (await R.requestPermission()) !== 'granted') return sum(); } catch { return sum(); }
      addEventListener('devicemotion', move); setTimeout(() => { if (!seen) sum(); }, 4000); },
    'al.save': async () => { const d = D.al, t = parseTime(d.tstr); if (!t) return; const r = await E.saveAlarm({ time: t, label: d.label, days: d.days, sound: d.sound, snooze: d.snooze, mission: d.mission === 'none' ? null : d.mission, snoozeMax: d.snoozeMax || null, ramp: !!d.ramp, brief: !!d.brief, pre: d.pre || null, nag: d.nag || null, code: d.mission === 'scan' ? d.code || null : null }, d.id); X.closeSheet(); return X.finish(r); },
    'al.skip': async () => { const a = C.alarmById(D.al.id), n = a && AL.nextOccurrence(a, C.now(), C.zone()); if (!n) return; X.closeSheet(); return X.change(() => E.skipDate(a.id, n.date)); },
    'al.del': async () => { const d = D.al; X.closeSheet(); return X.change(() => E.removeAlarm(d.id)); },
    // timers
    'tm.quick': (m) => X.change(() => E.addTimer({ name: m + ' min timer', total: m * 60 })),
    'tm.nap': (i) => { const n = NAPS[+i]; if (!n) return; return X.change(() => E.addTimer({ name: n[1], total: n[0] * 60 })); },
    'tm.new': () => { D.tm = { name: '', min: 10, sec: 0 }; return X.show('timer'); },
    'tm.sug': (i) => { const s = sug()[+i]; if (!s) return; D.tm.name = s[0]; D.tm.min = Math.floor(s[1] / 60); D.tm.sec = s[1] % 60; X.redraw(); },
    'tm.min': (m) => { D.tm.min = +m; D.tm.sec = 0; X.redraw(); },
    'tm.start': async () => { const d = D.tm, s = secsOf(d); if (!s) return; X.closeSheet(); return X.change(() => E.addTimer({ name: d.name, total: s })); },
    'tm.go': (i) => { const s = sug()[+i]; if (s) return X.change(() => E.addTimer({ name: s[0], total: s[1] })); },
    'tm.pause': (id) => X.change(() => E.timerOp(id, 'pause')), 'tm.resume': (id) => X.change(() => E.timerOp(id, 'resume')), 'tm.del': (id) => X.change(() => E.removeTimer(id)),
    // focus
    'fo.preset': (i) => { const p = CFG.focus.presets[+i]; return X.change(() => E.setPrefs({ focus: { ...C.prefs().focus, work: p[0], brk: p[1], own: false } }), { quiet: true }); },
    // focus tags and your own lengths (rating gap 14): kept as the focus preferences, each change with Undo
    'fo.tag': (g) => { const was = C.prefs().focus; return X.change(async () => { await E.setPrefs({ focus: { ...C.prefs().focus, tag: was.tag === g ? '' : g } }); return { msg: was.tag === g ? 'No tag' : 'Tag: ' + g, undo: () => E.setPrefs({ focus: was }) }; }); },
    'fo.own': () => { const was = C.prefs().focus; return X.change(async () => { await E.setPrefs({ focus: { ...was, own: true } }); return null; }, { quiet: true }); },
    'fo.start': () => X.change(() => E.startFocus({})), 'fo.pause': () => X.change(() => E.pauseFocus()), 'fo.resume': () => X.change(() => E.resumeFocus()),
    'fo.add1': () => X.change(() => E.addFocus()), 'fo.skip': () => X.change(() => E.skipFocus()), 'fo.end': () => X.change(() => E.endFocus()),
    'fo.startlink': async (a) => { const [kind, id] = a.split(':'), L = D.links || { blocks: [], tasks: [] }, o = kind === 'block' ? L.blocks.find((b) => b.id === id) : L.tasks.find((t) => t.id === id); if (!o) return; X.closeSheet(); return X.change(() => E.startFocus({ [kind + 'Id']: id, label: o.activity || o.title || o.name })); },
    // stopwatch
    'sw.start': () => X.change(() => E.sw('start')), 'sw.stop': () => X.change(() => E.sw('stop')), 'sw.lap': () => X.change(() => E.sw('lap'), { quiet: true }), 'sw.reset': () => X.change(() => E.sw('reset')),
    // ringing
    'ring.stop': async () => { if (D.mission && X.E.ringing() && X.E.ringing().key === D.mission.ring) { const M = await import('../../engines/clock/missions.js'); if (!M.solved(D.mission, D.answer)) { D.motionMsg = D.mission.kind === 'steps' ? 'Keep walking.' : 'Not quite. Try again.'; return X.redraw(); } } D.mission = null; D.motionMsg = ''; X.audio.stop(); X.closeSheet(true); const was = X.E.ringing(), al = was && was.kind === 'alarm' ? C.alarmById(was.id) : null; await E.stopRing(); X.nextRing(); await X.refresh(); if (al && al.brief && !X.E.ringing()) return X.show('brief'); },
    // bedtime mode (rating gap 6): a screen setting and a sound, nothing stored, so there is nothing to undo
    'night.open': async () => { const S = await import('../../engines/clock/sleep.js'), last = (await C.kv.get('clock.night').catch(() => null)) || {}, nx = E.next(); if (!S.nightOn(D.night, C.now())) D.night = S.nightPlan({ sound: last.sound || '', minutes: last.minutes ?? 30, now: C.now(), nextMs: nx && nx.ms }); if (!D.night.sound) D.night.minutes = last.minutes ?? 30; X.syncAmbient(); await X.show('night'); const ok = await X.nightScreen(true); D.lockMsg = ok ? '' : 'This browser may let the screen turn off.'; X.redraw(); },
    'night.snd': async (id) => { const S = await import('../../engines/clock/sleep.js'), nx = E.next(); D.night = S.nightPlan({ sound: id, minutes: D.night ? D.night.minutes : 30, now: C.now(), nextMs: nx && nx.ms }); if (!id) D.night.minutes = 30; await C.kv.set('clock.night', { sound: id, minutes: D.night.minutes }); X.syncAmbient(); X.redraw(); },
    'night.len': async (m) => { const S = await import('../../engines/clock/sleep.js'), nx = E.next(); D.night = S.nightPlan({ sound: (D.night && D.night.sound) || '', minutes: +m, now: C.now(), nextMs: nx && nx.ms }); if (!D.night.sound) D.night.minutes = +m; await C.kv.set('clock.night', { sound: D.night.sound, minutes: +m }); X.syncAmbient(); X.redraw(); },
    'night.end': async () => { await X.nightScreen(false); X.closeSheet(); },
    // scan mission: read the code from a photo (BarcodeDetector), else the number typed under it
    'ring.scan': async (_, el) => { const f = el && el.files && el.files[0]; if (!f || !D.mission) return; try { const B = globalThis.BarcodeDetector; if (!B) throw new Error('none'); const img = await createImageBitmap(f), r = await new B().detect(img); D.answer = (r[0] && r[0].rawValue) || ''; D.motionMsg = D.answer ? '' : 'No code in that photo. Try again or type its number.'; } catch { D.motionMsg = 'This browser cannot read codes. Type the number under it.'; } X.redraw(); },
    'al.scan': async (_, el) => { const f = el && el.files && el.files[0]; if (!f || !D.al) return; try { const B = globalThis.BarcodeDetector; if (!B) throw new Error('none'); const r = await new B().detect(await createImageBitmap(f)); if (r[0]) D.al.code = r[0].rawValue; D.al.codeMsg = r[0] ? '' : 'No code in that photo.'; } catch { D.al.codeMsg = 'This browser cannot read codes. Type the number.'; } X.redraw(); },
    'brief.say': () => { const S = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null; if (!S || !D.brief) return; if (D.speaking) { S.cancel(); D.speaking = false; return X.redraw(); }
      const u = new SpeechSynthesisUtterance(D.brief.speech); u.onend = u.onerror = () => { D.speaking = false; X.redraw(); }; D.speaking = true; S.speak(u); return X.redraw(); },
    'ring.snooze': async () => { X.audio.stop(); X.closeSheet(true); const r = await E.snooze(); X.nextRing(); await X.finish(r); },
    'ring.more': async () => { X.audio.stop(); X.closeSheet(true); const r = await E.timerMore(60); X.nextRing(); await X.finish(r); },
    // world clock
    'map.add': async () => { const p = D.pick; if (!p) return; D.pick = null; const r = await E.addCity(p.tz, p.label, { lat: p.lat, lon: p.lon }); await X.show('map'); return X.finish(r); },
    'hist.del': (at) => X.change(async () => { const was = C.s.doc.history; await C.saveDoc({ history: was.filter((h) => String(h.at) !== String(at)) }); return { msg: 'Entry removed', undo: () => C.saveDoc({ history: was }) }; }),
    'city.add': async (a) => { const [tz, ...l] = nm(a); const r = await E.addCity(tz, l.join('|')); D.cityQ = ''; return X.finish(r); }, 'city.del': (id) => X.change(() => E.removeCity(id)),
    // settings
    'set.push': async (v, el) => { const r = el && el.checked === false ? await E.disablePush() : await E.enablePush(); D.pushMsg = r.error ? r.message : null; await X.show('settings'); return X.finish(r, true); },
    'set.native': async (v, el) => { const r = await E.useNative(!!(el && el.checked), 'alarmkit'); D.pushMsg = r.error ? r.message : null; await X.show('settings'); return X.finish(r, true); },
    settings: () => { X.closeSheet?.(); const tab = document.querySelector('[data-app="clock"] [data-lp="settings"], [data-lp="settings"]'); if (tab && tab.offsetParent && location.hash.startsWith('#clock')) { tab.click(); return null; } return import('../settings/go.js').then((g) => g.openSettings('clock')); },          // laptop: the gear tab          // Settings › Clock (Settings v2)
    'set.snz': (m) => X.change(() => E.setPrefs({ snooze: +m }), { quiet: true }), 'set.h24': (v, el) => { setHours(el.checked ? '24' : '12'); return X.change(() => E.setPrefs({ hour24: !!el.checked }), { quiet: true }); },     // the Hub's one Time setting, kept in Clock's prefs too
    'set.amb': (id) => X.change(() => E.setPrefs({ focus: { ...C.prefs().focus, ambient: id } }), { quiet: true }),
    'set.rounds': (n) => X.change(() => E.setPrefs({ focus: { ...C.prefs().focus, rounds: +n } }), { quiet: true }),
    'auto.info': (id) => { D.info = D.info === id ? null : id; X.redraw(); },
    'auto.mode': async (a) => { const auto = await X.getAuto(), [id, m] = nm(a); await auto.setMode(id, m); return X.show('settings'); },
    'auto.yes': async (id) => { const auto = await X.getAuto(), r = await auto.accept(id); await X.show('settings'); if (r.run) X.say('Done: ' + r.run.text, async () => { await auto.undo(r.run.id); await X.refresh(); }); },
    'auto.no': async (id) => { await (await X.getAuto()).dismiss(id); return X.show('settings'); },
    'auto.undo': async (id) => { await (await X.getAuto()).undo(id); await X.show('settings'); X.say('Undone'); },
    // sleep, goal, history, together
    'sleep.wake': async () => { const r = await E.wakeAlarm(); return X.finish(r); },
    'sleep.bed': (v, el) => X.change(() => E.setSleep({ bedOn: !!el.checked, wake: D.sleep.plan && D.sleep.plan.wake || (C.prefs().sleep || {}).wake })),
    'sleep.goal': (h) => X.change(() => E.setSleep({ goalHours: +h }), { quiet: true }),
    'sleep.log': (h) => X.change(() => E.logNight(C.today(), { hours: +h })),
    'goal.set': (m) => X.change(() => E.setGoal(m)), 'goal.export': () => X.download('focus-sessions.csv', csv(C.s.sessions, C.zone())),
    'hist.clear': () => X.change(() => E.clearHistory()),
    'tog.host': async () => { const r = await E.together('host'); if (r.room) D.room = r.room; return X.finish(r, true).then(() => X.show('together')); },
    'tog.join': async () => { const r = await E.together('join', (D.togCode || '').trim()); if (r.room) D.room = r.room; await X.show('together'); return X.finish(r, !r.error); },
    'tog.beat': async () => { const R = E.C.ext.rooms; if (!R || !D.room || !R.beat) return; try { D.room = await R.beat(D.room.id); X.redraw(); } catch { /* next beat */ } },
    'tog.leave': async () => { const r = await E.together('leave', D.room && D.room.id); D.room = null; await X.show('together'); return X.finish(r, true); },
  };
  const inputs = {
    'ring.answer': (v) => { D.answer = v; X.redraw(true); }, 'cv.time': (v) => { D.cv.time = v; X.redraw(true); }, 'cv.date': (v) => { D.cv.date = v; X.redraw(true); },
    'al.t': (v) => { D.al.tstr = v; X.redraw(); }, 'al.l': (v) => { D.al.label = v; X.redraw(true); }, 'al.code': (v) => { D.al.code = v; },
    'tm.name': (v) => { D.tm.name = v; }, 'tm.m': (v, t) => { D.tm.min = t.value = v.replace(/\D/g, '').slice(0, 3); X.redraw(true); }, 'tm.s': (v, t) => { D.tm.sec = t.value = v.replace(/\D/g, '').slice(0, 2); X.redraw(true); },
    'tm.say': (v) => { const p = parseDuration(v); if (p) { D.tm.name = p.name; D.tm.min = Math.floor(p.sec / 60); D.tm.sec = p.sec % 60; X.redraw(true, 'tm-say'); } },
    'fo.work': async (v) => { const FL = await import('../../engines/clock/focuslog.js'), p = C.prefs().focus, n = FL.lengthOf(v, CFG.focus.minWork, CFG.focus.maxWork, p.work); if (n !== p.work) await E.setPrefs({ focus: { ...p, work: n, own: true } }); }, 'fo.brk': async (v) => { const FL = await import('../../engines/clock/focuslog.js'), p = C.prefs().focus, n = FL.lengthOf(v, 0, CFG.focus.maxBreak, p.brk); if (n !== p.brk) await E.setPrefs({ focus: { ...p, brk: n, own: true } }); },
    'fo.label': (v) => { C.s.doc.prefs = { ...(C.s.doc.prefs || {}), focus: { ...C.prefs().focus, label: v.slice(0, CFG.focus.labelMax) } }; }, 'tog.code': (v) => { D.togCode = v.toUpperCase().replace(/[^A-Z0-9]/g, ''); }, 'city.q': (v) => { D.cityQ = v; X.redraw(true); },
  };
  return { act, inputs, dur };
}
