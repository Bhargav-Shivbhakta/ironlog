// The Pledge model for the widget and the sheets: one board built from the engine (engines/pledge), plus the plain words for each row.
// Status words here are the person's: 'active', 'kept' (every tick you need; prize waiting), 'failed' (too many misses), 'claimed' (prize taken).
import { addDays, weekday as dow, daysBetween, startOfWeek, weekStartIndex } from '../../engines/time/civil.js';
import { SRC } from '../../engines/pledge/sources.js';
import { isDue, weekNow } from '../../engines/pledge/core.js';
import { clock } from '../../engines/pledge/stats.js';

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], WDL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEK = WD;
const mon = (d) => (dow(d) + 6) % 7;                                // Monday first
export const dayName = (d) => { const [y, m, x] = d.split('-').map(Number); return WDL[mon(d)] + ' ' + x + ' ' + MON[m - 1]; };
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

export function createModel({ engine, today, people = () => [], me = () => '', kv = null }) {
  const m = { engine, kv, b: null, ui: { sel: null, tab: 'today' } };
  const T = () => today();
  async function load() {
    await engine.load(); const t = T(), raw = engine.list();
    const rows = raw.map((p) => { const v = engine.view(p), c = engine.calc(p), st = c.status === 'claimed' ? 'claimed' : c.status === 'earned' ? 'kept' : c.status === 'failed' ? 'failed' : 'active';
      return { id: p.id, p, v, c, st, dueToday: st === 'active' && isDue(v, t) && p.mode !== 'milestone', today: !!(v.log && v.log[t]), linked: p.kind === 'linked', quit: !!p.quit }; });
    m.b = { today: t, rows }; if (!m.ui.sel || !rows.some((r) => r.id === m.ui.sel && r.st === 'active')) { const a = rows.find((r) => r.st === 'active'); m.ui.sel = a ? a.id : null; }
    return m.b;
  }
  const rows = () => (m.b ? m.b.rows : []), row = (id) => rows().find((r) => r.id === id) || null;
  const active = () => rows().filter((r) => r.st === 'active'), due = () => active().filter((r) => r.dueToday), kept = () => due().filter((r) => r.today);
  const nextSelf = () => due().find((r) => !r.today && !r.linked && !r.quit) || null;
  const best = () => active().reduce((a, r) => Math.max(a, r.c.streak), 0);
  // the order on the widget: still to tick, then done today, then resting
  const order = () => active().slice().sort((x, y) => (x.dueToday ? 0 : 2) + (x.today || x.linked ? 1 : 0) - ((y.dueToday ? 0 : 2) + (y.today || y.linked ? 1 : 0)));
  const finished = () => rows().filter((r) => r.st === 'kept' || r.st === 'failed'), claimed = () => rows().filter((r) => r.st === 'claimed');
  const prizeOf = (r) => (r.p.prize && r.p.prize.name) || '';
  const srcName = (p) => (p.src && SRC[p.src.type] ? (SRC[p.src.type].g === 'Outside' ? SRC[p.src.type].label.split(' ')[0] : SRC[p.src.type].g) : 'another app');
  // the short line under a pledge name
  function sub(r, short) {
    const { p, c } = r, left = plural(c.daysLeft, 'day') + ' left', pz = prizeOf(r), wk = r.st === 'active' && weekNow(r.v, b().today);
    if (wk && !r.linked) return (wk.met ? 'This week’s target is met' : wk.t + ' of ' + wk.q + ' this week') + ' · ' + left;
    if (wk && r.linked) return (wk.met ? 'This week’s target is met' : wk.t + ' of ' + wk.q + ' this week') + ' · ' + left;
    if (r.linked && r.dueToday) { const at = p.at && p.at[b().today]; return r.today ? 'Ticked itself from ' + srcName(p) + (at != null ? ' at ' + clock(at) : '') : 'Ticks itself from ' + srcName(p); }
    if (r.quit && r.dueToday) return 'Kept unless you slip · ' + c.streak + '-day streak';
    if (!r.dueToday && r.st === 'active') return 'Rest day · ' + c.streak + '-day streak';
    return c.streak + '-day streak · ' + (short || !pz ? left : left + ' · ' + plural(c.need, 'more tick') + ' for ' + pz);
  }
  const b = () => m.b;
  // this week, from the person's first day (Language and region): one stamp per day
  function week(r) {
    const t = b().today, s = startOfWeek(t), end = r.c.end, out = [];
    for (let k = 0; k < 7; k++) { const d = addDays(s, k); let cls, state;
      if (d < r.p.start || d > end) { cls = 'none'; state = 'not in this pledge'; } else if (!isDue(r.v, d) && !(r.v.log && r.v.log[d])) { cls = 'rest'; state = 'rest day'; }
      else if (r.v.log && r.v.log[d]) { cls = 'on'; state = 'kept'; } else if (d < t) { cls = 'miss'; state = 'missed'; } else { cls = 'open'; state = 'not yet'; }
      out.push({ date: d, label: WD[mon(d)], cls: cls + (d === t ? ' today' : ''), state, ok: !r.linked && !r.quit && d <= t && cls !== 'none' && cls !== 'rest' }); }
    return out;
  }
  // every day of the pledge as calendar cells (Monday first), with the blank cells before day one
  function calendar(r) {
    const t = b().today, cells = []; const n = daysBetween(r.p.start, r.c.end) + 1;
    for (let i = 0; i < n; i++) { const d = addDays(r.p.start, i); let cls, state; const on = !!(r.v.log && r.v.log[d]);
      if (!isDue(r.v, d) && !on) { cls = 'rest'; state = 'rest day'; } else if (on) { cls = 'on'; state = 'kept'; } else if (d < t) { cls = 'miss'; state = 'missed'; } else if (d === t) { cls = 'open'; state = 'not yet'; } else { cls = 'fut'; state = 'to come'; }
      cells.push({ date: d, n: +d.slice(8), cls: cls + (d === t ? ' today' : ''), state, ok: !r.linked && !r.quit && d <= t && cls !== 'rest' }); }
    return { pad: (mon(r.p.start) - weekStartIndex() + 7) % 7, cells };          // blank cells before day one, in a week drawn from the person's first day
  }
  // actions: each returns {msg, undo?} for the toast
  const note = (res, ok, off) => (res.error ? { msg: res.message || 'Could not do that', noUndo: true, err: true } : { msg: res.on === false ? off : ok, undo: res.undo });
  async function check(id, date) {
    const r = row(id); if (!r) return null; const res = await engine.tick(id, date); await load();
    if (res.error === 'linked') return { msg: res.message, noUndo: true };
    if (res.short) return { msg: 'Not quite there yet · ' + res.value + ' of ' + res.need, undo: res.undo };
    const n = row(id), wkn = n && n.st === 'active' && weekNow(n.v, b().today), all = due().length && kept().length === due().length;
    return note(res, (date && date !== b().today ? dayName(date).replace(/ \d.*/, '') + ' ticked' : 'Checked in') + ' · ' + (wkn ? (wkn.met ? 'this week’s target is met' : wkn.t + ' of ' + wkn.q + ' this week') : (n ? n.c.streak : 0) + '-day streak') + (!date && all ? ' · every pledge kept today' : ''), (date && date !== b().today ? dayName(date).replace(/ \d.*/, '') + ' unticked' : 'Check-in undone') + ' · ' + r.p.title);
  }
  async function claim(id) { const r = row(id), res = await engine.claim(id); await load(); return res.error ? { msg: res.message, noUndo: true } : res.waiting ? { msg: 'Sent to ' + (r && r.p.referee ? 'your referee' : 'your partner') + ' to confirm', undo: res.undo } : { msg: 'Claimed. You earned it' + (r && prizeOf(r) ? ': ' + prizeOf(r) : ''), undo: res.undo }; }
  async function restart(id) { const res = await engine.restart(id); await load(); return res.error ? { msg: res.message, noUndo: true } : { msg: 'Started again today · day 1 of ' + row(id).c.totalDue, undo: res.undo }; }
  const weekOf = (r) => (r && r.st === 'active' ? weekNow(r.v, b().today) : null);
  Object.assign(m, { weekOf, load, rows, row, active, due, kept, nextSelf, best, order, finished, claimed, prizeOf, srcName, sub, week, calendar, check, claim, restart, T, people, me, name: (u) => (people().find((x) => x.uid === u) || {}).name || 'Someone' });
  return m;
}
