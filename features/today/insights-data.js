// Reads what the Insights page and widget need. A kind that cannot be read (not owned, not shared, no household yet) is left empty.
import * as M from './insights-model.js';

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
export async function readInsights(hub) {
  const [rec, off, water] = await Promise.all([records(hub), readOff(hub), hub.engine('water').catch(() => null)]);
  const waterGoal = water ? (d) => { try { return water.goal(d); } catch { return 2000; } } : undefined;
  return { ...M.view(rec, { today: hub.today(), me: hub.me(), off, waterGoal }), off, rec };
}
