// What the views need, from the engine: one plain object per draw. No HTML here.
import * as AL from '../../engines/clock/alarms.js';
import * as TM from '../../engines/clock/timers.js';
import * as FC from '../../engines/clock/focus.js';
import * as SW from '../../engines/clock/stopwatch.js';
import * as FL from '../../engines/clock/focuslog.js';
import * as CT from '../../engines/clock/cities.js';
import { hhmm, DAYN, DAYL, MONL, label, dur, pad2 } from '../../engines/clock/time.js';
import { CFG } from '../../engines/clock/config.js';
import { toZone } from '../../engines/time/civil.js';
import { callTimes } from '../../engines/clock/convert.js';
import { hour24, timeText } from '../../core/ui/time-text.js';

export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export { DAYN, DAYL, MONL, dur, pad2 };
// ui: {tab: {key: tabName}, coords}
let memo = { key: '', rows: [] };                                            // world rows change once a minute, not every second
export function viewOf(E, ui) {
  const C = E.C, now = C.now(), zone = C.zone(), p = C.prefs(), H = E.honest(), z = toZone(now, zone), use24 = hour24();     // the Hub's one Time setting (core/ui/time-text.js), not a Clock-only choice
  const disp = (t) => timeText(t) || String(t), alarms = E.alarms(), next = E.next(), timers = E.timers(), f = E.focus(), focusOn = FC.running(f);
  const run = timers.filter((t) => t.run && !t.rang), meter = E.focusMeter(), cities = (() => { const key = [Math.floor(now / 60000), zone, use24, ui.coords ? 1 : 0, JSON.stringify(E.cities())].join('|'); if (memo.key !== key) memo = { key, rows: CT.rows(E.cities(), now, zone, { use24, coords: ui.coords || null }) }; return memo.rows; })(), sw = E.stopwatch();
  const autoTab = () => (focusOn ? 'focus' : timers.length ? 'timers' : sw.run ? 'sw' : 'alarms');
  const when = (n) => (n ? AL.whenWord(n.ms, now, zone) : '');
  return { E, now, zone, p, H, use24, disp, coords: ui.coords || null, alarms, byTime: AL.byTime(alarms), next, timers, run, f, focusOn, meter, cities, sw, z, clock: disp(hhmm(z.hour, z.minute)),
    dateS: DAYN[z.weekday] + ' ' + +z.date.slice(8) + ' ' + MON[+z.date.slice(5, 7) - 1], dateL: DAYL[z.weekday] + ' ' + +z.date.slice(8) + ' ' + MONL[+z.date.slice(5, 7) - 1],
    autoTab, tabOf: (key) => (ui.tab && ui.tab[key]) || autoTab(), when,
    nextShort: next ? (({ today: 'Today', tomorrow: 'Tmrw' })[when(next)] || when(next)) + ' ' + disp(next.alarm.time) : 'None on',
    nextText: next ? H.noun + ' ' + when(next) + ' ' + disp(next.alarm.time) : 'No ' + H.plural.toLowerCase() + ' on',
    tLeft: (t) => TM.left(t, now), tProg: (t) => TM.progress(t, now) * 100, tEnds: (t) => disp(hhmm(toZone(TM.endsAt(t, now), zone).hour, toZone(TM.endsAt(t, now), zone).minute)),
    fLeft: FC.leftSec(f, now), fProg: FC.progress(f, now) * 100, swMs: SW.elapsed(sw, now), swFmt: (ms) => SW.fmt(ms, 1), splits: SW.splits(sw.laps),
    suggestions: TM.suggestions(E.C.s.doc.recents, timers).slice(0, 4), presets: CFG.focus.presets, goal: FL.goalOf(E.C.s.doc.focusGoal), prefsFocus: p.focus,
    ring: E.ringing(), history: E.history(), live: ui.live || {} };
}

// "Good time to call", in one sentence, in my own time ('' when I have no city elsewhere or my calling day is over)
export function goodTime(v) {
  const rows = callTimes({ ms: v.now, home: v.zone, cities: v.E.cities() }); if (!rows.length) return '';
  const at = (m) => v.disp(pad2(Math.floor(m / 60) % 24) + ':' + pad2(m % 60)).replace(':00', '');
  return rows.map((r) => r.label + (r.allDay ? (r.now ? ' all day' : ' from ' + at(r.from)) : r.now ? ' until ' + at(r.to) + ' your time' : ' from ' + at(r.from) + ' to ' + at(r.to) + ' your time')).join(', ') + '.';
}
// World time depth (rating gap 8): sunrise and sunset there, and a clock change within two weeks. One quiet line per city.
export const depthOf = (v, c) => { const raw = v.E.cities().find((x) => x.id === c.id) || c, d = CT.depth(raw, v.now, { use24: v.use24, coords: v.coords }); return [d.sunText, d.shiftText].filter(Boolean).join(' \u00b7 '); };
