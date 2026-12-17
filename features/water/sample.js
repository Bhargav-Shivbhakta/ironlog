// Made-up sample data for the dev build and the tests: 90 days of drinking (mostly near the goal, a good run in the last six days) and a plan for today.
// Today: two of six planned drinks drunk (250 + 500) and one 500 ml drink at 9:30, so 1250 ml of a 2500 ml goal, as in design/widgets/water.html.
import { addDays } from '../../engines/time/civil.js';
const rng = (seed) => () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
export const SAMPLE_GOAL = 2500;
export async function seedSample({ store }, today) {
  const r = rng(7); let n = 0;
  for (let i = 89; i >= 1; i--) {
    const d = addDays(today, -i); let pct = Math.round(64 + r() * 54); if (i <= 6) pct = Math.max(pct, 100 + (i % 3) * 4); if (i === 7) pct = 78;
    const ml = Math.round(SAMPLE_GOAL * pct / 100 / 50) * 50, parts = [0.3, 0.3, 0.4].map((f, k) => ({ id: 'h' + d + k, ml: Math.round(ml * f / 10) * 10, at: [510, 780, 1080][k], src: 'btn' }));
    await store.create('water', { date: d, sips: parts, plan: null, goalMl: SAMPLE_GOAL, bonusMl: 0, totalMl: parts.reduce((a, s) => a + s.ml, 0) }, { id: d });
  }
  const plan = [[480, 250], [630, 500], [750, 500], [900, 250], [1050, 500], [1200, 500]].map(([time, ml], i) => ({ id: 'p' + i, time, ml, remind: true }));
  const sips = [{ id: 'd0', ml: 250, at: 480, plan: 'p0', src: 'plan' }, { id: 'd1', ml: 500, at: 570, src: 'btn' }, { id: 'd2', ml: 500, at: 630, plan: 'p1', src: 'plan' }];
  await store.create('water', { date: today, sips, plan, goalMl: SAMPLE_GOAL, bonusMl: 0, totalMl: 1250 }, { id: today });
  await store.create('waterPlan', { goal: SAMPLE_GOAL }, { id: 'settings' });
  await store.create('waterPlan', { items: plan.map(({ time, ml }) => ({ time, ml, remind: true })) }, { id: 'template' });
}
