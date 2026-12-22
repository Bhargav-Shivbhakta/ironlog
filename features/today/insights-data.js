// Reads what the Insights page and widget need. A kind that cannot be read (not owned, not shared, no household yet) is left empty.
import * as M from './insights-model.js';
import { planPath, mission } from './insights-mission.js';

export const SETTING = { kind: 'settings', id: 'insights' };
export async function readOff(hub) { const r = await hub.store.get(SETTING).catch(() => null); return r && !r.deleted && Array.isArray(r.off) ? r.off : []; }
export async function writeOff(hub, off) { await hub.store.create('settings', { off }, { id: SETTING.id }); }

export async function records(hub) {
  const out = {};
  await Promise.all(M.READS.map(async (kind) => {
    const household = kind === 'chores' || kind === 'choreLog';
    out[kind] = await hub.store.query(kind, [], household ? { owner: null } : {}).catch(() => []);
  }));
  return out;
}
// weight against the person's own plan (Diet goal + weigh-ins); null when there is no goal
export async function readMission(hub, checkins) {
  const get = (id) => hub.store.get({ kind: 'goals', id }).catch(() => null);
  const [targets, setup] = await Promise.all([get('targets'), get('setup')]);
  const weighIns = (checkins || []).filter((c) => !c.deleted && +c.weight > 0).map((c) => ({ date: c.date || c.id, weight: +c.weight })).sort((a, b) => (a.date < b.date ? -1 : 1));
  return mission(planPath({ targets, setup, weighIns }), weighIns, hub.today());
}
// calories and protein per logged day, with that day's goal (the programme phase in use, else the person's targets)
export async function dietDays(hub, days = 180) {
  try {
    const [{ loadState }, { totals }] = await Promise.all([import('../../engines/diet/engine-state.js'), import('../../engines/diet/diary-day.js')]);
    const today = hub.today(), [{ me, S, targets }, menus] = await Promise.all([loadState(hub.store, { today, days }), hub.store.get({ kind: 'goals', id: 'menus' }).catch(() => null)]);
    const phases = (menus?.programmes || []).find((p) => p.id === menus.using)?.phases || [];
    const out = new Map();
    for (const d of new Set((S.diary || []).filter((e) => !e.deleted && !e.replaced && (e.status || 'eaten') === 'eaten').map((e) => e.date))) {
      const t = totals(S, me, d, today), goal = phases.find((p) => d >= p.from && d <= p.to) || targets || {};
      if (t.calories > 0) out.set(d, { kcal: t.calories, protein: t.protein || 0, goalK: +goal.kcal || 0, goalP: +goal.protein || 0 });
    }
    return { diet: out, start: targets?.dateFrom || null };
  } catch { return { diet: new Map(), start: null }; }
}
// an app that is switched off shows no lines and takes no part in the streak
async function lines(hub, rec, off) {
  const today = hub.today(), { diet, start } = off.includes('diet') ? { diet: new Map(), start: null } : await dietDays(hub);
  const extra = M.extras(rec, { today, diet });
  if (off.includes('training')) delete extra.training;
  return { extra, onPlan: M.planStreak(off.includes('training') ? { ...rec, trainingPlan: [] } : rec, { today, start, diet }) };
}
export async function readInsights(hub) {
  const [rec, off, water] = await Promise.all([records(hub), readOff(hub), hub.engine('water').catch(() => null)]);
  const waterGoal = water ? (d) => { try { return water.goal(d); } catch { return 2000; } } : undefined;
  return { ...M.view(rec, { today: hub.today(), me: hub.me(), off, waterGoal }), off, rec, mission: off.includes('training') ? null : await readMission(hub, rec.checkins), ...(await lines(hub, rec, off)) };
}
