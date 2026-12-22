// What the person chose in Settings → Sharing, as share docs (CEO 2026-12-22): one level for every app, with per-app overrides. Pure; loaded with the
// screens that use it, never with the shell.
import { PARTNER_DEFAULT } from './sharing-levels.js';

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
export const HOUSEHOLD_APPS = Object.freeze({ grocery: ['grocery'], chores: ['chores'] });
export const APP_KINDS = Object.freeze({ ...PARTNER_APPS, ...HOUSEHOLD_APPS });

// The person's choice, read back from their share docs: {all, apps: {app: level}} where apps holds only the ones that differ on purpose.
export const readChoice = (shares = []) => {
  const by = new Map(shares.map((s) => [s.kind || s.id, s])), all = shares.find((s) => s.all)?.all || PARTNER_DEFAULT, apps = {};
  for (const [app, kinds] of Object.entries(APP_KINDS)) {
    const docs = kinds.map((k) => by.get(k)).filter((d) => d && d.level !== 'none'); if (!docs.length) continue;
    const level = docs.every((d) => d.level === 'edit') ? 'edit' : 'view';
    if (docs.some((d) => d.own) || level !== all) apps[app] = level;
  }
  return { all, apps };
};
// The share docs a choice writes: only those that change. A kind the owner set to 'none' stays 'none'.
export const choiceShares = (owner, { all, apps = {} }, existing = []) => {
  const by = new Map(existing.map((s) => [s.kind || s.id, s])), out = [];
  for (const [app, kinds] of Object.entries(APP_KINDS)) for (const kind of kinds) {
    const cur = by.get(kind), own = !!apps[app], level = cur?.level === 'none' ? 'none' : apps[app] || all;
    if (!cur || cur.level !== level || !!cur.own !== own || cur.all !== all) out.push({ owner, kind, level, all, own });
  }
  return out;
};
export { PARTNER_DEFAULT } from './sharing-levels.js';
