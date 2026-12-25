// The Training model's pure questions over a state S (no reads, no writes), and the small helpers the views share. Kept apart from model-read.js (the reads that build S)
// so the peek can draw from the last state the full widget drew (peek-snap.js) without loading the reads (features/training/peek.js).
import { readinessFor } from '../../engines/training/checkin-core.js';
import { isWarmup } from '../../engines/training/sets-core.js';
import { remainingSec } from '../../engines/training/rest-core.js';

export const EFFORT = { Easy: 3, Good: 6, Hard: 9 };
export const effortName = (v) => (v == null || v === '' ? '' : v <= 4 ? 'Easy' : v <= 7 ? 'Good' : 'Hard');
export const n2 = (v) => String(Math.round(v * 100) / 100);
const LB = 2.20462;

// the model's questions over its state S, which are pure (no reads, no writes): the live exercises, the current one, the next set, the sets done, volume, bests, the rest left, readiness.
// The full model (model.js) and the peek (peek.js) both use these; get() gives the current state.
export function viewOf(get, { now }) {
  const st = () => get();
  const live = () => st().ex.filter((e) => !e.removed);
  const curEx = () => { const L = live(); return L.length ? (st().ex[st().cur] && !st().ex[st().cur].removed ? st().ex[st().cur] : L[0]) : null; };
  const nextSet = (e) => e.sets.find((s) => !s.d) || null;
  const setsDone = () => { let n = 0, t = 0; live().forEach((e) => { if (e.skip) return; e.sets.forEach((s) => { t++; if (s.d) n++; }); }); return [n, t]; };
  const anyDone = () => setsDone()[0] > 0;
  const vol = () => { let v = 0; live().forEach((e) => e.sets.forEach((s) => { if (s.d && !isWarmup(s)) v += s.w * s.r * (e.unit === 'lb' ? 1 / LB : 1); })); return Math.round(v); };
  const prs = () => { const o = []; live().forEach((e) => e.sets.forEach((s) => { if (s.d && s.pr) o.push([e, s]); })); return o; };
  const restLeft = () => (st().rest.on ? remainingSec(st().rest, now()) : 0);
  const readiness = () => {
    const c = st().checkin; if (!c) return null; const r = st().readiness || readinessFor(c);
    const R = [['moon', 'Sleep ' + n2(c.sleep) + ' h', c.sleep >= 7 ? 'Good' : 'Short'], ['zap', 'Energy ' + c.energy + ' of 10', c.energy >= 6 ? 'Good' : 'Low'], ['activity', 'Soreness ' + c.knee + ' of 10', c.knee <= 3 ? 'Comfortable' : 'Go easy'], ['flame', 'Hunger ' + c.hunger + ' of 10', c.hunger <= 8 ? 'Normal' : 'High']];
    const tone = r.score >= 80 ? 't-ready' : r.score >= 60 ? 't-moderate' : 't-recovery', lab = r.label === 'Recovery focus' ? 'Recovery' : r.label;
    return { sc: r.score, lab, tone, R, adv: r.copy };
  };
  const lastTxt = (e) => { if (!e.last.length) return 'New today'; const w = e.last[0][0], same = e.last.every((l) => l[0] === w); return 'Last ' + (same ? n2(w) + ' × ' + e.last.map((l) => l[1]).join(', ') : e.last.map((l) => n2(l[0]) + '×' + l[1]).join(', ')); };
  return { live, curEx, nextSet, setsDone, anyDone, vol, prs, restLeft, readiness, lastTxt };
}
