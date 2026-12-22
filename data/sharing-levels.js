// Share levels as pure logic (DATA-MODEL §3.4; docs/product/sharing-model.md §4: household and circles are OR-ed).
// The Sharing engine (later) wraps this with listeners and the inbox; the store only ever sees `permit`.
import { SHAREABLE, kindInfo } from './kinds.js';

const ORDER = { none: 0, view: 1, edit: 2 };
export const rank = (l) => ORDER[l] ?? 0;
export const effective = (...levels) => levels.reduce((best, l) => (rank(l) > rank(best) ? l : best), 'none');
export const allows = (action, level) => rank(level) >= (action === 'read' ? 1 : 2);

// One share doc per shareable kind. A missing doc counts as "not shared", so every kind needs one.
// Default VIEW (CEO 2026-12-18, DECISIONS "household partners are view-only by default", replaces DATA-MODEL R-9): edit is given per app by the owner.
export const PARTNER_DEFAULT = 'view';
// The per-app edit switch: which share docs one app's switch sets. Every shareable kind is in exactly one app (functions/config/sharing.js has the same list; its test compares them).
export const PARTNER_APPS = Object.freeze({
  today: ['dailyScores'],
  training: ['workouts', 'cardio', 'checkins', 'body', 'trainingPlan'],
  diet: ['diary', 'goals', 'recipes', 'meals'],
  water: ['water', 'waterPlan'],
  skin: ['skinPlan', 'skinDone', 'skinProducts', 'skinCheckins', 'skinTracking', 'skinReviews'],
  schedule: ['routines', 'blockDone', 'scheduleCategories'],
  calendar: ['events'],
  clock: ['focusSessions', 'alarms'],
  todo: ['tasks', 'taskLists'],
  notes: ['notes', 'lists', 'listItems'],
  pledge: ['pledgeShares'],
  budget: ['transactions', 'budgetCategories', 'bills', 'recurring', 'debts', 'accounts', 'investments', 'incomeSources', 'taxReturns'],
});
// The share docs one switch writes: on = 'edit' for every kind of the app; off = back to 'view' (a kind the owner set to 'none' stays 'none').
export const appEditShares = (owner, app, on, existing = []) => {
  const kinds = PARTNER_APPS[app]; if (!kinds) throw new Error(`unknown app "${app}"`);
  const cur = new Map(existing.map((s) => [s.kind, s.level]));
  return kinds.map((kind) => ({ owner, kind, level: on ? 'edit' : cur.get(kind) === 'none' ? 'none' : 'view' }));
};
export const appEditOn = (app, existing = []) => { const m = new Map(existing.map((s) => [s.kind, s.level])); return (PARTNER_APPS[app] || []).every((k) => m.get(k) === 'edit'); };
export const defaultShares = (owner, level = PARTNER_DEFAULT) => SHAREABLE.map((kind) => ({ owner, kind, level }));
export const missingShares = (owner, existing, level = PARTNER_DEFAULT) => {
  const have = new Set(existing.map((s) => s.kind));
  return SHAREABLE.filter((k) => !have.has(k)).map((kind) => ({ owner, kind, level }));
};

// permit(action, kind, ownerUid) for the store's plug. Fails closed on anything it cannot prove.
//   partnerOf(): uid of my household partner or null   levelOf(owner, kind): that person's share level for the household
//   circleLevelOf(owner, kind): best level any circle we share gives me for that kind (optional)
export function createPermit({ me, partnerOf, levelOf, circleLevelOf = () => 'none' }) {
  return (action, kind, owner) => {
    const k = kindInfo(kind);
    if (!k || k.share !== 'S' || !owner || owner === me()) return false;
    const household = owner === partnerOf() ? levelOf(owner, kind) : 'none';
    return allows(action, effective(household, circleLevelOf(owner, kind)));
  };
}

// The household partner's share levels, kept current: levelOf(owner, kind) for createPermit. It starts watching an owner the first time it is asked.
// Until the first answer it says the household default (view: reading works, the server rules still decide; writing waits for a real 'edit').
// After that a missing doc is 'none', as the rules read it. A refused or ended watch is 'none'.
export function createShareLevels({ watchShares, bus = null }) {
  const owners = new Map();
  const set = (owner, next) => {
    const had = owners.get(owner).levels; owners.get(owner).levels = next;
    bus?.emit('share.levels', { owner });   // a screen that offers or hides editing redraws
    if (had) for (const [kind, level] of had) if (level !== 'none' && (next.get(kind) ?? 'none') === 'none') bus?.emit('share.changed', { owner, kind, level: 'none' });   // the store ends that listener
  };
  return (owner, kind) => {
    let o = owners.get(owner);
    if (!o) {
      o = { levels: null }; owners.set(owner, o);
      try { watchShares(owner, (docs) => set(owner, new Map(docs.map((d) => [d.kind || d.id, d.pausedUntil > Date.now() ? 'none' : d.level]))), () => { set(owner, new Map()); }); } catch { owners.delete(owner); return 'none'; }
      o = owners.get(owner) || o;
    }
    return o.levels ? o.levels.get(kind) ?? 'none' : PARTNER_DEFAULT;
  };
}
