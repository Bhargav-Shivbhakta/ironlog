// What each sheet needs before it opens (loaded with the sheets). Returns the sheet's working data D.
import { fromRow, blank } from './sheets-edit.js';
const ins = () => import('./insights.js');   // the Insights engine is big: loaded only for the two sheets that show its cards

let store0 = null, today0 = '', eng0 = null;
export async function prep({ m, eng, n, arg, D, automations, store, ready = {}, today }) {
  const t = m.T(), id = arg || D.id; store0 = store; today0 = t; eng0 = eng;
  if (n === 'ticket') return { id: arg, val: '' };
  if (n === 'all') return {};
  if (n === 'new') { const cfg = await eng.settings(); return { goal: D.goal || 'move', goals: await eng.goalProposals(), chores: await eng.chores().catch(() => []), form: null, photoOn: !!cfg.photoStorage, err: '' }; }
  if (n === 'edit') { const r = m.row(arg), cfg = await eng.settings(); return { edit: arg, form: { ...blank(t), ...fromRow(r.p) }, chores: await eng.chores().catch(() => []), photoOn: !!cfg.photoStorage, err: '' }; }
  if (n === 'set') return { id, rests: eng.restsLeft(id), pf: D.pf, pt: D.pt, pr: D.pr, err: '' };
  if (n === 'partner') return { id, titles: !!(await eng.settings()).shareTitles };
  if (n === 'miss') return { id, fo: null, stake: await eng.stake.status(id), stakeHTML: (await import('./sheets-plus.js')).stakeHTML };
  if (n === 'progress') return {};
  if (n === 'sources') return { cfg: await eng.settings(), healthReady: !!ready.health, ghu: D.ghu, msg: '' };
  if (n === 'why' || n === 'recap') return n === 'why' ? await cards(n, { id, stats: eng.stats(id), open: D.open || new Set(), by: D.by || 'week', charts: (await import('./sheets-plus.js')).charts }) : await cards(n, { recap: eng.recap(), best: m.best(), open: D.open || new Set(), ai: !!(await eng.settings()).ai, aiLine: '' });
  if (n === 'auto') return { auto: automations ? await autoData(automations) : null };
  if (n === 'rest') return { pf: D.pf, pt: D.pt, err: '' };
  if (n === 'squad') return { squad: await eng.squad().catch(() => []), supporting: await eng.supporting().catch(() => []), invites: await eng.invites().catch(() => []) };
  if (n === 'bin') return { bin: await eng.bin() };
  if (n === 'backup') return { msg: '' };
  if (n === 'app') return { cfg: await eng.settings(), aiReady: !!ready.ai, photoReady: !!ready.photo, healthReady: !!ready.health };
  return {};
}
async function cards(n, base) { try { const I = await ins(); const data = store0 ? await I.insightData(store0, today0, eng0) : null; return { ...base, cards: data ? I.buildCards(data, today0) : [] }; } catch { return { ...base, cards: [] }; } }
export async function autoData(A) { return { rules: await A.refresh(), proposals: await A.proposals(), runs: await A.recent() }; }
