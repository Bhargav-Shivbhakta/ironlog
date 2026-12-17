// The one call an app screen makes: records -> inputs -> cards, recaps, ranking. `viewer`/`owner` decide privacy (privacy.js).
import { createStandard, createInsights } from '../index.js';
import { recap } from '../recap.js';
import { rank } from '../rank.js';
import { loadRecords, buildData } from './index.js';
import { recapMetrics } from './metrics.js';

export async function compute({ store, ctx, owner, viewer, levelOf, household, view = {}, engine = createStandard(), extraDefs = [] }) {
  const rec = await loadRecords(store, ctx.today, { owner }), data = buildData(rec, ctx);
  const c = { today: ctx.today, viewer: viewer || 'me', owner: owner || viewer || 'me', levelOf, household };
  const results = engine.run(data, c).concat(extraDefs.length ? createInsights(extraDefs).run(data, c) : []);   // extraDefs: the person's saved custom insights
  const recaps = recap(recapMetrics(rec, data, ctx.today), ctx.today, { hide: view.hide || [] });
  return { results, recaps, data, ranked: view.screen ? rank(results, Object.assign({ today: ctx.today, recaps }, view)) : null };
}
