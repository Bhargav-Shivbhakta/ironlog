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
export async function readInsights(hub) {
  const [rec, off, water] = await Promise.all([records(hub), readOff(hub), hub.engine('water').catch(() => null)]);
  const waterGoal = water ? (d) => { try { return water.goal(d); } catch { return 2000; } } : undefined;
  return { ...M.view(rec, { today: hub.today(), me: hub.me(), off, waterGoal }), off, rec, mission: off.includes('training') ? null : await readMission(hub, rec.checkins) };
}
