// What the views need, from the engine: one plain object per draw.
import { minutes } from '../../engines/water/index.js';
export function viewOf(engine, ui) {
  const w = engine.state(), plan = engine.plan(), n = engine.next(), all = engine.series(120);
  return { w, total: engine.total(), goal: engine.goal(), pace: engine.pace(), streak: engine.streak(), plan, next: n ? plan.find((p) => p.id === n.id) || n : null,
    due: engine.due(), sips: engine.sips(), days: all.slice(-30), all, off: ui.off, sel: ui.sel, startMin: minutes(w.start), stats: engine.stats, nowMin: engine.ctx().now, status: engine.status(), proposals: engine.proposals(), notice: ui.notice || null, modes: engine.modes(), nudge: engine.nudge(), household: engine.householdNow(), extras: engine.extras(), low: engine.low(), drinks: engine.drinks(), quick: engine.quickDrinks(), pokes: ui.pokes || [], products: engine.pantryProducts(), pantryStatus: engine.status().pantry || null, bonus: engine.state().bonusDate === engine.ctx().today ? engine.state().bonus : 0 };
}
