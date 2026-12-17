// 30-day simulation per persona. `node engines/notify/sim/run.js [persona]` prints the counts per day. Used by test/simulation.test.js.
import { createNotify, newState } from '../index.js';
import { zonedToEpoch, addDays } from '../../time/civil.js';
import { sensitiveText } from '../privacy.js';
import { best } from '../learn.js';
import { PERSONAS, mulberry, dayNotices } from './personas.js';

export const START = '2026-12-01', DAYS = 30, STEP = 5 * 60000;
const circ = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };
export async function simulate(p, { days = DAYS } = {}) {
  const rnd = mulberry(p.seed), done = new Set(), state = newState(), msgs = [], pending = [], ledger = [], rows = [];
  Object.assign(state.settings, { tone: p.tone, cap: p.cap, quiet: p.quiet });
  let clock = zonedToEpoch(START, '00:00', p.tz);
  const inWindow = (t, list) => { const m = new Date(t).toLocaleTimeString('en-GB', { timeZone: p.tz, hour12: false, hour: '2-digit', minute: '2-digit' }); const x = +m.slice(0, 2) * 60 + +m.slice(3); return list.find(([a, b]) => { const A = +a.slice(0, 2) * 60 + +a.slice(3), B = +b.slice(0, 2) * 60 + +b.slice(3); return x >= A && x < B; }); };
  const n = createNotify({ now: () => clock, tz: p.tz, state, isDone: (x) => done.has(x.ref.id), onDone: (x) => done.add(x.ref.id),
    focusAt: (t) => { const w = inWindow(t, p.focus); return w ? { phase: 'work', paused: false, endAt: t - (t % 60000) + ((+w[1].slice(0, 2) * 60 + +w[1].slice(3)) - minute(t, p.tz)) * 60000 } : null; }, sleepAt: () => p.sleep });
  const habitOf = new Map(p.habits.map((x) => [x.app + '.' + x.kind, x]));
  const plans = [];           // things the person does on their own today: {at (epoch), app, kind, ref}
  for (let i = 0; i < days; i++) {
    const day = addDays(START, i), t0 = zonedToEpoch(day, '00:00', p.tz), next = zonedToEpoch(addDays(day, 1), '00:00', p.tz), made = dayNotices(p, rnd, day, i);
    const row = { day, i: i + 1 };
    for (clock = t0; clock < next; clock += STEP) {
      if (clock === t0 + 5 * 60000) {                    // 00:05: the apps send their notices for the day
        if (p.pauseDay === i + 1) await n.pauseToday(true);
        for (const x of made) {
          const at = x.min != null ? zonedToEpoch(day, String(Math.floor(x.min / 60)).padStart(2, '0') + ':' + String(x.min % 60).padStart(2, '0'), p.tz) : null;
          const r = await n.submit({ app: x.app, kind: x.kind, priority: x.priority, title: x.title, ref: x.ref, sensitive: x.sensitive, ...(x.flex ? { flex: true, earliest: t0 } : { at, ...(x.late ? { deadline: at + 9 * 3600000 } : {}) }) });
          if (x.priority === 'due' || x.priority === 'safety') ledger.push({ id: r.id, ref: x.ref.id, priority: x.priority });
        }
        for (const hb of p.habits) if (rnd() < 0.8) plans.push({ at: t0 + (hb.at + Math.round((rnd() - 0.5) * 40)) * 60000, app: hb.app, kind: hb.kind, ref: `${day}:${hb.app}${hb.kind}` });
      }
      for (const pl of plans.filter((x) => x.at <= clock)) { plans.splice(plans.indexOf(pl), 1); done.add(pl.ref); n.observe(pl.app, pl.kind); }
      for (const a of pending.filter((x) => x.at <= clock)) { pending.splice(pending.indexOf(a), 1); await n.act(a.id, 'done'); }
      for (const m of await n.tick()) {
        msgs.push({ ...m, day, min: minute(clock, p.tz), kinds: m.items.map((id) => state.live[id]).map((x) => x.app + '.' + x.kind), refs: m.items.map((id) => state.live[id].ref.id) });
        const awake = !p.sleep || !inWindow(clock, [[p.sleep.bed, p.sleep.bed < p.sleep.wake ? p.sleep.wake : '24:00'], ...(p.sleep.bed > p.sleep.wake ? [['00:00', p.sleep.wake]] : [])]);
        if (!m.bundle) { const it = n.inbox().find((x) => x.id === m.id).items[0], hb = habitOf.get(it.app + '.' + it.kind), near = hb && circ(minute(clock, p.tz), hb.at) <= 90;
          if (awake && rnd() < (near ? 0.9 : p.respond * (it.app === 'budget' ? 1.2 : 0.6))) pending.push({ at: clock + (1 + Math.floor(rnd() * 25)) * 60000, id: m.id }); }
      }
    }
    const L = state.log[day] || { submitted: 0, messages: 0, bundled: 0, sent: {}, dropped: {}, held: 0 };
    Object.assign(row, { submitted: L.submitted, messages: L.messages, safety: L.sent.safety || 0, due: L.sent.due || 0, nudge: L.sent.nudge || 0, tip: L.sent.tip || 0, bundled: L.bundled, done: L.dropped.done || 0, cap: L.dropped.cap || 0, quiet: L.dropped.quiet || 0, paused: L.dropped.paused || 0, expired: L.dropped.expired || 0, held: L.held });
    rows.push(row);
  }
  return { persona: p, rows, msgs, ledger, done, state, n, sensitiveText };
}
export const minute = (ms, tz) => { const m = new Date(ms).toLocaleTimeString('en-GB', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit' }); return +m.slice(0, 2) * 60 + +m.slice(3); };
// how close to the person's own habit the nudges landed: share of habit nudges delivered within 90 minutes of it, by week
export function aim(r, from, to) {
  const hb = new Map(r.persona.habits.map((x) => [x.app + '.' + x.kind, x.at])); let hit = 0, all = 0;
  for (const m of r.msgs) { const d = r.rows.find((x) => x.day === m.day).i; if (d < from || d > to || m.priority !== 'nudge' && m.priority !== 'tip') continue; for (const k of m.kinds) if (hb.has(k)) { all++; if (circ(m.min, hb.get(k)) <= 90) hit++; } }
  return { hit, all, share: all ? hit / all : 0 };
}
export function learnedGap(r) {
  const out = []; for (const x of r.persona.habits) { const b = best(r.state.learned, x.app + '.' + x.kind, -9999); if (b.learned) out.push({ key: x.app + '.' + x.kind, gap: circ(b.min, x.at), n: b.n }); } return out;
}
export const COLS = ['day', 'submitted', 'messages', 'safety', 'due', 'nudge', 'tip', 'bundled', 'done', 'cap', 'quiet', 'paused', 'held'];
export function table(r) {
  const head = COLS.map((c, i) => (i ? c.padStart(9) : c.padEnd(10))).join(''), line = (x) => COLS.map((c, i) => (i ? String(x[c]).padStart(9) : String(x[c]).padEnd(10))).join('');
  const tot = Object.fromEntries(COLS.slice(1).map((c) => [c, r.rows.reduce((s, x) => s + x[c], 0)])); tot.day = 'total';
  return `${r.persona.id} (${r.persona.tz}, cap ${r.persona.cap}, ${r.persona.tone})\n${head}\n${r.rows.map(line).join('\n')}\n${line(tot)}`;
}
if (process.argv[1] && process.argv[1].endsWith('sim/run.js')) {
  const only = process.argv[2]; for (const p of PERSONAS.filter((x) => !only || x.id === only)) { const r = await simulate(p); const a = aim(r, 1, 7), b = aim(r, 22, 28); console.log(table(r) + `\nnudges near the person's own time: week 1 ${a.hit}/${a.all}, week 4 ${b.hit}/${b.all}; learned times off by ${learnedGap(r).map((x) => x.gap + ' min').join(', ')}\n`); }
}
