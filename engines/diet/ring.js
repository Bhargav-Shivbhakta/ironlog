// The Diet ring divided by meal (maths only; drawn by features/diet/widget-views-ring.js): one segment a meal, sized by its calories, in day order, then what
// was added. The maths is the original Hub widget's (assets/app.js dietPaint "ring"; test/ring.test.js runs that code beside this): the whole circle is the larger of the goal
// and everything on the day, each segment gives up `gap` of its length so neighbours do not touch, and a meal with no calories draws nothing.
export const RING_R = 60, RING_GAP = 3;
export function ringSegments({ rows = [], extras = [], goal = 0, nextId = null }) {
  const circle = 2 * Math.PI * RING_R, kcal = (r) => (r.n && r.n.calories) || 0;
  const day = rows.map((r, i) => ({ r, at: r.t == null ? 9999 + i : r.t })).sort((a, b) => a.at - b.at).map((x) => x.r);
  const total = Math.max(day.concat(extras).reduce((s, r) => s + kcal(r), 0), goal, 1);
  let used = 0;
  return day.map((r) => [r, r.status === 'eaten' ? 'eaten' : r.status === 'skipped' ? 'skip' : 'plan']).concat(extras.map((r) => [r, 'extra'])).map(([r, state]) => {
    const seg = { row: r, state, next: state === 'plan' && nextId != null && r.id === nextId, len: Math.max(0, (kcal(r) / total) * circle - RING_GAP), offset: -(used / total) * circle, circle };
    used += kcal(r); return seg;
  });
}
